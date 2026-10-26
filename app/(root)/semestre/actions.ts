"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  esCalificable,
  notaALetra,
  notaAPuntos,
  validarSecciones,
  type Letra,
  type TipoPeriodo,
} from "@/lib/calculos";
import { calcularIndiceDesdeCursos, type CursoParaIndice } from "@/lib/indice";
import { estadoDeCierre } from "@/lib/resultadoCurso";
import { resolverProfesor, resolverProfesores } from "@/lib/catalogoProfesores";
import { validarEstructuraEsquema } from "@/lib/esquema";
import { notasParaCrear, validarNotasIniciales, type NotaInicial } from "@/lib/borradorPublico";
import { esDuplicado, mensajeMateriasNoCreadas } from "@/lib/errorPrisma";
import { parseTipoPeriodo } from "./periodo";

export type EstadoCrearCurso = { error?: string };

// `notas` solo llega al recuperar la materia de la calculadora pública: son las
// que el visitante ya escribió. Se valida con validarNotasIniciales antes de usarla.
type SubFila = { nombre: string; porcentaje: number; cantidad: number; notas?: unknown };
type FilaSeccion = {
  nombre: string;
  porcentaje: number;
  cantidad: number;
  notas?: unknown;
  /** Id de un profesor del catálogo verificado. Ya no se acepta un nombre. */
  profesorId?: string | null;
  subsecciones?: SubFila[];
};

// Árbol de secciones → forma del motor, para validar (suma 100 arriba y en cada
// grupo de subsecciones).
function filasAEval(filas: FilaSeccion[]) {
  return filas.map((f) => {
    const subs = f.subsecciones ?? [];
    return subs.length > 0
      ? {
          nombre: f.nombre,
          porcentaje: f.porcentaje,
          cantidad: 0,
          notas: [],
          subsecciones: subs.map((s) => ({
            nombre: s.nombre,
            porcentaje: s.porcentaje,
            cantidad: s.cantidad,
            notas: [],
          })),
        }
      : { nombre: f.nombre, porcentaje: f.porcentaje, cantidad: f.cantidad, notas: [] };
  });
}

export async function crearCurso(
  _prev: EstadoCrearCurso,
  formData: FormData,
): Promise<EstadoCrearCurso> {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/");
  }

  const perfil = await prisma.perfilEstudiante.findUnique({
    where: { userId: session.user.id },
    select: { id: true, planId: true, universidadId: true },
  });
  if (!perfil) {
    redirect("/onboarding");
  }

  const materiaPlanId = String(formData.get("materiaPlanId") ?? "");
  const anio = Number(formData.get("anio"));
  const tipo: TipoPeriodo = parseTipoPeriodo(formData.get("tipo"));
  // El estudiante ELIGE un profesor de la lista; ya no escribe un nombre. Se
  // acepta el id sin más comprobación aquí porque resolverProfesor() lo valida
  // contra la base (existe, es de su universidad y está verificado).
  const profesorIdPedido = String(formData.get("profesorId") ?? "");
  const seccionesRaw = String(formData.get("secciones") ?? "");

  if (!materiaPlanId) {
    return { error: "Selecciona una materia." };
  }
  const anioActual = new Date().getFullYear();
  if (!Number.isInteger(anio) || anio < 1980 || anio > anioActual + 1) {
    return { error: "El año del periodo no es válido." };
  }

  // La materia debe pertenecer al plan del perfil. De aquí salen también los
  // valores de créditos y fundamental, que se copian como snapshot.
  const mp = await prisma.materiaPlan.findUnique({
    where: { id: materiaPlanId },
    select: { planId: true, materiaId: true, creditos: true, fundamental: true },
  });
  if (!mp || mp.planId !== perfil.planId) {
    return { error: "La materia no pertenece a tu plan de estudio." };
  }

  const calificable = esCalificable(mp.creditos);

  // Sólo las materias con créditos tienen esquema de evaluación.
  let filas: FilaSeccion[] = [];
  if (calificable) {
    try {
      filas = JSON.parse(seccionesRaw);
    } catch {
      return { error: "El esquema de evaluación no es válido." };
    }
    // Límites y forma del esquema (lib/esquema.ts). Se valida AQUÍ y no solo en
    // la interfaz: esta acción es un endpoint público y el cliente puede mandar
    // lo que quiera.
    const errorEstructura = validarEstructuraEsquema(filas);
    if (errorEstructura) return { error: errorEstructura };
    const v = validarSecciones(filasAEval(filas));
    if (!v.valido) {
      if (v.subseccionesInvalidas.length > 0) {
        const s = v.subseccionesInvalidas[0];
        return { error: `Las subsecciones de "${s.nombre}" deben sumar 100 (ahora suman ${s.suma}).` };
      }
      return { error: `Los porcentajes deben sumar 100 (ahora suman ${v.suma}).` };
    }
  }

  // Notas que trae la materia recuperada de /calcular, por sección hoja (fila i,
  // o fila i + subsección j). Cada puntaje entre 0 y su máximo; null = pendiente.
  const notasIniciales = new Map<string, NotaInicial[]>();
  for (const [i, f] of filas.entries()) {
    const subs = f.subsecciones ?? [];
    const hojas =
      subs.length > 0
        ? subs.map((x, j) => ({
            clave: `${i}:${j}`,
            notas: x.notas,
            cantidad: x.cantidad,
            etiqueta: `${f.nombre.trim()} · ${x.nombre.trim()}`,
          }))
        : [{ clave: `${i}`, notas: f.notas, cantidad: f.cantidad, etiqueta: f.nombre.trim() }];
    for (const h of hojas) {
      const r = validarNotasIniciales(h.notas, h.cantidad, h.etiqueta);
      if (!r.ok) return { error: r.error };
      notasIniciales.set(h.clave, r.notas);
    }
  }

  // Profesores de las secciones de laboratorio (distintos del de la materia).
  // Se resuelven TODOS antes de escribir nada, para no dejar el curso a medio
  // guardar por un id que ya no vale.
  const rSub = await resolverProfesores(
    perfil.universidadId,
    filas.filter((f) => (f.subsecciones ?? []).length > 0).map((f) => f.profesorId),
  );
  if (!rSub.ok) return { error: rSub.error };
  const profIdValido = rSub.porId;

  // El Periodo es único por (anio, tipo): puede existir ya.
  const periodo = await prisma.periodo.upsert({
    where: { anio_tipo: { anio, tipo } },
    create: { anio, tipo },
    update: {},
    select: { id: true },
  });

  // Profesor opcional: o es uno del catálogo verificado, o no hay ninguno.
  const rProf = await resolverProfesor(perfil.universidadId, profesorIdPedido);
  if (!rProf.ok) return { error: rProf.error };
  const profesorId: string | null = rProf.id;

  // Repetir es válido: se marca si el perfil ya cursó antes esta materia.
  const previos = await prisma.curso.count({
    where: { perfilId: perfil.id, materiaId: mp.materiaId },
  });

  try {
    // Las subsecciones necesitan cursoId (no se hereda por la self-relation),
    // así que se crean en dos pasos dentro de una transacción.
    await prisma.$transaction(async (tx) => {
      const curso = await tx.curso.create({
        data: {
          perfilId: perfil.id,
          materiaId: mp.materiaId,
          periodoId: periodo.id,
          profesorId,
          // Snapshot desde el plan: si el plan cambia, el histórico no se mueve.
          creditos: mp.creditos,
          fundamental: mp.fundamental,
          esRepeticion: previos > 0,
          estado: calificable ? "EN_CURSO" : "APROBADO",
          notaFinal: null,
        },
        select: { id: true },
      });

      if (!calificable) return;

      for (let i = 0; i < filas.length; i++) {
        const f = filas[i];
        const subs = f.subsecciones ?? [];
        if (subs.length > 0) {
          const profSub = String(f.profesorId ?? "").trim();
          const padre = await tx.seccion.create({
            data: {
              cursoId: curso.id,
              nombre: f.nombre.trim(),
              porcentaje: f.porcentaje,
              cantidad: 0, // un grupo no tiene notas propias
              orden: i + 1,
              profesorId: profSub ? (profIdValido.get(profSub) ?? null) : null,
            },
            select: { id: true },
          });
          for (let j = 0; j < subs.length; j++) {
            const sub = subs[j];
            await tx.seccion.create({
              data: {
                cursoId: curso.id,
                seccionPadreId: padre.id,
                nombre: sub.nombre.trim(),
                porcentaje: sub.porcentaje,
                cantidad: sub.cantidad,
                orden: j + 1,
                notas: { create: notasParaCrear(sub.cantidad, notasIniciales.get(`${i}:${j}`)) },
              },
            });
          }
        } else {
          await tx.seccion.create({
            data: {
              cursoId: curso.id,
              nombre: f.nombre.trim(),
              porcentaje: f.porcentaje,
              cantidad: f.cantidad,
              orden: i + 1,
              // Notas pre-creadas: en null (pendientes) salvo las que el
              // estudiante trajo de /calcular. La calculadora solo las rellena.
              notas: { create: notasParaCrear(f.cantidad, notasIniciales.get(`${i}`)) },
            },
          });
        }
      }
    });
  } catch (e) {
    // Choca con @@unique([perfilId, materiaId, periodoId]).
    if (esDuplicado(e)) {
      return { error: "Ya tienes esta materia en este periodo." };
    }
    console.error("crearCurso: no se pudo crear el curso", e);
    return { error: "No se pudo crear la materia." };
  }

  // Si la materia venía de la calculadora pública, /semestre borra el borrador
  // de localStorage al ver `recuperado=1`: solo ahora sabemos que se guardó.
  const recuperado = formData.get("recuperado") === "1" ? "&recuperado=1" : "";
  redirect(`/semestre?anio=${anio}&tipo=${tipo}${recuperado}`);
}

// ============================================================
// Armar semestre: crea varios cursos EN_CURSO con esquema por defecto
// ============================================================

const ESQUEMA_DEFECTO = [
  { nombre: "Parciales", porcentaje: 40, cantidad: 2 },
  { nombre: "Talleres", porcentaje: 30, cantidad: 3 },
  { nombre: "Examen final", porcentaje: 30, cantidad: 1 },
];

export async function crearSemestre(input: {
  anio: number;
  tipo: TipoPeriodo;
  materiaPlanIds: string[];
  /** Profesor por materia (materiaPlanId -> nombre). Opcional. */
  profesores?: Record<string, string>;
}): Promise<{ ok: boolean; error?: string }> {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const perfil = await prisma.perfilEstudiante.findUnique({
    where: { userId: session.user.id },
    select: { id: true, planId: true, universidadId: true },
  });
  if (!perfil) redirect("/onboarding");

  const anioActual = new Date().getFullYear();
  if (!Number.isInteger(input.anio) || input.anio < 1980 || input.anio > anioActual + 1) {
    return { ok: false, error: "Año de periodo inválido." };
  }
  if (input.materiaPlanIds.length === 0) return { ok: false, error: "Marca al menos una materia." };

  // Se resuelven TODOS antes de escribir nada, para no dejar el semestre a medio
  // armar. Ninguno se crea: o está en el catálogo verificado, o no va.
  const entradasProf = Object.entries(input.profesores ?? {}).filter(([, id]) => String(id ?? "").trim());
  const rProfs = await resolverProfesores(perfil.universidadId, entradasProf.map(([, id]) => id));
  if (!rProfs.ok) return { ok: false, error: rProfs.error };
  // Recortado igual que en resolverProfesores: si no, un id con espacios pasa la
  // validación y luego no casa con ningún Profesor al escribir el Curso.
  const profesorIdPorMateria = new Map<string, string>(
    entradasProf.map(([mpId, id]) => [mpId, String(id).trim()]),
  );

  const periodo = await prisma.periodo.upsert({
    where: { anio_tipo: { anio: input.anio, tipo: input.tipo } },
    create: { anio: input.anio, tipo: input.tipo },
    update: {},
    select: { id: true },
  });

  // Las que fallan por algo distinto de "ya existe" se informan por nombre: antes
  // un `catch { continue }` las perdía en silencio y el estudiante veía su
  // semestre con materias de menos sin ningún aviso.
  const noCreadas: string[] = [];
  let creadas = 0;
  for (const mpId of input.materiaPlanIds) {
    const mp = await prisma.materiaPlan.findUnique({
      where: { id: mpId },
      select: {
        planId: true,
        materiaId: true,
        creditos: true,
        fundamental: true,
        materia: { select: { nombre: true } },
      },
    });
    if (!mp || mp.planId !== perfil.planId) continue; // ignora lo que no es del plan

    const previos = await prisma.curso.count({
      where: { perfilId: perfil.id, materiaId: mp.materiaId },
    });
    const calificable = esCalificable(mp.creditos);

    try {
      await prisma.curso.create({
        data: {
          perfilId: perfil.id,
          materiaId: mp.materiaId,
          periodoId: periodo.id,
          profesorId: profesorIdPorMateria.get(mpId) ?? null,
          creditos: mp.creditos,
          fundamental: mp.fundamental,
          esRepeticion: previos > 0,
          // Sin créditos: aprobada directa. Con créditos: en curso con esquema.
          estado: calificable ? "EN_CURSO" : "APROBADO",
          notaFinal: null,
          ...(calificable
            ? {
                secciones: {
                  create: ESQUEMA_DEFECTO.map((s, i) => ({
                    nombre: s.nombre,
                    porcentaje: s.porcentaje,
                    cantidad: s.cantidad,
                    orden: i + 1,
                    notas: {
                      create: Array.from({ length: s.cantidad }, (_, k) => ({
                        orden: k + 1,
                        puntaje: null,
                        puntajeMax: 100,
                      })),
                    },
                  })),
                },
              }
            : {}),
        },
      });
      creadas += 1;
    } catch (e) {
      // Ya existe esa materia en el periodo: no hay nada que crear.
      if (esDuplicado(e)) continue;
      console.error("crearSemestre: no se pudo crear el curso", mpId, e);
      noCreadas.push(mp.materia.nombre);
    }
  }

  if (noCreadas.length > 0) {
    return { ok: false, error: mensajeMateriasNoCreadas(noCreadas, creadas) };
  }

  redirect(`/semestre?anio=${input.anio}&tipo=${input.tipo}`);
}

// ============================================================
// Cierre de semestre completo
// ============================================================

export type CierreFila = { cursoId: string; notaFinal: number | null; retirar: boolean };

export type ResumenSemestre = {
  ok: boolean;
  error?: string;
  resumen?: { puntos: number; creditos: number; indicePeriodo: number; indiceAcumulado: number };
};

export async function cerrarSemestre(input: {
  anio: number;
  tipo: TipoPeriodo;
  cierres: CierreFila[];
}): Promise<ResumenSemestre> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Sesión no válida." };
  const perfil = await prisma.perfilEstudiante.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!perfil) return { ok: false, error: "Sin perfil." };

  const ids = input.cierres.map((c) => c.cursoId);
  const cursos = await prisma.curso.findMany({
    where: { id: { in: ids }, perfilId: perfil.id },
    select: { id: true, creditos: true },
  });
  const creditosDe = new Map(cursos.map((c) => [c.id, c.creditos]));

  for (const c of input.cierres) {
    const creditos = creditosDe.get(c.cursoId);
    if (creditos === undefined) return { ok: false, error: "Hay un curso que no es tuyo." };
    // Las de 0 créditos se aprueban sin nota: lo que mande el cliente se ignora.
    if (!c.retirar && esCalificable(creditos)) {
      if (c.notaFinal === null || !Number.isFinite(c.notaFinal) || c.notaFinal < 0 || c.notaFinal > 100) {
        return { ok: false, error: "Cada materia necesita una nota de 0 a 100, o marcarla como retirada." };
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const c of input.cierres) {
      if (c.retirar) {
        await tx.curso.update({
          where: { id: c.cursoId },
          data: { estado: "RETIRADO", notaFinal: null, letraFinal: null, puntos: null },
        });
      } else if (!esCalificable(creditosDe.get(c.cursoId) ?? 0)) {
        // Regla 5: una materia sin créditos se aprueba pero no se califica.
        // Nunca se le guarda nota (y menos un 100): queda fuera del índice.
        await tx.curso.update({
          where: { id: c.cursoId },
          data: { estado: "APROBADO", notaFinal: null, letraFinal: null, puntos: null },
        });
      } else {
        const nota = c.notaFinal as number;
        await tx.curso.update({
          where: { id: c.cursoId },
          data: {
            notaFinal: nota,
            letraFinal: notaALetra(nota),
            puntos: notaAPuntos(nota),
            // Del tramo de la escala (trunca), igual que la letra.
            estado: estadoDeCierre(nota),
          },
        });
      }
    }
  });

  // Índice derivado, recalculado al leer (no se persiste). Cuentan los cursos
  // con nota Y los que solo tienen letra (historial importado o cargado a mano):
  // filtrar solo por notaFinal daba un acumulado distinto al de /carrera.
  const cerrados = await prisma.curso.findMany({
    where: {
      perfilId: perfil.id,
      OR: [{ notaFinal: { not: null } }, { letraFinal: { not: null } }],
    },
    select: {
      id: true,
      materiaId: true,
      creditos: true,
      notaFinal: true,
      letraFinal: true,
      periodo: { select: { anio: true, tipo: true } },
    },
  });
  const todos: CursoParaIndice[] = cerrados.map((c) => ({
    id: c.id,
    materiaId: c.materiaId,
    creditos: c.creditos,
    notaFinal: c.notaFinal,
    letra: c.notaFinal === null ? (c.letraFinal as Letra | null) : null,
    periodo: { anio: c.periodo.anio, tipo: c.periodo.tipo as TipoPeriodo },
  }));
  const acumulado = calcularIndiceDesdeCursos(todos);
  const delPeriodo = calcularIndiceDesdeCursos(
    todos.filter((c) => c.periodo.anio === input.anio && c.periodo.tipo === input.tipo),
  );

  return {
    ok: true,
    resumen: {
      puntos: delPeriodo.puntos,
      creditos: delPeriodo.creditos,
      indicePeriodo: delPeriodo.indice,
      indiceAcumulado: acumulado.indice,
    },
  };
}

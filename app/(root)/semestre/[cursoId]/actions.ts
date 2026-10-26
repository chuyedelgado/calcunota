"use server";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { nombreCortoProfesor } from "@/lib/profesor";
import {
  esCalificable,
  nombrePeriodo,
  notaALetra,
  notaAPuntos,
  validarSecciones,
  type TipoPeriodo,
} from "@/lib/calculos";
import {
  profesoresElegibles,
  resolverProfesor,
  resolverProfesores,
  type ProfesorOpcion,
} from "@/lib/catalogoProfesores";
import { validarEstructuraEsquema } from "@/lib/esquema";
import { estadoDeCierre, propuestaDeCierre } from "@/lib/resultadoCurso";
import type { SeccionData } from "./tipos";

async function perfilDeSesion() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return prisma.perfilEstudiante.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
}

const SELECT_NOTAS = {
  orderBy: { orden: "asc" as const },
  select: { id: true, orden: true, descripcion: true, puntaje: true, puntajeMax: true },
};

// Vuelve a leer el árbol de secciones + notas de un curso (secciones raíz con
// sus subsecciones), en la forma que consume el cliente. No es un Server Action.
async function cargarSecciones(cursoId: string): Promise<SeccionData[]> {
  const top = await prisma.seccion.findMany({
    where: { cursoId, seccionPadreId: null },
    orderBy: { orden: "asc" },
    select: {
      id: true,
      nombre: true,
      porcentaje: true,
      cantidad: true,
      orden: true,
      profesor: { select: { nombre: true } },
      notas: SELECT_NOTAS,
      subsecciones: {
        orderBy: { orden: "asc" },
        select: {
          id: true,
          nombre: true,
          porcentaje: true,
          cantidad: true,
          orden: true,
          notas: SELECT_NOTAS,
        },
      },
    },
  });

  return top.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    porcentaje: s.porcentaje,
    cantidad: s.cantidad,
    orden: s.orden,
    notas: s.notas,
    ...(s.subsecciones.length > 0
      ? {
          profesorNombre: s.profesor ? nombreCortoProfesor(s.profesor.nombre) : null,
          subsecciones: s.subsecciones.map((sub) => ({
            id: sub.id,
            nombre: sub.nombre,
            porcentaje: sub.porcentaje,
            cantidad: sub.cantidad,
            orden: sub.orden,
            notas: sub.notas,
          })),
        }
      : {}),
  }));
}

export type ResultadoGuardado = { ok: boolean; error?: string };

// Rellena una Nota YA EXISTENTE por su id. Nunca crea. Un puntaje vacío se
// guarda como null (pendiente), que no es lo mismo que cero.
export async function actualizarNota(input: {
  notaId: string;
  puntaje: number | null;
  puntajeMax: number;
  descripcion: string | null;
}): Promise<ResultadoGuardado> {
  const perfil = await perfilDeSesion();
  if (!perfil) return { ok: false, error: "Sesión no válida." };

  // La nota debe pertenecer a un curso del perfil de la sesión.
  const nota = await prisma.nota.findUnique({
    where: { id: input.notaId },
    select: { seccion: { select: { curso: { select: { perfilId: true } } } } },
  });
  if (!nota || nota.seccion.curso.perfilId !== perfil.id) {
    return { ok: false, error: "No encontrado." };
  }

  if (!(input.puntajeMax > 0)) {
    return { ok: false, error: "El puntaje máximo debe ser mayor que 0." };
  }
  if (input.puntaje !== null) {
    if (!Number.isFinite(input.puntaje) || input.puntaje < 0 || input.puntaje > input.puntajeMax) {
      return { ok: false, error: "El puntaje debe estar entre 0 y el máximo." };
    }
  }

  const descripcion = input.descripcion?.trim() ? input.descripcion.trim() : null;

  await prisma.nota.update({
    where: { id: input.notaId },
    data: { puntaje: input.puntaje, puntajeMax: input.puntajeMax, descripcion },
  });
  return { ok: true };
}

export type SubEsquema = { id: string; nombre: string; porcentaje: number; cantidad: number };
export type SeccionEsquema = {
  id: string;
  nombre: string;
  porcentaje: number;
  cantidad: number;
  /** Id de un profesor del catálogo verificado. Ya no se acepta un nombre. */
  profesorId?: string | null;
  subsecciones?: SubEsquema[];
};

export type ResultadoEsquema = { ok: boolean; error?: string; secciones?: SeccionData[] };

type NotaExistente = { id: string; orden: number; puntaje: number | null };

// Reconciliación de notas de una sección hoja: sube la cantidad → crea Nota
// faltantes en null; baja → borra desde el final y sólo las vacías. Devuelve la
// cantidad final real (puede quedar por encima del objetivo si el final tiene
// notas con puntaje). tx es la transacción de Prisma.
async function reconciliarNotas(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  seccionId: string,
  existentes: NotaExistente[],
  objetivo: number,
): Promise<number> {
  const actual = existentes.length;
  if (objetivo > actual) {
    const nuevas = [];
    for (let o = actual + 1; o <= objetivo; o++) {
      nuevas.push({ seccionId, orden: o, puntaje: null, puntajeMax: 100 });
    }
    await tx.nota.createMany({ data: nuevas });
    return objetivo;
  }
  if (objetivo < actual) {
    let restantes = actual;
    for (const n of [...existentes].sort((a, b) => b.orden - a.orden)) {
      if (restantes <= objetivo) break;
      if (n.puntaje === null) {
        await tx.nota.delete({ where: { id: n.id } });
        restantes -= 1;
      } else {
        break;
      }
    }
    return restantes;
  }
  return actual;
}

// Árbol del esquema → forma del motor, para validar.
function esquemaAEval(secciones: SeccionEsquema[]) {
  return secciones.map((s) => {
    const subs = s.subsecciones ?? [];
    return subs.length > 0
      ? {
          nombre: s.nombre,
          porcentaje: s.porcentaje,
          cantidad: 0,
          notas: [],
          subsecciones: subs.map((x) => ({ nombre: x.nombre, porcentaje: x.porcentaje, cantidad: x.cantidad, notas: [] })),
        }
      : { nombre: s.nombre, porcentaje: s.porcentaje, cantidad: s.cantidad, notas: [] };
  });
}

// Ajusta el esquema de evaluación completo, incluyendo subsecciones anidadas
// (laboratorio). Crea, actualiza o borra secciones y subsecciones, preservando
// las notas que ya tienen puntaje. Valida que los porcentajes sumen 100 arriba
// y dentro de cada grupo de subsecciones.
export async function guardarEsquema(
  cursoId: string,
  secciones: SeccionEsquema[],
): Promise<ResultadoEsquema> {
  const perfil = await perfilConUni();
  if (!perfil) return { ok: false, error: "Sesión no válida." };

  const curso = await prisma.curso.findUnique({
    where: { id: cursoId },
    select: {
      perfilId: true,
      secciones: {
        where: { seccionPadreId: null },
        select: {
          id: true,
          notas: { select: { id: true, orden: true, puntaje: true } },
          subsecciones: {
            select: { id: true, notas: { select: { id: true, orden: true, puntaje: true } } },
          },
        },
      },
    },
  });
  if (!curso || curso.perfilId !== perfil.id) return { ok: false, error: "No encontrado." };

  // Límites y forma del esquema (lib/esquema.ts). Se valida AQUÍ y no solo en la
  // interfaz: esta acción es un endpoint público y el cliente puede mandar lo
  // que quiera.
  const errorEstructura = validarEstructuraEsquema(secciones);
  if (errorEstructura) return { ok: false, error: errorEstructura };
  const v = validarSecciones(esquemaAEval(secciones));
  if (!v.valido) {
    if (v.subseccionesInvalidas.length > 0) {
      const bad = v.subseccionesInvalidas[0];
      return { ok: false, error: `Las subsecciones de "${bad.nombre}" deben sumar 100 (ahora suman ${bad.suma}).` };
    }
    return { ok: false, error: `Los porcentajes deben sumar 100 (ahora suman ${v.suma}).` };
  }

  // Índices de lo existente.
  const topExistente = new Map(curso.secciones.map((s) => [s.id, s]));
  const subExistente = new Map<string, NotaExistente[]>();
  for (const s of curso.secciones) for (const sub of s.subsecciones) subExistente.set(sub.id, sub.notas);

  const idsTopEntrada = new Set(secciones.map((s) => s.id));
  const idsSubEntrada = new Set(secciones.flatMap((s) => (s.subsecciones ?? []).map((x) => x.id)));

  // Profesores de laboratorio: se eligen del catálogo verificado, no se escriben.
  // Se resuelven todos antes de tocar nada.
  const rSub = await resolverProfesores(
    perfil.universidadId,
    secciones.filter((s) => (s.subsecciones?.length ?? 0) > 0).map((s) => s.profesorId),
  );
  if (!rSub.ok) return { ok: false, error: rSub.error };
  const profIdValido = rSub.porId;

  await prisma.$transaction(async (tx) => {
    // 1. Borra secciones raíz que ya no están (cascada borra sus subsecciones).
    for (const s of curso.secciones) {
      if (!idsTopEntrada.has(s.id)) await tx.seccion.delete({ where: { id: s.id } });
    }
    // 2. Borra subsecciones que ya no están (de padres que sobreviven).
    for (const s of curso.secciones) {
      if (!idsTopEntrada.has(s.id)) continue;
      for (const sub of s.subsecciones) {
        if (!idsSubEntrada.has(sub.id)) await tx.seccion.delete({ where: { id: sub.id } });
      }
    }

    for (let i = 0; i < secciones.length; i++) {
      const s = secciones[i];
      const subs = s.subsecciones ?? [];
      const existente = topExistente.get(s.id);
      const profSub = subs.length > 0 ? String(s.profesorId ?? "").trim() : "";
      const profesorId = profSub ? (profIdValido.get(profSub) ?? null) : null;

      if (subs.length > 0) {
        // GRUPO (laboratorio): sin notas propias.
        let padreId: string;
        if (existente) {
          // Si antes era hoja con notas, se borran (un grupo no tiene notas).
          if (existente.notas.length > 0) await tx.nota.deleteMany({ where: { seccionId: existente.id } });
          await tx.seccion.update({
            where: { id: existente.id },
            data: { nombre: s.nombre.trim(), porcentaje: s.porcentaje, cantidad: 0, orden: i + 1, profesorId },
          });
          padreId = existente.id;
        } else {
          const creada = await tx.seccion.create({
            data: { cursoId, nombre: s.nombre.trim(), porcentaje: s.porcentaje, cantidad: 0, orden: i + 1, profesorId },
            select: { id: true },
          });
          padreId = creada.id;
        }

        for (let j = 0; j < subs.length; j++) {
          const sub = subs[j];
          const notasSub = subExistente.get(sub.id);
          if (notasSub) {
            const cantidadFinal = await reconciliarNotas(tx, sub.id, notasSub, sub.cantidad);
            await tx.seccion.update({
              where: { id: sub.id },
              data: { nombre: sub.nombre.trim(), porcentaje: sub.porcentaje, cantidad: cantidadFinal, orden: j + 1, seccionPadreId: padreId },
            });
          } else {
            await tx.seccion.create({
              data: {
                cursoId,
                seccionPadreId: padreId,
                nombre: sub.nombre.trim(),
                porcentaje: sub.porcentaje,
                cantidad: sub.cantidad,
                orden: j + 1,
                notas: { create: Array.from({ length: sub.cantidad }, (_, k) => ({ orden: k + 1, puntaje: null, puntajeMax: 100 })) },
              },
            });
          }
        }
      } else {
        // HOJA.
        if (existente) {
          const cantidadFinal = await reconciliarNotas(tx, existente.id, existente.notas, s.cantidad);
          await tx.seccion.update({
            where: { id: existente.id },
            data: { nombre: s.nombre.trim(), porcentaje: s.porcentaje, cantidad: cantidadFinal, orden: i + 1, profesorId: null },
          });
        } else {
          await tx.seccion.create({
            data: {
              cursoId,
              nombre: s.nombre.trim(),
              porcentaje: s.porcentaje,
              cantidad: s.cantidad,
              orden: i + 1,
              notas: { create: Array.from({ length: s.cantidad }, (_, k) => ({ orden: k + 1, puntaje: null, puntajeMax: 100 })) },
            },
          });
        }
      }
    }
  });

  return { ok: true, secciones: await cargarSecciones(cursoId) };
}

// Para materias sin créditos: se aprueban sin nota numérica. Solo esas: una
// materia con créditos se cierra con nota (cerrarCurso), porque si no quedaría
// APROBADA sin resultado y fuera del índice. El botón solo se ofrece a las de 0
// créditos, pero la regla se comprueba aquí, que es donde no se puede saltar.
export async function marcarAprobada(cursoId: string): Promise<void> {
  const perfil = await perfilDeSesion();
  if (!perfil) redirect("/");

  const curso = await prisma.curso.findUnique({
    where: { id: cursoId },
    select: { perfilId: true, creditos: true },
  });
  if (!curso || curso.perfilId !== perfil.id) redirect("/semestre");
  if (esCalificable(curso.creditos)) redirect(`/semestre/${cursoId}`);

  await prisma.curso.update({
    where: { id: cursoId },
    data: { estado: "APROBADO", notaFinal: null },
  });
  redirect("/semestre");
}

// ============================================================
// Cierre, retiro y reapertura de cursos
// ============================================================

async function perfilConUni() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return prisma.perfilEstudiante.findUnique({
    where: { userId: session.user.id },
    select: { id: true, universidadId: true },
  });
}

// Un curso con resultado: con nota (cerrado en la app) o solo con letra
// (historial importado o cargado a mano, con notaFinal null).
export type CursoCerradoRef = {
  id: string;
  materiaId: string;
  creditos: number;
  notaFinal: number | null;
  letraFinal: string | null;
  periodo: { anio: number; tipo: TipoPeriodo };
  periodoLabel: string;
};

export type DatosCierre = {
  ok: boolean;
  error?: string;
  // Nota calculada desde las secciones; solo si TODAS tienen puntaje.
  propuesta: number | null;
  completa: boolean;
  profesorActual: string | null;
  profesores: ProfesorOpcion[];
  // Otros cursos ya cerrados del perfil, para calcular el índice antes/después.
  cursosCerrados: CursoCerradoRef[];
};

export async function prepararCierre(cursoId: string): Promise<DatosCierre> {
  const vacio = {
    propuesta: null,
    completa: false,
    profesorActual: null,
    profesores: [] as ProfesorOpcion[],
    cursosCerrados: [] as CursoCerradoRef[],
  };
  const perfil = await perfilConUni();
  if (!perfil) return { ok: false, error: "Sesión no válida.", ...vacio };

  const curso = await prisma.curso.findUnique({
    where: { id: cursoId },
    select: {
      perfilId: true,
      profesor: { select: { nombre: true } },
      secciones: {
        where: { seccionPadreId: null },
        select: {
          nombre: true,
          porcentaje: true,
          cantidad: true,
          notas: { select: { puntaje: true, puntajeMax: true } },
          subsecciones: {
            select: {
              nombre: true,
              porcentaje: true,
              cantidad: true,
              notas: { select: { puntaje: true, puntajeMax: true } },
            },
          },
        },
      },
    },
  });
  if (!curso || curso.perfilId !== perfil.id) return { ok: false, error: "No encontrado.", ...vacio };

  // Completa: todas las hojas (incluidas las de laboratorio) tienen puntaje.
  const { completa, propuesta } = propuestaDeCierre(curso.secciones);

  // Cursos con resultado, por nota O por letra. Filtrar solo por notaFinal
  // dejaba fuera todo el historial importado (notaFinal null + letraFinal), y el
  // "antes" del índice no coincidía con el de /carrera.
  const cerrados = await prisma.curso.findMany({
    where: {
      perfilId: perfil.id,
      id: { not: cursoId },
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
  const cursosCerrados: CursoCerradoRef[] = cerrados.map((c) => ({
    id: c.id,
    materiaId: c.materiaId,
    creditos: c.creditos,
    notaFinal: c.notaFinal,
    letraFinal: c.letraFinal,
    periodo: { anio: c.periodo.anio, tipo: c.periodo.tipo as TipoPeriodo },
    periodoLabel: nombrePeriodo(c.periodo.anio, c.periodo.tipo as TipoPeriodo),
  }));

  // Solo verificados, con id: se elige de la lista (lib/catalogoProfesores.ts).
  const profesores = await profesoresElegibles(perfil.universidadId);

  return {
    ok: true,
    propuesta,
    completa,
    profesorActual: curso.profesor ? nombreCortoProfesor(curso.profesor.nombre) : null,
    profesores,
    cursosCerrados,
  };
}

export type ResultadoCierre = { ok: boolean; error?: string };

// La nota OFICIAL manda: se guarda tal cual llega (el estudiante pudo editarla).
// letraFinal y puntos se derivan SIEMPRE con notaALetra/notaAPuntos, que truncan.
export async function cerrarCurso(input: {
  cursoId: string;
  notaFinal: number;
  /** Id de un profesor del catálogo verificado. Ya no se acepta un nombre. */
  profesorId?: string | null;
}): Promise<ResultadoCierre> {
  const perfil = await perfilConUni();
  if (!perfil) return { ok: false, error: "Sesión no válida." };

  const curso = await prisma.curso.findUnique({
    where: { id: input.cursoId },
    select: { perfilId: true, creditos: true },
  });
  if (!curso || curso.perfilId !== perfil.id) return { ok: false, error: "No encontrado." };
  if (!esCalificable(curso.creditos)) {
    return { ok: false, error: "Las materias sin créditos se aprueban desde la ficha." };
  }
  if (!Number.isFinite(input.notaFinal) || input.notaFinal < 0 || input.notaFinal > 100) {
    return { ok: false, error: "La nota debe estar entre 0 y 100." };
  }

  const letra = notaALetra(input.notaFinal);
  const puntos = notaAPuntos(input.notaFinal);
  // Del tramo de la escala (trunca), igual que la letra: nunca se contradicen.
  const estado = estadoDeCierre(input.notaFinal);

  // Al cerrar el curso el profesor se elige del catálogo verificado.
  const rProf = await resolverProfesor(perfil.universidadId, input.profesorId);
  if (!rProf.ok) return { ok: false, error: rProf.error };
  const profesorId: string | undefined = rProf.id ?? undefined;

  await prisma.curso.update({
    where: { id: input.cursoId },
    data: {
      notaFinal: input.notaFinal,
      letraFinal: letra,
      puntos,
      estado,
      ...(profesorId ? { profesorId } : {}),
    },
  });
  redirect("/semestre");
}

// RETIRADO: elección manual del estudiante, sin nota.
export async function retirarCurso(cursoId: string): Promise<void> {
  const perfil = await perfilConUni();
  if (!perfil) redirect("/");
  const curso = await prisma.curso.findUnique({ where: { id: cursoId }, select: { perfilId: true } });
  if (!curso || curso.perfilId !== perfil.id) redirect("/semestre");
  await prisma.curso.update({
    where: { id: cursoId },
    data: { estado: "RETIRADO", notaFinal: null, letraFinal: null, puntos: null },
  });
  redirect("/semestre");
}

// Reabrir: vuelve a EN_CURSO limpiando la nota, para corregir capturas.
//
// Solo para cursos CON SECCIONES. Uno sin secciones viene del historial
// (importado o cargado por letra): su letra es el único dato que tiene, no hay
// notas debajo de las que volver a calcularla. Reabrirlo la borraba sin más y
// dejaba una ficha vacía en EN_CURSO, apareciendo como materia del semestre
// actual. La ficha ya no ofrece el botón; esto cierra la puerta en el servidor.
export async function reabrirCurso(cursoId: string): Promise<void> {
  const perfil = await perfilConUni();
  if (!perfil) redirect("/");
  const curso = await prisma.curso.findUnique({
    where: { id: cursoId },
    select: { perfilId: true, _count: { select: { secciones: true } } },
  });
  if (!curso || curso.perfilId !== perfil.id) redirect("/semestre");
  if (curso._count.secciones === 0) redirect(`/semestre/${cursoId}`);
  await prisma.curso.update({
    where: { id: cursoId },
    data: { estado: "EN_CURSO", notaFinal: null, letraFinal: null, puntos: null },
  });
  redirect(`/semestre/${cursoId}`);
}

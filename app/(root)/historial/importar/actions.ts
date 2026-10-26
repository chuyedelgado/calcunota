"use server";

import { EstadoCurso } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  esCalificable,
  esMarcadorDeElectiva,
  letraAPuntos,
  letraAprueba,
  secuenciaDePeriodo,
  type Letra,
  type TipoPeriodo,
} from "@/lib/calculos";
import { buscar } from "@/lib/texto";
import { parsearHistorial, type CodigoNota, type FilaHistorial } from "@/lib/importarHistorial";
import { ErrorPdf, extraerTextoHistorial, type MotivoFalloPdf } from "@/lib/importarHistorialPdf";
import { emparejarHistorial, type Emparejamiento, type MateriaRef } from "@/lib/emparejarHistorial";
import { creditosFrecuentes, materiasDeUniversidad } from "@/lib/catalogo";
import { consumirLimite, mensajeLimite } from "@/lib/limite";
import { CURSOS_IMPORTADOS } from "@/lib/expediente";
import { aliasDeMateria } from "@/lib/alias";
import { resolverCreditosCurso } from "@/lib/creditosCurso";
import { planificarFusion } from "@/lib/fusionHistorial";

const LIMITE_BYTES = 5 * 1024 * 1024; // 5 MB
const TIPOS_VALIDOS = new Set<TipoPeriodo>(["PRIMER_SEMESTRE", "SEGUNDO_SEMESTRE", "VERANO"]);
const CODIGOS_VALIDOS = new Set<CodigoNota>(["A", "B", "C", "D", "F", "P", "W", "R", "I"]);

async function perfilDeSesion() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return prisma.perfilEstudiante.findUnique({
    where: { userId: session.user.id },
    select: { id: true, planId: true, universidadId: true },
  });
}

// Materias del plan elegido (créditos del plan). Excluye marcadores de electiva.
async function refsDelPlan(planId: string): Promise<MateriaRef[]> {
  const filas = await prisma.materiaPlan.findMany({
    where: { planId },
    select: { materiaId: true, creditos: true, fundamental: true, materia: { select: { codigo: true, nombre: true } } },
  });
  return filas
    .filter((f) => !esMarcadorDeElectiva(f.materia.codigo))
    .map((f) => ({
      materiaId: f.materiaId,
      codigo: f.materia.codigo,
      nombre: f.materia.nombre,
      creditos: f.creditos,
      fundamental: f.fundamental,
      fuente: "plan" as const,
    }));
}

// Empareja las filas contra un plan concreto: arma refs del plan + catálogo y
// llama al motor puro. Se comparte entre el primer procesado (con PDF) y el
// reemparejado (cuando el estudiante cambia de plan sin volver a subir el PDF).
async function emparejarContraPlan(
  filas: FilaHistorial[],
  planId: string,
  universidadId: string,
): Promise<Emparejamiento[]> {
  const [planRefs, creditos, todas] = await Promise.all([
    refsDelPlan(planId),
    creditosFrecuentes(),
    materiasDeUniversidad(universidadId),
  ]);
  const enPlan = new Set(planRefs.map((r) => r.materiaId));
  const catalogo: MateriaRef[] = todas
    .filter((m) => !enPlan.has(m.id) && !esMarcadorDeElectiva(m.codigo))
    .map((m) => ({
      materiaId: m.id,
      codigo: m.codigo,
      nombre: m.nombre,
      creditos: creditos.get(m.id) ?? 3,
      fundamental: false,
      fuente: "catalogo" as const,
    }));
  return emparejarHistorial(filas, planRefs, catalogo);
}

// El plan debe existir y ser de la misma universidad del estudiante.
async function planEsDeUniversidad(planId: string, universidadId: string): Promise<boolean> {
  const plan = await prisma.planEstudio.findUnique({
    where: { id: planId },
    select: { carrera: { select: { facultad: { select: { universidadId: true } } } } },
  });
  return !!plan && plan.carrera.facultad.universidadId === universidadId;
}

export type RevisionHistorial = {
  ok: boolean;
  error?: string;
  periodos: string[];
  lineasSinReconocer: string[];
  emparejamientos: Emparejamiento[];
};

/**
 * Extrae el texto del PDF, lo parsea y lo empareja contra el plan elegido.
 * El PDF NO se almacena: se procesa en memoria y se descarta.
 */
export async function procesarHistorialPdf(formData: FormData): Promise<RevisionHistorial> {
  const vacio = { periodos: [], lineasSinReconocer: [], emparejamientos: [] };
  const perfil = await perfilDeSesion();
  if (!perfil) return { ok: false, error: "Sesión no válida.", ...vacio };

  const planId = String(formData.get("planId") ?? "");
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File)) return { ok: false, error: "Falta el archivo PDF.", ...vacio };
  if (archivo.type !== "application/pdf" && !archivo.name.toLowerCase().endsWith(".pdf")) {
    return { ok: false, error: "El archivo debe ser un PDF.", ...vacio };
  }
  if (archivo.size === 0) return { ok: false, error: "El archivo está vacío.", ...vacio };
  if (archivo.size > LIMITE_BYTES) return { ok: false, error: "El PDF supera el límite de 5 MB.", ...vacio };

  if (!(await planEsDeUniversidad(planId, perfil.universidadId))) {
    return { ok: false, error: "Plan no válido.", ...vacio };
  }

  // Procesar un PDF es lo más caro de la app en CPU. La clave es el perfil, no la
  // IP: sale de la sesión y no se puede falsificar.
  const limite = await consumirLimite("importarPdf", perfil.id);
  if (!limite.permitido) {
    return { ok: false, error: mensajeLimite(limite.esperaSegundos), ...vacio };
  }

  let texto: string;
  try {
    const datos = new Uint8Array(await archivo.arrayBuffer());
    texto = await extraerTextoHistorial(datos);
  } catch (e) {
    // Un PDF protegido con contraseña NO es lo mismo que uno corrupto: el
    // estudiante puede resolverlo, así que se le dice exactamente qué hacer.
    const motivo = e instanceof ErrorPdf ? e.motivo : "desconocido";
    const mensaje: Record<MotivoFalloPdf, string> = {
      cifrado:
        "Ese PDF está protegido con contraseña. Vuelve a guardarlo sin protección: " +
        "ábrelo en el portal de matrícula y usa Imprimir → Guardar como PDF.",
      corrupto:
        "El archivo no se pudo leer: parece dañado o no es un PDF. " +
        "Descárgalo otra vez desde el portal de matrícula.",
      tiempo:
        "El PDF tardó demasiado en procesarse. Asegúrate de subir solo el Historial " +
        "de Notas, no un documento con muchas páginas.",
      desconocido: "No se pudo leer el PDF. ¿Es el Historial de Notas del portal?",
    };
    return { ok: false, error: mensaje[motivo], ...vacio };
  }

  const { filas, periodosDetectados, lineasSinReconocer } = parsearHistorial(texto);
  if (filas.length === 0) {
    return {
      ok: false,
      error: "No se reconoció ninguna materia. Asegúrate de subir el Historial de Notas del portal de matrícula.",
      periodos: periodosDetectados,
      lineasSinReconocer,
      emparejamientos: [],
    };
  }

  return {
    ok: true,
    periodos: periodosDetectados,
    lineasSinReconocer,
    emparejamientos: await emparejarContraPlan(filas, planId, perfil.universidadId),
  };
}

/**
 * Reempareja las filas ya parseadas contra OTRO plan, sin volver a subir el PDF.
 * Es la salvaguarda de "elegí el plan equivocado": el estudiante cambia de plan
 * en la revisión y las materias se resuelven de nuevo contra el correcto.
 */
export async function reemparejarConPlan(
  filas: FilaHistorial[],
  planId: string,
): Promise<{ ok: boolean; error?: string; emparejamientos: Emparejamiento[] }> {
  const perfil = await perfilDeSesion();
  if (!perfil) return { ok: false, error: "Sesión no válida.", emparejamientos: [] };
  if (!(await planEsDeUniversidad(planId, perfil.universidadId))) {
    return { ok: false, error: "Plan no válido.", emparejamientos: [] };
  }
  // Las filas vienen del cliente: se filtran las que tengan periodo y código
  // válidos antes de reemparejar (el guardado revalida todo de nuevo).
  const limpias = filas.filter(
    (f) =>
      CODIGOS_VALIDOS.has(f.codigoNota) &&
      TIPOS_VALIDOS.has(f.periodo.tipo) &&
      Number.isInteger(f.periodo.anio),
  );
  if (limpias.length === 0) {
    return { ok: false, error: "No hay materias para reemparejar.", emparejamientos: [] };
  }
  return { ok: true, emparejamientos: await emparejarContraPlan(limpias, planId, perfil.universidadId) };
}

/** Búsqueda manual para reasignar una materia difusa o sin resolver. */
export async function buscarMateriaParaImportar(query: string, planId: string): Promise<MateriaRef[]> {
  const perfil = await perfilDeSesion();
  if (!perfil) return [];
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return [];

  // El plan debe ser de la universidad del estudiante, igual que en
  // procesarHistorialPdf y reemparejarConPlan. Era la única de las tres que no lo
  // comprobaba: los pénsums son catálogo público y hoy solo hay una universidad,
  // pero la comprobación no debe depender de eso.
  if (!(await planEsDeUniversidad(planId, perfil.universidadId))) return [];

  const planRefs = await refsDelPlan(planId);
  const enPlan = new Map(planRefs.map((r) => [r.materiaId, r]));

  // Catálogo desde la caché: buscar() lo necesita completo para tolerar tildes.
  const todas = await materiasDeUniversidad(perfil.universidadId);
  const top = buscar(todas, q, (m) => m.nombre, (m) => `${m.codigo} ${aliasDeMateria(m.nombre)}`)
    .filter((m) => !esMarcadorDeElectiva(m.codigo))
    .slice(0, 20);
  if (top.length === 0) return [];

  const creditos = await creditosFrecuentes();
  return top.map((m) => {
    const enp = enPlan.get(m.id);
    if (enp) return enp;
    return {
      materiaId: m.id,
      codigo: m.codigo,
      nombre: m.nombre,
      creditos: creditos.get(m.id) ?? 3,
      fundamental: false,
      fuente: "catalogo" as const,
    };
  });
}

// --- Guardado ---

export type ItemImportado = {
  materiaId: string;
  /**
   * Solo cuenta si la materia está FUERA del plan de la importación (entero
   * 0-12). Dentro del plan, el servidor relee créditos y fundamental de
   * MateriaPlan y este valor se ignora. Ya no se manda `fundamental`: fuera del
   * plan es siempre false. Ver lib/creditosCurso.ts.
   */
  creditos: number;
  anio: number;
  tipo: TipoPeriodo;
  codigoNota: CodigoNota;
};

export type ResultadoGuardado = {
  ok: boolean;
  error?: string;
  guardados: number;
  /**
   * Cursos con esquema de evaluación que el guardado respetó: en "reemplazar",
   * todos los del expediente; en "fusionar", los que chocaban con una materia
   * del PDF y no se pisaron. Para poder decirlo.
   */
  conservados?: number;
};

const ERROR_SIN_CAMBIOS =
  "No se pudo guardar el historial. Tu expediente no se modificó: inténtalo de nuevo en un momento.";

function resolverEstado(
  codigo: CodigoNota,
  calificable: boolean,
): { estado: EstadoCurso; letra: Letra | null; puntos: number | null } {
  if (codigo === "R") return { estado: EstadoCurso.RETIRADO, letra: null, puntos: null };
  // Una incompleta es un intento cerrado del pasado, NO un curso activo. El
  // esquema no tiene INCOMPLETA, así que va a RETIRADO: se registra sin contar y
  // sin activarse. Nunca EN_CURSO: ese estado significa "periodo activo" (lib/
  // contextoEstudiante.ts filtra enCurso solo por estado), y una I de 2024
  // aparecería como si el estudiante la cursara hoy.
  if (codigo === "I") return { estado: EstadoCurso.RETIRADO, letra: null, puntos: null };
  if (codigo === "P" || codigo === "W") return { estado: EstadoCurso.APROBADO, letra: null, puntos: null };
  // A/B/C/D/F. Una materia sin créditos no se califica: se aprueba sin letra.
  if (!calificable) return { estado: EstadoCurso.APROBADO, letra: null, puntos: null };
  const letra = codigo as Letra;
  return {
    estado: letraAprueba(letra) ? EstadoCurso.APROBADO : EstadoCurso.REPROBADO,
    letra,
    puntos: letraAPuntos(letra),
  };
}

// El plan de la importación debe ser de la MISMA CARRERA que el perfil: la
// pantalla deja elegir otra versión del plan (la salvaguarda de "elegí el plan
// equivocado"), pero no un plan cualquiera. De él salen los créditos y el
// carácter fundamental de lo que se guarda, así que no puede elegirse a dedo.
async function planEsDeLaCarrera(planId: string, planDelPerfil: string): Promise<boolean> {
  if (typeof planId !== "string" || planId === "") return false;
  const [plan, delPerfil] = await Promise.all([
    prisma.planEstudio.findUnique({ where: { id: planId }, select: { carreraId: true } }),
    prisma.planEstudio.findUnique({ where: { id: planDelPerfil }, select: { carreraId: true } }),
  ]);
  return !!plan && !!delPerfil && plan.carreraId === delPerfil.carreraId;
}

/**
 * Guarda el historial revisado.
 *
 * - "reemplazar": borra los cursos IMPORTADOS previos (los que no tienen esquema
 *   de evaluación) y reescribe con lo del PDF. Los cursos con notas capturadas a
 *   mano se conservan siempre; ver lib/expediente.ts.
 * - "fusionar": respeta todo lo existente y hace upsert por (materia, periodo).
 *
 * En los DOS modos, una materia del PDF que choca con un curso con secciones no
 * lo pisa: se cuenta como conservada (lib/fusionHistorial.ts).
 *
 * Los créditos y el fundamental NO se toman del cliente para las materias del
 * plan de la importación (`planId`): se releen de MateriaPlan (deuda #6).
 *
 * OJO con "fusionar": si el estudiante cambió de plan, las materias del plan
 * nuevo tienen otro materiaId, así que el upsert NO choca con los cursos viejos
 * y los deja vivos. Esa fue la causa del índice inflado del primer usuario de
 * prueba. Por eso la pantalla ya no preselecciona ningún modo.
 */
export async function guardarHistorialImportado(
  items: ItemImportado[],
  modo: "reemplazar" | "fusionar",
  planId: string,
): Promise<ResultadoGuardado> {
  const perfil = await perfilDeSesion();
  if (!perfil) return { ok: false, error: "Sesión no válida.", guardados: 0 };
  if (!Array.isArray(items)) return { ok: false, error: "Datos inválidos.", guardados: 0 };
  if (modo !== "reemplazar" && modo !== "fusionar") {
    return { ok: false, error: "Modo de guardado inválido.", guardados: 0 };
  }
  if (items.length === 0) return { ok: true, guardados: 0 };
  if (!(await planEsDeLaCarrera(planId, perfil.planId))) {
    return { ok: false, error: "Plan no válido.", guardados: 0 };
  }

  // "Reemplazar" borra y reescribe el expediente entero: se acota aparte, con un
  // cupo más estrecho que el de una escritura normal.
  const limite = await consumirLimite(
    modo === "reemplazar" ? "reemplazarHistorial" : "escrituraAutenticada",
    perfil.id,
  );
  if (!limite.permitido) {
    return { ok: false, error: mensajeLimite(limite.esperaSegundos), guardados: 0 };
  }

  const anioActual = new Date().getFullYear();

  // Validación previa: materias de la UTP, periodos y créditos. Todo antes de
  // escribir nada, para que un ítem malo no deje el lote a medias.
  const materiaIds = [...new Set(items.map((i) => i.materiaId))];
  const [validas, filasPlan] = await Promise.all([
    prisma.materia.findMany({
      where: { id: { in: materiaIds }, universidadId: perfil.universidadId },
      select: { id: true },
    }),
    prisma.materiaPlan.findMany({
      where: { planId, materiaId: { in: materiaIds } },
      select: { materiaId: true, creditos: true, fundamental: true },
    }),
  ]);
  const idsValidos = new Set(validas.map((m) => m.id));
  const delPlan = new Map(filasPlan.map((f) => [f.materiaId, { creditos: f.creditos, fundamental: f.fundamental }]));

  type Resuelto = {
    materiaId: string;
    creditos: number;
    fundamental: boolean;
    anio: number;
    tipo: TipoPeriodo;
    codigoNota: CodigoNota;
  };
  const resueltos: Resuelto[] = [];
  for (const it of items) {
    if (!idsValidos.has(it.materiaId)) return { ok: false, error: "Una materia no existe en la UTP.", guardados: 0 };
    if (!TIPOS_VALIDOS.has(it.tipo)) return { ok: false, error: "Periodo inválido.", guardados: 0 };
    if (!CODIGOS_VALIDOS.has(it.codigoNota)) return { ok: false, error: "Código de nota inválido.", guardados: 0 };
    if (!Number.isInteger(it.anio) || it.anio < 1980 || it.anio > anioActual + 1) {
      return { ok: false, error: "Hay un año de periodo fuera de rango.", guardados: 0 };
    }
    const cr = resolverCreditosCurso(it.creditos, delPlan.get(it.materiaId));
    if (!cr.ok) return { ok: false, error: cr.error, guardados: 0 };
    resueltos.push({
      materiaId: it.materiaId,
      creditos: cr.creditos,
      fundamental: cr.fundamental,
      anio: it.anio,
      tipo: it.tipo,
      codigoNota: it.codigoNota,
    });
  }

  // Los periodos son catálogo COMPARTIDO y su upsert es idempotente: van fuera
  // de la transacción. Si algo falla después, un periodo creado de más no
  // cambia nada del expediente.
  const periodoId = new Map<string, string>();
  try {
    for (const r of resueltos) {
      const k = `${r.anio}|${r.tipo}`;
      if (periodoId.has(k)) continue;
      const p = await prisma.periodo.upsert({
        where: { anio_tipo: { anio: r.anio, tipo: r.tipo } },
        create: { anio: r.anio, tipo: r.tipo },
        update: {},
        select: { id: true },
      });
      periodoId.set(k, p.id);
    }
  } catch (e) {
    console.error("guardarHistorialImportado: periodos", e);
    return { ok: false, error: ERROR_SIN_CAMBIOS, guardados: 0 };
  }

  const porEscribir = resueltos.map((r) => ({
    ...r,
    periodoId: periodoId.get(`${r.anio}|${r.tipo}`)!,
    secuencia: secuenciaDePeriodo(r.anio, r.tipo),
  }));

  // EL BORRADO Y LA ESCRITURA VAN EN UNA SOLA TRANSACCIÓN.
  //
  // Antes "reemplazar" hacía el deleteMany y luego un upsert por materia, cada
  // uno por su lado: si la conexión se caía a mitad (o vencía la función), el
  // estudiante se quedaba con el historial borrado y medio reescrito, y un
  // índice que no era ni el viejo ni el nuevo. Ahora o entra todo o no cambia
  // nada. 20 s de margen: un historial completo son ~70 upserts.
  try {
    return await prisma.$transaction(
      async (tx) => {
        // REEMPLAZAR SOLO BORRA LO QUE EL PDF PUEDE DEVOLVER.
        //
        // Antes esto era un deleteMany por perfilId a secas, y se llevaba por
        // delante los cursos creados a mano y el semestre en curso con sus notas
        // capturadas. Eso no lo arregla una confirmación mejor redactada: una vez
        // borrado, el estudiante no tiene forma de recuperarlo, porque las notas
        // parciales del semestre no salen en el historial oficial.
        //
        // El criterio y su porqué están en lib/expediente.ts (CURSOS_IMPORTADOS).
        if (modo === "reemplazar") {
          await tx.curso.deleteMany({ where: { perfilId: perfil.id, ...CURSOS_IMPORTADOS } });
        }

        // Expediente tras el posible borrado: para marcar repeticiones y para
        // no pisar los cursos con secciones.
        const existentes = await tx.curso.findMany({
          where: { perfilId: perfil.id },
          select: {
            materiaId: true,
            periodoId: true,
            periodo: { select: { anio: true, tipo: true } },
            _count: { select: { secciones: true } },
          },
        });
        const plan = planificarFusion(
          porEscribir,
          existentes.map((e) => ({
            materiaId: e.materiaId,
            periodoId: e.periodoId,
            secuencia: secuenciaDePeriodo(e.periodo.anio, e.periodo.tipo as TipoPeriodo),
            tieneSecciones: e._count.secciones > 0,
          })),
        );

        let guardados = 0;
        for (const it of plan.escribir) {
          const { estado, letra, puntos } = resolverEstado(it.codigoNota, esCalificable(it.creditos));
          const datos = {
            creditos: it.creditos,
            fundamental: it.fundamental,
            esRepeticion: it.esRepeticion,
            estado,
            notaFinal: null,
            letraFinal: letra,
            puntos,
          };
          await tx.curso.upsert({
            where: {
              perfilId_materiaId_periodoId: { perfilId: perfil.id, materiaId: it.materiaId, periodoId: it.periodoId },
            },
            create: { perfilId: perfil.id, materiaId: it.materiaId, periodoId: it.periodoId, ...datos },
            update: datos,
            select: { id: true },
          });
          guardados++;
        }

        // En "reemplazar" sobrevivieron al borrado todos los cursos con
        // secciones, choquen o no con el PDF: esos son los conservados. En
        // "fusionar" no se borró nada, así que solo cuentan los que el PDF
        // traía y no se pisaron.
        const conservados =
          modo === "reemplazar"
            ? existentes.filter((e) => e._count.secciones > 0).length
            : plan.conservados.length;

        return { ok: true, guardados, conservados };
      },
      { timeout: 20000 },
    );
  } catch (e) {
    console.error("guardarHistorialImportado: transacción", e);
    return { ok: false, error: ERROR_SIN_CAMBIOS, guardados: 0 };
  }
}

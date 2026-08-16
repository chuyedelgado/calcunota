// Estado del expediente de un estudiante: qué se puede reemplazar sin perder
// trabajo, y cuánto de lo cargado no encaja con su plan.
//
// Vive aparte porque lo consultan cuatro sitios que no se conocen entre sí: la
// acción que guarda el historial, la pantalla de importar, /carrera y /perfil.
// Si el criterio se duplicara, en cuanto uno cambiara la confirmación empezaría
// a prometer una cosa y el borrado a hacer otra.

import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";

/**
 * QUÉ CUENTA COMO "IMPORTADO", Y POR QUÉ ES ESTA LA SEÑAL.
 *
 * "Reemplazar" solo puede borrar lo que se reconstruye volviendo a subir el PDF.
 * No hay un campo `origen` en Curso, pero hay una señal indirecta que basta:
 *
 *   un curso importado del historial NUNCA tiene secciones.
 *
 * El importador guarda el resultado ya cerrado (letraFinal + puntos) y no crea
 * ningún esquema de evaluación. Las secciones solo aparecen cuando el estudiante
 * arma la materia a mano —desde /semestre/agregar, desde "armar semestre" o al
 * editar el esquema en la calculadora— y las notas que captura cuelgan de ellas.
 *
 * Así que "sin secciones" = "vino del PDF, o al menos no hay nada dentro que
 * perder". Y al revés: si tiene secciones, dentro puede haber horas de trabajo
 * que ningún PDF va a devolver, porque las notas parciales del semestre en curso
 * no están en el historial oficial.
 *
 * El caso límite conocido: una materia de 0 créditos agregada a mano tampoco
 * tiene secciones (no se califica), así que se borraría. Es aceptable —aparece
 * en el PDF con su código P y vuelve a entrar sola en la reimportación— y no
 * lleva ninguna nota dentro.
 */
export const CURSOS_IMPORTADOS = { secciones: { none: {} } } satisfies Prisma.CursoWhereInput;

export type ConteoExpediente = {
  /** Cursos que "reemplazar" borraría. */
  reemplazables: number;
  /** Cursos con esquema de evaluación: se conservan siempre. */
  protegidos: number;
  total: number;
};

export async function contarExpediente(perfilId: string): Promise<ConteoExpediente> {
  const [total, protegidos] = await Promise.all([
    prisma.curso.count({ where: { perfilId } }),
    prisma.curso.count({ where: { perfilId, secciones: { some: {} } } }),
  ]);
  return { total, protegidos, reemplazables: total - protegidos };
}

export type DesajustePlan = {
  /** Cursos con nota cuya materia no está en el plan actual. */
  fueraDelPlan: number;
  /** Cursos con nota en total. */
  conNota: number;
  /**
   * Créditos que esos cursos aportan al ÍNDICE y no al AVANCE. Es el número que
   * le explica al estudiante por qué las dos cuentas no cuadran.
   */
  creditosFuera: number;
  /** Proporción sobre el total con nota, 0..1. */
  proporcion: number;
};

/**
 * Cuántos cursos del expediente no pertenecen al plan actual.
 *
 * Es la señal de "te equivocaste de plan". Un desajuste pequeño es NORMAL y no
 * hay que alarmar por él: las convalidaciones, las nivelaciones fuera del pénsum
 * y las materias de un plan anterior caen legítimamente aquí. Lo que delata el
 * error es que sean MUCHOS, por eso quien avisa mira la proporción y no el
 * número suelto (ver UMBRAL_DESAJUSTE).
 *
 * Solo cuenta cursos CON NOTA: son los que entran al índice y por tanto los
 * únicos que pueden desviarlo.
 */
export async function medirDesajusteDePlan(perfilId: string, planId: string): Promise<DesajustePlan> {
  const [enPlan, cursos] = await Promise.all([
    prisma.materiaPlan.findMany({ where: { planId }, select: { materiaId: true } }),
    prisma.curso.findMany({
      where: { perfilId, OR: [{ letraFinal: { not: null } }, { notaFinal: { not: null } }] },
      select: { materiaId: true, creditos: true },
    }),
  ]);
  const idsPlan = new Set(enPlan.map((m) => m.materiaId));
  const fuera = cursos.filter((c) => !idsPlan.has(c.materiaId));
  return {
    conNota: cursos.length,
    fueraDelPlan: fuera.length,
    creditosFuera: fuera.reduce((a, c) => a + c.creditos, 0),
    proporcion: cursos.length === 0 ? 0 : fuera.length / cursos.length,
  };
}

/**
 * Umbral para avisar de plan probablemente equivocado. El mismo que ya usaba la
 * pantalla de revisión del importador, para que la señal no cambie de criterio
 * entre antes y después de guardar.
 */
export const UMBRAL_DESAJUSTE = { MINIMO_CURSOS: 5, PROPORCION: 0.4 } as const;

export function planProbablementeEquivocado(d: DesajustePlan): boolean {
  return d.conNota >= UMBRAL_DESAJUSTE.MINIMO_CURSOS && d.proporcion >= UMBRAL_DESAJUSTE.PROPORCION;
}

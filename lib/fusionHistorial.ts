// Qué hace el guardado del historial importado con cada materia del PDF, frente
// a lo que el estudiante ya tiene en su expediente. Es lógica pura (sin Prisma)
// para poder probarla: la acción solo lee, llama aquí y escribe.
//
// La regla que importa: un curso CON SECCIONES no se toca nunca. Tiene un
// esquema de evaluación armado en la app y, casi siempre, una nota numérica
// cerrada (87.5) que el PDF no trae: el historial oficial solo da la letra. Si
// el upsert lo pisara, dejaría `notaFinal = null` y la letra del PDF, y la nota
// real se perdería sin aviso. Es el mismo criterio que usa "reemplazar" para
// decidir qué borra (CURSOS_IMPORTADOS en lib/expediente.ts), aplicado ahora
// también a la escritura y en los dos modos.

export type CursoExistente = {
  materiaId: string;
  periodoId: string;
  /** secuenciaDePeriodo(anio, tipo) del periodo del curso. */
  secuencia: number;
  tieneSecciones: boolean;
};

export type ItemPorEscribir = {
  materiaId: string;
  periodoId: string;
  secuencia: number;
};

export type PlanFusion<T> = {
  /** Se escriben (upsert) con su marca de repetición ya calculada. */
  escribir: (T & { esRepeticion: boolean })[];
  /** Chocan con un curso que tiene secciones: se respetan tal cual. */
  conservados: T[];
};

const clave = (materiaId: string, periodoId: string) => `${materiaId}|${periodoId}`;

/**
 * Separa las materias del PDF entre las que se escriben y las que se conservan,
 * y marca las repeticiones. Un intento es repetición si hay otro de la misma
 * materia en un periodo anterior, ya sea en el expediente o en este mismo lote.
 *
 * `existentes` debe ser el expediente DESPUÉS del posible borrado de
 * "reemplazar": lo borrado ya no cuenta ni para conservar ni para repetir.
 */
export function planificarFusion<T extends ItemPorEscribir>(
  items: T[],
  existentes: CursoExistente[],
): PlanFusion<T> {
  const protegidos = new Set(
    existentes.filter((e) => e.tieneSecciones).map((e) => clave(e.materiaId, e.periodoId)),
  );

  const secuencias = new Map<string, number[]>();
  const anotar = (materiaId: string, s: number) =>
    secuencias.set(materiaId, [...(secuencias.get(materiaId) ?? []), s]);
  for (const e of existentes) anotar(e.materiaId, e.secuencia);
  for (const it of items) anotar(it.materiaId, it.secuencia);

  const plan: PlanFusion<T> = { escribir: [], conservados: [] };
  for (const it of items) {
    if (protegidos.has(clave(it.materiaId, it.periodoId))) {
      plan.conservados.push(it);
      continue;
    }
    const esRepeticion = (secuencias.get(it.materiaId) ?? []).some((s) => s < it.secuencia);
    plan.escribir.push({ ...it, esRepeticion });
  }
  return plan;
}

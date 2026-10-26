// Proyección del índice acumulado hacia un objetivo, razonando en PUNTOS por
// crédito (escala 0-3), no en notas 0-100. Se apoya en los totales que ya
// devuelve calcularIndice() (puntos y créditos que cuentan). No reimplementa
// el motor; solo hace la aritmética de "qué me falta".

export type ProyeccionCarrera = {
  objetivo: number;
  indiceActual: number;
  creditosRestantes: number;
  /** null si ya no quedan créditos por cursar */
  puntosPromedioPorCredito: number | null;
  /** Aun sacando 0 en lo que falta, el objetivo ya está asegurado */
  yaLogrado: boolean;
  /** Alcanzable si el promedio necesario por crédito no pasa de 3 (A) */
  alcanzable: boolean;
  /** Índice máximo posible si saca A (3) en todos los créditos restantes */
  indiceMaximoAlcanzable: number;
};

export function proyectarObjetivoCarrera(
  puntosActuales: number,
  creditosActuales: number,
  totalPlan: number,
  objetivo: number,
): ProyeccionCarrera {
  const creditosRestantes = Math.max(0, totalPlan - creditosActuales);
  const indiceActual = creditosActuales > 0 ? puntosActuales / creditosActuales : 0;
  const indiceMaximoAlcanzable =
    totalPlan > 0 ? (puntosActuales + 3 * creditosRestantes) / totalPlan : indiceActual;

  if (creditosRestantes <= 0) {
    const yaLogrado = indiceActual >= objetivo;
    return {
      objetivo,
      indiceActual,
      creditosRestantes: 0,
      puntosPromedioPorCredito: null,
      yaLogrado,
      alcanzable: yaLogrado,
      indiceMaximoAlcanzable: indiceActual,
    };
  }

  // creditosActuales + creditosRestantes = totalPlan
  const puntosNecesariosTotales = objetivo * totalPlan;
  const puntosFaltantes = puntosNecesariosTotales - puntosActuales;
  const puntosPromedioPorCredito = puntosFaltantes / creditosRestantes;

  return {
    objetivo,
    indiceActual,
    creditosRestantes,
    puntosPromedioPorCredito,
    // Aun con 0 en todo lo que falta, el mínimo final (puntos/total) >= objetivo.
    yaLogrado: puntosFaltantes <= 1e-9,
    alcanzable: puntosPromedioPorCredito <= 3 + 1e-9,
    indiceMaximoAlcanzable,
  };
}

/**
 * Créditos del plan que faltan por cumplir: total del plan menos el AVANCE
 * (requisitos del plan satisfechos, lib/avance.ts). Nunca menos que cero.
 */
export function creditosPlanRestantes(totalPlan: number, creditosAvance: number): number {
  return Math.max(0, totalPlan - creditosAvance);
}

/**
 * Proyección al objetivo con los créditos que faltan medidos sobre el PLAN.
 *
 * Por qué no basta `proyectarObjetivoCarrera(puntos, creditosIndice, totalPlan)`:
 * eso calcula lo que falta como `totalPlan − créditos del índice`, y el índice
 * cuenta cursos con nota, no requisitos. Una F suma sus créditos al
 * denominador sin cumplir nada del plan, y una materia fuera del pénsum
 * tampoco; las dos "acortaban" la carrera en la proyección. Lo que falta es lo
 * que falta del plan (avance), y esos créditos se suman a los que ya pesan en
 * el índice: el denominador final es `créditos del índice + restantes`.
 *
 * No se unifican índice y avance: cada número sale de su propia cuenta y aquí
 * solo se combinan para responder "qué promedio necesito en lo que me queda".
 */
export function proyectarObjetivoConAvance(
  puntosActuales: number,
  creditosIndice: number,
  creditosAvance: number,
  totalPlan: number,
  objetivo: number,
): ProyeccionCarrera {
  const restantes = creditosPlanRestantes(totalPlan, creditosAvance);
  return proyectarObjetivoCarrera(puntosActuales, creditosIndice, creditosIndice + restantes, objetivo);
}

// Traduce un promedio de puntos-por-crédito (0-3) a una referencia de letra.
// A=3, B=2, C=1, D=0. Entre enteros, "entre X y Y" para no engañar.
const PUNTOS_LETRA = ["D", "C", "B", "A"] as const;

export function referenciaLetra(promedioPuntos: number): string {
  const p = Math.max(0, Math.min(3, promedioPuntos));
  const lo = Math.floor(p);
  const hi = Math.ceil(p);
  if (lo === hi) return `el equivalente a ${PUNTOS_LETRA[lo]}`;
  return `entre ${PUNTOS_LETRA[lo]} y ${PUNTOS_LETRA[hi]}`;
}

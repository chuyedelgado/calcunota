// Resultado de un curso: letra efectiva, estado al cerrar, último intento por
// materia y nota propuesta para el cierre. Son reglas que antes se repetían a
// mano en cada pantalla (y en algunas con la comparación en crudo `nota >= 61`,
// que no trunca). Todo se apoya en lib/calculos.ts; aquí no se reimplementa la
// escala, solo se aplica de forma uniforme.

import {
  calcularEstadoMateria,
  letraHabilitaGraduacion,
  notaALetra,
  notaARango,
  secuenciaDePeriodo,
  type Letra,
  type SeccionEvaluacion,
  type TipoPeriodo,
} from "./calculos";

// ============================================================
// Letra y estado
// ============================================================

/**
 * Letra con la que cuenta un curso. Si tiene nota numérica (cerrado en la app),
 * la letra sale de la nota TRUNCADA; si no, es la letra guardada (historial
 * importado o cargado a mano, que tiene `notaFinal = null`). Misma precedencia
 * que lib/indice.ts: manda la nota cuando existe.
 */
export function letraEfectiva(c: { notaFinal: number | null; letraFinal: string | null }): Letra | null {
  if (c.notaFinal !== null) return notaALetra(c.notaFinal) as Letra;
  return (c.letraFinal as Letra | null) ?? null;
}

/**
 * Estado con el que se guarda un curso cerrado con nota. Sale del tramo de la
 * escala (que trunca), no de `nota >= 61`: así el estado nunca contradice a la
 * letra que se muestra al lado.
 */
export function estadoDeCierre(nota: number): "APROBADO" | "REPROBADO" {
  return notaARango(nota).aprueba ? "APROBADO" : "REPROBADO";
}

/**
 * ¿Esta nota permite graduarse con la materia? Igual que `habilitaGraduacion`
 * de lib/calculos.ts, pero sobre la letra TRUNCADA: con 70.99999999999999 (ruido
 * de coma flotante de un 71 exacto) la letra es C y la respuesta es sí.
 */
export function notaHabilitaGraduacion(nota: number, fundamental: boolean): boolean {
  return letraHabilitaGraduacion(notaALetra(nota) as Letra, fundamental);
}

// ============================================================
// Intentos de una materia
// ============================================================

export type IntentoCurso = {
  materiaId: string;
  notaFinal: number | null;
  letraFinal: string | null;
  periodo: { anio: number; tipo: TipoPeriodo };
};

/**
 * Último intento CON RESULTADO de cada materia (por calendario). Un curso en
 * curso o retirado no tiene letra y no cuenta como intento: retirarse no borra
 * la D anterior, y la que se está repitiendo sigue valiendo hasta cerrar.
 */
export function ultimoIntentoPorMateria<T extends IntentoCurso>(cursos: T[]): Map<string, T> {
  const ultimo = new Map<string, T>();
  for (const c of cursos) {
    if (letraEfectiva(c) === null) continue;
    const previo = ultimo.get(c.materiaId);
    if (
      !previo ||
      secuenciaDePeriodo(c.periodo.anio, c.periodo.tipo) >
        secuenciaDePeriodo(previo.periodo.anio, previo.periodo.tipo)
    ) {
      ultimo.set(c.materiaId, c);
    }
  }
  return ultimo;
}

/**
 * Fundamentales que hoy bloquean la graduación: aquellas cuyo ÚLTIMO intento
 * es una D. Una D que luego se repitió y se aprobó con C ya no bloquea, aunque
 * su fila siga en el expediente.
 */
export function fundamentalesConDVigente<T extends IntentoCurso & { fundamental: boolean }>(
  cursos: T[],
): T[] {
  return [...ultimoIntentoPorMateria(cursos).values()].filter((c) => {
    const l = letraEfectiva(c);
    return c.fundamental && l !== null && l !== "F" && !letraHabilitaGraduacion(l, true);
  });
}

/**
 * D previa de la misma materia que se borraría del índice al cerrar un intento
 * en el periodo dado (regla 2 de la UTP). Usa la letra efectiva, así que también
 * detecta una D importada del historial, que no tiene nota numérica.
 */
export function buscarDPrevia<T extends IntentoCurso>(
  cursos: T[],
  materiaId: string,
  anio: number,
  tipo: TipoPeriodo,
): T | null {
  const seqNueva = secuenciaDePeriodo(anio, tipo);
  return (
    cursos.find(
      (c) =>
        c.materiaId === materiaId &&
        letraEfectiva(c) === "D" &&
        secuenciaDePeriodo(c.periodo.anio, c.periodo.tipo) < seqNueva,
    ) ?? null
  );
}

// ============================================================
// Nota propuesta al cerrar
// ============================================================

type NotaDb = { puntaje: number | null; puntajeMax: number };

/** Sección tal como sale de Prisma: raíz con sus subsecciones (laboratorio). */
export type SeccionDb = {
  nombre: string;
  porcentaje: number;
  cantidad: number;
  notas: NotaDb[];
  subsecciones: { nombre: string; porcentaje: number; cantidad: number; notas: NotaDb[] }[];
};

/**
 * Árbol de Prisma → forma del motor. Un grupo (laboratorio) no tiene notas
 * propias: aporta sus subsecciones, cuyo porcentaje es RELATIVO al padre.
 */
export function seccionesDbAEval(secciones: SeccionDb[]): SeccionEvaluacion[] {
  return secciones.map((s) =>
    s.subsecciones.length > 0
      ? {
          nombre: s.nombre,
          porcentaje: s.porcentaje,
          cantidad: 0,
          notas: [],
          subsecciones: s.subsecciones.map((sub) => ({
            nombre: sub.nombre,
            porcentaje: sub.porcentaje,
            cantidad: sub.cantidad,
            notas: sub.notas.map((n) => ({ puntaje: n.puntaje, puntajeMax: n.puntajeMax })),
          })),
        }
      : {
          nombre: s.nombre,
          porcentaje: s.porcentaje,
          cantidad: s.cantidad,
          notas: s.notas.map((n) => ({ puntaje: n.puntaje, puntajeMax: n.puntajeMax })),
        },
  );
}

export type PropuestaCierre = {
  /** Todas las hojas (incluidas las de laboratorio) tienen puntaje. */
  completa: boolean;
  /** Nota final calculada; solo si el esquema está completo. */
  propuesta: number | null;
  /** Puntos ya asegurados (lo pendiente cuenta 0). Sirve para "vas en N". */
  notaActual: number;
  /** Hay al menos una nota anotada (si no, "vas en 0" no dice nada). */
  algunaNota: boolean;
};

/**
 * Nota que se propone al cerrar una materia. Recibe las secciones RAÍZ con sus
 * subsecciones (consulta con `seccionPadreId: null`): si llegan todas planas, el
 * grupo del laboratorio aparece sin notas y la propuesta nunca sale.
 */
export function propuestaDeCierre(secciones: SeccionDb[]): PropuestaCierre {
  const hojas = secciones.flatMap((s) => (s.subsecciones.length > 0 ? s.subsecciones : [s]));
  const completa =
    hojas.length > 0 && hojas.every((h) => h.notas.length > 0 && h.notas.every((n) => n.puntaje !== null));
  const algunaNota = hojas.some((h) => h.notas.some((n) => n.puntaje !== null));
  const { notaActual } = calcularEstadoMateria(seccionesDbAEval(secciones));
  return { completa, propuesta: completa ? notaActual : null, notaActual, algunaNota };
}

// Datos de prueba DETERMINISTAS. Sin base de datos, sin red, sin fechas: el
// mismo resultado en cualquier computadora y en cualquier orden (RNF-01, RNF-03).

import type { SeccionEvaluacion } from "../lib/calculos";
import type { CursoParaIndice } from "../lib/indice";
import type { MateriaRef } from "../lib/emparejarHistorial";
import type { FilaHistorial } from "../lib/importarHistorial";

/**
 * Una sección del esquema. OJO con el nombre del campo: es `puntajeMax`, no
 * `puntajeMaximo`. Con el nombre mal, `notaActual` sale NaN pero
 * `porcentajeRestante` sale BIEN, así que parece que funciona.
 */
export function seccion(
  nombre: string,
  porcentaje: number,
  notas: (number | null)[],
  puntajeMax = 100,
): SeccionEvaluacion {
  return {
    nombre,
    porcentaje,
    cantidad: notas.length,
    notas: notas.map((puntaje) => ({ puntaje, puntajeMax })),
  };
}

// ── CU-07 y CU-08 · Programación II ──────────────────────────────────────────
// Parciales 40 % (2 sobre 100) · Laboratorios 35 % (3 sobre 50) · Final 25 % (1).
// Cada parcial pesa 20 %, cada laboratorio 35/3 = 11.667 % y el final 25 %.

export function programacionII(notas: {
  parciales?: (number | null)[];
  laboratorios?: (number | null)[];
  final?: (number | null)[];
} = {}): SeccionEvaluacion[] {
  const rellenar = (dadas: (number | null)[] | undefined, total: number) =>
    Array.from({ length: total }, (_, i) => dadas?.[i] ?? null);
  return [
    seccion("Parciales", 40, rellenar(notas.parciales, 2)),
    seccion("Laboratorios", 35, rellenar(notas.laboratorios, 3), 50),
    seccion("Examen final", 25, rellenar(notas.final, 1)),
  ];
}

// ── CU-08 · CP-03 · Estructuras de Datos, el límite A/B ──────────────────────
// 30·84 + 35·92 + 35·96 vale 91 exacto en aritmética decimal, pero en coma
// flotante da 90.99999999999999. Esa precondición la comprueba el propio caso.
export const estructurasDeDatosLimite: SeccionEvaluacion[] = [
  seccion("Parciales", 30, [84]),
  seccion("Laboratorios", 35, [92]),
  seccion("Examen final", 35, [96]),
];

// ── CU-07 · esquemas que llegan al servidor ──────────────────────────────────

export const esquemaValido = [
  { nombre: "Parciales", porcentaje: 40, cantidad: 2 },
  { nombre: "Laboratorios", porcentaje: 35, cantidad: 3 },
  { nombre: "Examen final", porcentaje: 25, cantidad: 1 },
];

/** CP-08: los porcentajes suman 100, pero una sección trae 500 evaluaciones. */
export const esquemaCon500Notas = [
  { nombre: "Parciales", porcentaje: 40, cantidad: 2 },
  { nombre: "Talleres", porcentaje: 35, cantidad: 500 },
  { nombre: "Examen final", porcentaje: 25, cantidad: 1 },
];

/** CP-09: nombre de sección con marcado HTML. */
export const NOMBRE_HOSTIL = "<img src=x onerror=alert(1)>";
export const esquemaConNombreHostil = [
  { nombre: "Parciales", porcentaje: 40, cantidad: 2 },
  { nombre: NOMBRE_HOSTIL, porcentaje: 35, cantidad: 3 },
  { nombre: "Examen final", porcentaje: 25, cantidad: 1 },
];

// ── CU-11 · expedientes ──────────────────────────────────────────────────────
//
// El expediente previo se condensa en tres cursos sintéticos cuyos totales dan
// EXACTAMENTE las cifras que el caso verifica antes de cerrar. Cada caso
// comprueba esa precondición, así que si alguien toca estos datos, falla aquí
// y no en el resultado final, donde costaría más entender por qué.

const curso = (
  id: string,
  materiaId: string,
  creditos: number,
  nota: number | null,
  anio: number,
  tipo: CursoParaIndice["periodo"]["tipo"],
  letra?: CursoParaIndice["letra"],
): CursoParaIndice => ({ id, materiaId, creditos, notaFinal: nota, letra, periodo: { anio, tipo } });

/** 316 puntos / 115 créditos — el expediente antes de cerrar Programación II. */
export const expedientePrevio: CursoParaIndice[] = [
  curso("previo-a", "mat-previo-a", 100, 95, 2025, "PRIMER_SEMESTRE"), // A: 3 × 100 = 300
  curso("previo-b", "mat-previo-b", 8, 85, 2025, "SEGUNDO_SEMESTRE"), //  B: 2 ×   8 =  16
  curso("previo-d", "mat-previo-d", 7, 65, 2025, "SEGUNDO_SEMESTRE"), //  D: 0 ×   7 =   0
];

/** 320 puntos / 116 créditos — el resto del expediente de CP-05. */
export const restoExpedienteCP05: CursoParaIndice[] = [
  curso("resto-a", "mat-resto-a", 100, 95, 2025, "PRIMER_SEMESTRE"), // 300
  curso("resto-b", "mat-resto-b", 10, 85, 2025, "SEGUNDO_SEMESTRE"), //  20
  curso("resto-d", "mat-resto-d", 6, 65, 2025, "SEGUNDO_SEMESTRE"), //    0
];

/** CP-05: Cálculo I con D en Verano 2026 y repetida con A en el 1er semestre. */
export const calculoIVerano = curso("calc1-verano", "mat-calculo1", 4, 65, 2026, "VERANO");
export const calculoIRepetida = curso("calc1-primer", "mat-calculo1", 4, 95, 2026, "PRIMER_SEMESTRE");

/** Programación II cerrada con 87.25 (B), como la deja CP-04. */
export const programacionIICerrada = curso("prog2", "mat-prog2", 4, 87.25, 2026, "PRIMER_SEMESTRE");

// ── CU-11 · CP-06 · la misma materia vale distinto en el plan y en el catálogo ─

export const filaEstructurasDeDatos: FilaHistorial = {
  periodo: { anio: 2026, tipo: "PRIMER_SEMESTRE" },
  nombreMateria: "Estructuras de Datos",
  codigoNota: "B",
  notaExamenSemestral: null,
};

/** En el plan del estudiante vale 4 créditos. */
export const planDelEstudiante: MateriaRef[] = [
  {
    materiaId: "mat-ed-plan",
    codigo: "0684",
    nombre: "Estructuras de Datos",
    creditos: 4,
    fundamental: true,
    fuente: "plan",
  },
];

/** Homónimo real del catálogo: otra materia, otro código, 3 créditos. */
export const catalogoGeneral: MateriaRef[] = [
  {
    materiaId: "mat-ed-catalogo",
    codigo: "1433",
    nombre: "Estructuras de Datos",
    creditos: 3,
    fundamental: false,
    fuente: "catalogo",
  },
];

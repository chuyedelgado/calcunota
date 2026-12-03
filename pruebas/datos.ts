// Datos de prueba DETERMINISTAS. Sin base de datos, sin red, sin fechas: el
// mismo resultado en cualquier computadora y en cualquier orden (RNF-01, RNF-03).

import type { SeccionEvaluacion, TipoPeriodo } from "../lib/calculos";
import type { CursoParaIndice } from "../lib/indice";
import type { CursoDelExpediente } from "./expedienteReal";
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

// ── CU-01 · Calculadora pública: Cálculo II ──────────────────────────────────
// El mismo escenario de la Asignación 2: Parciales 40 % (3 evaluaciones: 68, 71
// y una pendiente) · Talleres 30 % (3: 85 y dos pendientes) · Examen final 30 %.
// Cada parcial pesa 13.33 %, cada taller 10 % y el final 30 %.

export const calculoII: SeccionEvaluacion[] = [
  seccion("Parciales", 40, [68, 71, null]),
  seccion("Talleres", 30, [85, null, null]),
  seccion("Examen final", 30, [null]),
];

/** El mismo esquema tal como llega al validador del servidor. */
export const esquemaCalculoII = [
  { nombre: "Parciales", porcentaje: 40, cantidad: 3 },
  { nombre: "Talleres", porcentaje: 30, cantidad: 3 },
  { nombre: "Examen final", porcentaje: 30, cantidad: 1 },
];

/** CP-02: aprobar con 61 cuando la meta exacta no es un número entero. */
export const aprobacionJusta: SeccionEvaluacion[] = [
  seccion("Parciales", 50, [65, 70, null]),
  seccion("Examen final", 50, [null]),
];

/**
 * CP-03: el borrador que /calcular deja en localStorage para Cálculo II, con
 * los ids de sección que usa el asistente. Las notas viajan con su máximo y su
 * nombre propio (null = pendiente, no cero).
 */
const nota = (puntaje: number | null) => ({ puntaje, puntajeMax: 100, descripcion: null });
export const borradorCalculoII = [
  { id: "s-parciales", nombre: "Parciales", porcentaje: 40, cantidad: 3, notas: [nota(68), nota(71), nota(null)] },
  { id: "s-talleres", nombre: "Talleres", porcentaje: 30, cantidad: 3, notas: [nota(85), nota(null), nota(null)] },
  { id: "s-final", nombre: "Examen final", porcentaje: 30, cantidad: 1, notas: [nota(null)] },
];

/** Las filas del editor de /semestre/agregar, que solo maneja la estructura. */
export const filasEditorCalculoII = borradorCalculoII.map(({ id, nombre, porcentaje, cantidad }) => ({
  id,
  nombre,
  porcentaje,
  cantidad,
}));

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

// ── CU-08 · CP-12 · Estructuras de Datos, el límite A/B ──────────────────────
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

/** 316 puntos / 115 créditos — el expediente antes de cerrar Programación II (CP-13). */
export const expedientePrevio: CursoParaIndice[] = [
  curso("previo-a", "mat-previo-a", 100, 95, 2025, "PRIMER_SEMESTRE"), // A: 3 × 100 = 300
  curso("previo-b", "mat-previo-b", 8, 85, 2025, "SEGUNDO_SEMESTRE"), //  B: 2 ×   8 =  16
  curso("previo-d", "mat-previo-d", 7, 65, 2025, "SEGUNDO_SEMESTRE"), //  D: 0 ×   7 =   0
];

/** 320 puntos / 116 créditos — el resto del expediente de CP-14. */
export const restoExpedienteCP05: CursoParaIndice[] = [
  curso("resto-a", "mat-resto-a", 100, 95, 2025, "PRIMER_SEMESTRE"), // 300
  curso("resto-b", "mat-resto-b", 10, 85, 2025, "SEGUNDO_SEMESTRE"), //  20
  curso("resto-d", "mat-resto-d", 6, 65, 2025, "SEGUNDO_SEMESTRE"), //    0
];

/** CP-14: Cálculo I con D en Verano 2026 y repetida con A en el 1er semestre. */
export const calculoIVerano = curso("calc1-verano", "mat-calculo1", 4, 65, 2026, "VERANO");
export const calculoIRepetida = curso("calc1-primer", "mat-calculo1", 4, 95, 2026, "PRIMER_SEMESTRE");

/** Programación II cerrada con 87.25 (B), como la deja CP-13. */
export const programacionIICerrada = curso("prog2", "mat-prog2", 4, 87.25, 2026, "PRIMER_SEMESTRE");

// ── CU-11 · CP-15 · la misma materia vale distinto en el plan y en el catálogo ─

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

// ── CU-04 · CP-05 · reimportar tras corregir el plan ─────────────────────────
//
// El caso real del primer usuario de prueba (commit e210aef): su índice oficial
// era 2.68 = 319/119, pero importó primero con el plan equivocado. Al corregir
// el plan y reimportar, 5 cursos emparejados contra el plan equivocado —con otro
// materiaId— sobrevivieron y sumaban EXACTAMENTE 17 créditos y 40 puntos.
// El expediente se condensa en cursos sintéticos con esos mismos totales.

const cursoExp = (
  id: string,
  materiaId: string,
  creditos: number,
  letra: CursoParaIndice["letra"],
  anio: number,
  tipo: TipoPeriodo,
  extra: Partial<CursoDelExpediente> = {},
): CursoDelExpediente => ({
  id,
  materiaId,
  creditos,
  notaFinal: null,
  letra,
  periodo: { anio, tipo },
  estado: letra === "F" ? "REPROBADO" : "APROBADO",
  secciones: 0,
  notasCapturadas: 0,
  ...extra,
});

/** Lo que trae el PDF emparejado contra el plan CORRECTO: 319 / 119. */
export const reimportacionPlanCorrecto: CursoDelExpediente[] = [
  cursoExp("ok-a", "mat-a", 100, "A", 2024, "PRIMER_SEMESTRE"), // 300
  cursoExp("ok-b", "mat-b", 8, "B", 2024, "SEGUNDO_SEMESTRE"), //    16
  cursoExp("ok-c", "mat-c", 3, "C", 2025, "PRIMER_SEMESTRE"), //      3
  cursoExp("ok-d", "mat-d", 8, "D", 2025, "SEGUNDO_SEMESTRE"), //     0
];

/**
 * El expediente que dejó la PRIMERA importación, contra el plan equivocado: las
 * materias comunes a los dos planes con su mismo materiaId, y 5 cursos que se
 * resolvieron a materias del otro plan (17 créditos, 40 puntos).
 */
export const expedientePlanEquivocado: CursoDelExpediente[] = [
  ...reimportacionPlanCorrecto.map((c) => ({ ...c, id: `prev-${c.id}` })),
  cursoExp("fantasma-1", "otro-plan-1", 4, "A", 2024, "PRIMER_SEMESTRE"), // 12
  cursoExp("fantasma-2", "otro-plan-2", 4, "A", 2024, "SEGUNDO_SEMESTRE"), // 12
  cursoExp("fantasma-3", "otro-plan-3", 4, "A", 2025, "PRIMER_SEMESTRE"), // 12
  cursoExp("fantasma-4", "otro-plan-4", 2, "B", 2025, "PRIMER_SEMESTRE"), //   4
  cursoExp("fantasma-5", "otro-plan-5", 3, "F", 2025, "SEGUNDO_SEMESTRE"), //  0
];

// ── CU-04 · CP-06 · el semestre en curso, armado a mano ──────────────────────
//
// Seis asignaturas del II semestre de 2026, creadas en la app con su esquema de
// evaluación y 16 calificaciones ya capturadas. Ningún PDF las devuelve: las
// notas parciales del semestre en curso no salen en el historial oficial.

const capturadas = [3, 3, 3, 3, 2, 2]; // 16 en total
export const semestreEnCursoManual: CursoDelExpediente[] = capturadas.map((n, i) =>
  cursoExp(`actual-${i + 1}`, `mat-actual-${i + 1}`, 4, null, 2026, "SEGUNDO_SEMESTRE", {
    estado: "EN_CURSO",
    secciones: 3,
    notasCapturadas: n,
  }),
);

// ── CU-13 · CP-18 · fundamentales con D ──────────────────────────────────────
//
// Dos fundamentales reales del plan M-2024. Principios de Programación (5001)
// sacó D en 2024 II y se repitió con C en 2025 I: ya no bloquea. Ingeniería de
// Requisitos (0680) sacó D en 2025 II y no se ha repetido: sigue bloqueando.

type CursoFundamental = {
  id: string;
  materiaId: string;
  notaFinal: number | null;
  letraFinal: string | null;
  estado: string;
  fundamental: boolean;
  periodo: { anio: number; tipo: TipoPeriodo };
};

const fundamental = (
  id: string,
  materiaId: string,
  letraFinal: string,
  anio: number,
  tipo: TipoPeriodo,
): CursoFundamental => ({ id, materiaId, notaFinal: null, letraFinal, estado: "APROBADO", fundamental: true, periodo: { anio, tipo } });

export const expedienteFundamentales: CursoFundamental[] = [
  fundamental("pp-2024-II", "5001", "D", 2024, "SEGUNDO_SEMESTRE"),
  fundamental("pp-2025-I", "5001", "C", 2025, "PRIMER_SEMESTRE"),
  fundamental("ir-2025-II", "0680", "D", 2025, "SEGUNDO_SEMESTRE"),
  // Una fundamental normal, aprobada con A: nunca bloqueó.
  fundamental("hci-2025-II", "1194", "A", 2025, "SEGUNDO_SEMESTRE"),
];

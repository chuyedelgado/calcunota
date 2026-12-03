// CU-01 · Calcular proyección de una asignatura sin registro
//
// CP-01 exitoso · CP-02 (D-04) y CP-03 (D-11) no satisfactorios.
//
// Es la calculadora pública (/calcular): cualquiera la usa sin cuenta, y es la
// puerta de entrada al producto. Los tres casos recorren el flujo del caso de
// uso: esquema → notas → objetivo → metas, y por último la recuperación del
// cálculo cuando el visitante se registra (RF-08).

import { describe, it, expect } from "vitest";
import {
  validarEstructuraEsquema,
  calcularEstadoMateria,
  distribuirObjetivo,
  notasDelBorrador,
  adjuntarNotas,
  contarNotasEscritas,
  notasParaCrear,
} from "../sistema";
import {
  calculoII,
  esquemaCalculoII,
  aprobacionJusta,
  borradorCalculoII,
  filasEditorCalculoII,
} from "../datos";
import type { SeccionEvaluacion } from "../../lib/calculos";
import type { PlanObjetivo } from "../../lib/calculos";

/** Nota final si el estudiante saca EXACTAMENTE las metas propuestas. */
const notaAlCumplir = (asegurado: number, plan: PlanObjetivo) =>
  asegurado + plan.metas.reduce((a, m) => a + (m.metaEnPuntaje / m.puntajeMax) * m.peso, 0);

describe("CU-01 · Calcular proyección de una asignatura sin registro", () => {
  it("CP-01 · Proyecta las metas para la B en Cálculo II, sin cuenta", () => {
    // Paso 2: el esquema pasa el mismo validador que aplica el servidor
    // (commit 7d8304d: la calculadora pública también lo aplica).
    expect(validarEstructuraEsquema(esquemaCalculoII), "Esquema válido (null = sin error)").toBeNull();

    // Paso 4: resultados. 68 y 71 en dos parciales de 13.33 % y 85 en un taller
    // de 10 %: (68 + 71)/3 × 40 % + 85/3 × 30 % = 18.533 + 8.5 = 27.033.
    const estado = calcularEstadoMateria(calculoII);
    expect(estado.notaActual, "Nota actual (puntos asegurados sobre 100)").toBeCloseTo(27.03, 2);
    expect(estado.porcentajeRestante, "Porcentaje en juego").toBeCloseTo(63.33, 2);
    expect(estado.notaMaxima, "Nota máxima alcanzable").toBeCloseTo(90.37, 2);
    expect(estado.promedioParcial, "Promedio de lo evaluado").toBeCloseTo(73.73, 2);

    // Paso 10: objetivo B (81). Las metas se reparten según el desempeño de
    // cada sección (quien va mejor en talleres recibe metas más altas ahí), son
    // enteras y cumplirlas alcanza el objetivo.
    const plan = distribuirObjetivo(calculoII, 81);
    expect(plan.alcanzable, "La B es alcanzable").toBe(true);
    expect(
      plan.metas.map((m) => `${m.etiqueta}: ${m.metaEnPuntaje}`),
      "Metas propuestas para cada evaluación pendiente",
    ).toEqual(["Parcial #3: 78", "Taller #2: 95", "Taller #3: 95", "Examen final: 82"]);
    expect(notaAlCumplir(estado.notaActual, plan), "Nota final al cumplir las metas").toBeCloseTo(81.03, 2);
  });

  it("CP-02 · Propone metas enteras que alcanzan el 61 para aprobar", () => {
    // Parciales 50 % (65, 70 y uno pendiente) · Examen final 50 %. Llevar
    // 22.50 asegurados y necesitar 61: la meta exacta no es un número entero.
    const estado = calcularEstadoMateria(aprobacionJusta);
    expect(estado.notaActual, "Precondición: puntos asegurados").toBeCloseTo(22.5, 2);

    const plan = distribuirObjetivo(aprobacionJusta, 61);
    expect(
      plan.metas.map((m) => m.metaEnPuntaje),
      "Metas propuestas: Parcial #3 y Examen final, en números enteros",
    ).toEqual([58, 58]);
    expect(
      notaAlCumplir(estado.notaActual, plan),
      "Cumplir las metas alcanza el 61",
    ).toBeGreaterThanOrEqual(61);
  });

  it("CP-03 · Al registrarse, la materia calculada se recupera con sus notas", () => {
    // RF-08: el cálculo se conserva en el navegador y se ofrece recuperarlo al
    // crear la cuenta. El editor de /semestre/agregar solo maneja la
    // ESTRUCTURA; las notas viajan aparte y se vuelven a unir al guardar.
    const notas = notasDelBorrador(borradorCalculoII);
    expect(contarNotasEscritas(notas), "Notas recuperadas del borrador").toBe(3);

    // Lo que crearCurso guarda para cada sección: sus notas, pendientes al final.
    const filas = adjuntarNotas(filasEditorCalculoII, notas);
    const curso: SeccionEvaluacion[] = filas.map((f) => ({
      nombre: f.nombre,
      porcentaje: f.porcentaje,
      cantidad: f.cantidad,
      notas: notasParaCrear(f.cantidad, f.notas).map((n) => ({ puntaje: n.puntaje, puntajeMax: n.puntajeMax })),
    }));

    // Lo que el estudiante calculó sin cuenta es lo que ve al registrarse.
    expect(
      calcularEstadoMateria(curso).notaActual,
      "Nota actual de la materia recuperada (la misma de /calcular)",
    ).toBeCloseTo(calcularEstadoMateria(calculoII).notaActual, 10);
  });
});

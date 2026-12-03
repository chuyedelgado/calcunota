// CU-13 · Consultar índice académico y avance de carrera
//
// CP-16 exitoso · CP-17 (D-05) y CP-18 (D-14) no satisfactorios.
//
// Índice y avance son DOS cuentas distintas (CLAUDE.md): el índice cuenta los
// cursos con nota, estén o no en el plan, con los créditos del curso; el avance
// cuenta los requisitos del plan satisfechos, con los créditos del plan. En el
// expediente real dan 120 y 119, y los dos son correctos.

import { describe, it, expect } from "vitest";
import {
  parsearHistorial,
  emparejarHistorial,
  calcularIndiceDesdeCursos,
  calcularAvance,
  fundamentalesConDVigente,
} from "../sistema";
import {
  textoHistorialReal,
  planDelEstudianteM2024,
  catalogoUniversidad,
  cursoDesdeEmparejamiento,
  planParaAvance,
  creditosDelPlan,
} from "../expedienteReal";
import { expedienteFundamentales } from "../datos";

/** El expediente real, ya importado (es el resultado de CP-04). */
function expedienteReal() {
  const r = parsearHistorial(textoHistorialReal());
  return emparejarHistorial(r.filas, planDelEstudianteM2024(), catalogoUniversidad()).map(cursoDesdeEmparejamiento);
}

describe("CU-13 · Consultar índice académico y avance de carrera", () => {
  it("CP-16 · Muestra índice 3.00 y avance 119 de 203 con el expediente real", () => {
    const cursos = expedienteReal();

    const indice = calcularIndiceDesdeCursos(cursos);
    expect(indice.puntos, "Índice: puntos (oficial: 360)").toBe(360);
    expect(indice.creditos, "Índice: créditos (oficial: 120)").toBe(120);
    expect(indice.indice.toFixed(2), "Índice acumulado mostrado").toBe("3.00");

    expect(creditosDelPlan(), "Precondición: créditos totales del plan M-2024").toBe(203);
    const avance = calcularAvance(planParaAvance(), cursos);
    expect(avance.creditos, "Avance: créditos del plan satisfechos").toBe(119);

    // La diferencia de 1 crédito es legítima: Dibujo Lineal (4 cr, fuera del
    // plan, con nota) entra al índice; la fila del plan que convalida, Dibujo
    // Asistido por Computadoras (3 cr), entra al avance.
    expect(indice.creditos - avance.creditos, "Índice y avance difieren por la convalidación").toBe(1);
  });

  it("CP-17 · El avance cuenta una sola vez cada requisito convalidado", () => {
    const cursos = expedienteReal();
    // El expediente tiene 3 convalidaciones: 3 filas W del plan (9 cr) y las 3
    // materias originales fuera del plan (Dibujo Lineal 4 + Idioma II 3 +
    // Redacción 3 = 10 cr). Cada par es UNA obligación cumplida.
    const w = cursos.filter((c) => c.letra === null && c.estado === "APROBADO" && c.creditos > 0);
    expect(w.length, "Precondición: filas convalidadas (W) del plan").toBe(3);

    const avance = calcularAvance(planParaAvance(), cursos);
    expect(avance.creditos, "Avance de carrera, en créditos del plan (oficial: 119)").toBe(119);
    expect(avance.materias, "Requisitos del plan satisfechos").toBe(30);
  });

  it("CP-18 · Una fundamental con D ya repetida y aprobada con C deja de bloquear", () => {
    // Principios de Programación: D en 2024 II, repetida con C en 2025 I.
    // Ingeniería de Requisitos: D en 2025 II, sin repetir.
    const bloqueos = fundamentalesConDVigente(expedienteFundamentales);
    expect(
      bloqueos.map((c) => c.materiaId),
      "Fundamentales que hoy impiden graduarse (solo Ingeniería de Requisitos, 0680)",
    ).toEqual(["0680"]);
  });
});

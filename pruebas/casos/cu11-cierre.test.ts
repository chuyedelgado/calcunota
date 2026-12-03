// CU-11 · Cerrar una asignatura
//
// CP-13 exitoso · CP-14 (D-02) y CP-15 (D-06) no satisfactorios.
//
// Los índices se comparan por su VALOR EXACTO —puntos y créditos—, no por los
// dos decimales que muestra la pantalla: en CP-15 dos índices distintos se ven
// igual ("2.70" los dos) y el redondeo taparía el defecto.

import { describe, it, expect } from "vitest";
import {
  calcularEstadoMateria,
  calcularIndiceDesdeCursos,
  emparejarHistorial,
  notaALetra,
  notaAPuntos,
  formatearNota,
} from "../sistema";
import {
  programacionII,
  expedientePrevio,
  programacionIICerrada,
  restoExpedienteCP05,
  calculoIVerano,
  calculoIRepetida,
  filaEstructurasDeDatos,
  planDelEstudiante,
  catalogoGeneral,
} from "../datos";

describe("CU-11 · Cerrar una asignatura", () => {
  it("CP-13 · Cierra Programación II con 87.25 (B) y recalcula el índice", () => {
    // El expediente de partida se verifica ANTES de cerrar: si alguien toca
    // los datos, falla aquí y no en el resultado final.
    const antes = calcularIndiceDesdeCursos(expedientePrevio);
    expect(antes.puntos, "Precondición: puntos del expediente previo").toBe(316);
    expect(antes.creditos, "Precondición: créditos del expediente previo").toBe(115);

    const estado = calcularEstadoMateria(
      programacionII({ parciales: [88, 92], laboratorios: [43, 47, 45], final: [79] }),
    );
    expect(estado.notaActual, "Calificación propuesta por el sistema").toBeCloseTo(87.25, 2);
    expect(formatearNota(estado.notaActual), "Calificación mostrada").toBe("87");
    expect(notaALetra(estado.notaActual), "Letra").toBe("B");
    expect(notaAPuntos(estado.notaActual), "Puntos por crédito").toBe(2);

    const despues = calcularIndiceDesdeCursos([...expedientePrevio, programacionIICerrada]);
    expect(despues.puntos, "Puntos tras cerrar (316 + 2 × 4)").toBe(324);
    expect(despues.creditos, "Créditos tras cerrar (115 + 4)").toBe(119);
    expect(despues.indice, "Índice recalculado 324/119").toBeCloseTo(324 / 119, 10);
    expect(despues.indice.toFixed(2), "Índice como lo muestra la pantalla").toBe("2.72");
  });

  it("CP-14 · Al repetir con A una D de verano, la D sale del índice", () => {
    const base = calcularIndiceDesdeCursos(restoExpedienteCP05);
    expect(base.puntos, "Precondición: puntos del resto del expediente").toBe(320);
    expect(base.creditos, "Precondición: créditos del resto del expediente").toBe(116);

    const r = calcularIndiceDesdeCursos([
      ...restoExpedienteCP05,
      calculoIVerano, // Verano 2026, D
      calculoIRepetida, // 1er semestre 2026, 95 → A
    ]);

    // El verano precede al primer semestre del MISMO año: por eso el intento
    // con D es el anterior y desaparece del numerador y del denominador.
    expect(r.excluidos, "La D anterior queda excluida del cálculo").toContain("calc1-verano");
    expect(r.puntos, "Puntos (320 + 3 × 4)").toBe(332);
    expect(r.creditos, "Créditos (116 + 4), sin los 4 de la D").toBe(120);
    expect(r.indice, "Índice 332/120").toBeCloseTo(332 / 120, 10);
    expect(r.indice.toFixed(2), "Índice como lo muestra la pantalla").toBe("2.77");
  });

  it("CP-15 · El curso lleva los créditos del plan del estudiante (4), no los del catálogo (3)", () => {
    const [emparejado] = emparejarHistorial(
      [filaEstructurasDeDatos],
      planDelEstudiante,
      catalogoGeneral,
    );

    expect(emparejado.creditos, "Créditos asignados al curso").toBe(4);
    expect(emparejado.materiaId, "Materia resuelta").toBe("mat-ed-plan");
    expect(emparejado.fueraDelPlan, "La materia está en el plan del estudiante").toBe(false);

    // El curso entra al expediente con los créditos que acaba de recibir.
    const expediente = [...expedientePrevio, programacionIICerrada];
    const r = calcularIndiceDesdeCursos([
      ...expediente,
      {
        id: "estructuras",
        materiaId: emparejado.materiaId!,
        creditos: emparejado.creditos!,
        notaFinal: 85,
        periodo: filaEstructurasDeDatos.periodo,
      },
    ]);

    expect(r.puntos, "Puntos (324 + 2 × 4)").toBe(332);
    expect(r.creditos, "Créditos (119 + 4)").toBe(123);
    expect(r.indice, "Índice 332/123").toBeCloseTo(332 / 123, 10);
  });
});

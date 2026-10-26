import { describe, it, expect } from "vitest";
import {
  creditosPlanRestantes,
  proyectarObjetivoCarrera,
  proyectarObjetivoConAvance,
  referenciaLetra,
} from "./proyeccionCarrera";

describe("proyectarObjetivoCarrera", () => {
  it("objetivo alcanzable: puntos por crédito que faltan", () => {
    // 60 créditos con índice 2.0 (120 pts), plan de 180, objetivo 2.5:
    // 450 pts necesarios − 120 = 330 en 120 créditos = 2.75 por crédito.
    const r = proyectarObjetivoCarrera(120, 60, 180, 2.5);
    expect(r.indiceActual).toBe(2);
    expect(r.creditosRestantes).toBe(120);
    expect(r.puntosPromedioPorCredito).toBeCloseTo(2.75);
    expect(r.alcanzable).toBe(true);
    expect(r.yaLogrado).toBe(false);
    expect(r.indiceMaximoAlcanzable).toBeCloseTo((120 + 360) / 180);
  });

  it("exactamente 3 por crédito sigue siendo alcanzable", () => {
    // 60 cr con 1.0 (60 pts), plan 120, objetivo 2.0: 240 − 60 = 180 / 60 = 3
    const r = proyectarObjetivoCarrera(60, 60, 120, 2);
    expect(r.puntosPromedioPorCredito).toBeCloseTo(3);
    expect(r.alcanzable).toBe(true);
  });

  it("objetivo imposible: hace falta más de 3 por crédito", () => {
    const r = proyectarObjetivoCarrera(60, 100, 120, 2.5);
    expect(r.puntosPromedioPorCredito!).toBeGreaterThan(3);
    expect(r.alcanzable).toBe(false);
    expect(r.yaLogrado).toBe(false);
    expect(r.indiceMaximoAlcanzable).toBeCloseTo((60 + 60) / 120);
  });

  it("objetivo ya logrado: aun con 0 en lo que falta queda por encima", () => {
    // 150 cr con 3.0 (450 pts), plan 180, objetivo 2.5: 450 ≥ 450
    const r = proyectarObjetivoCarrera(450, 150, 180, 2.5);
    expect(r.yaLogrado).toBe(true);
    expect(r.alcanzable).toBe(true);
    expect(r.puntosPromedioPorCredito).toBeLessThanOrEqual(0);
  });

  it("sin créditos aprobados: índice actual 0, todo el plan por delante", () => {
    const r = proyectarObjetivoCarrera(0, 0, 180, 2);
    expect(r.indiceActual).toBe(0);
    expect(r.creditosRestantes).toBe(180);
    expect(r.puntosPromedioPorCredito).toBe(2);
    expect(r.indiceMaximoAlcanzable).toBe(3);
  });

  it("plan completo: logrado solo si el índice actual alcanza", () => {
    const si = proyectarObjetivoCarrera(400, 180, 180, 2.2);
    expect(si).toMatchObject({
      creditosRestantes: 0,
      puntosPromedioPorCredito: null,
      yaLogrado: true,
      alcanzable: true,
    });
    const no = proyectarObjetivoCarrera(300, 180, 180, 2.2);
    expect(no).toMatchObject({ yaLogrado: false, alcanzable: false });
    expect(no.indiceMaximoAlcanzable).toBeCloseTo(300 / 180);
  });

  it("créditos por encima del plan (F repetidas) no dan restantes negativos", () => {
    const r = proyectarObjetivoCarrera(380, 190, 180, 2);
    expect(r.creditosRestantes).toBe(0);
    expect(r.indiceActual).toBe(2);
    expect(r.yaLogrado).toBe(true);
  });

  it("totalPlan 0: no divide por cero y el máximo es el índice actual", () => {
    const r = proyectarObjetivoCarrera(30, 15, 0, 2.5);
    expect(r.creditosRestantes).toBe(0);
    expect(r.indiceMaximoAlcanzable).toBe(2);
    expect(Number.isFinite(r.indiceMaximoAlcanzable)).toBe(true);
    expect(r.yaLogrado).toBe(false);
  });

  it("totalPlan 0 y sin créditos: todo en 0, sin NaN", () => {
    const r = proyectarObjetivoCarrera(0, 0, 0, 2);
    expect(r.indiceActual).toBe(0);
    expect(r.indiceMaximoAlcanzable).toBe(0);
    expect(r.alcanzable).toBe(false);
  });
});

describe("referenciaLetra", () => {
  it.each([
    [0, "el equivalente a D"],
    [1, "el equivalente a C"],
    [2, "el equivalente a B"],
    [3, "el equivalente a A"],
    [1.5, "entre C y B"],
    [2.75, "entre B y A"],
    [0.2, "entre D y C"],
  ])("%d -> %s", (p, texto) => {
    expect(referenciaLetra(p)).toBe(texto);
  });

  it("recorta por arriba: más de 3 es A", () => {
    expect(referenciaLetra(3.4)).toBe("el equivalente a A");
  });

  it("recorta por abajo: negativo es D", () => {
    expect(referenciaLetra(-0.5)).toBe("el equivalente a D");
  });
});

describe("proyectarObjetivoConAvance (COR-6)", () => {
  it("una F no reduce los créditos que faltan del plan", () => {
    // Plan de 180. Aprobó 60 créditos del plan con B (120 pts) y reprobó 4 con F:
    // el índice cuenta 64 créditos, pero del plan solo se cumplieron 60.
    const r = proyectarObjetivoConAvance(120, 64, 60, 180, 2.5);
    expect(r.creditosRestantes).toBe(120);
    // Denominador final: 64 del índice + 120 que faltan = 184.
    expect(r.puntosPromedioPorCredito).toBeCloseTo((2.5 * 184 - 120) / 120);
    expect(r.indiceMaximoAlcanzable).toBeCloseTo((120 + 360) / 184);
  });

  it("antes (créditos del índice) la F 'acortaba' la carrera", () => {
    const viejo = proyectarObjetivoCarrera(120, 64, 180, 2.5);
    expect(viejo.creditosRestantes).toBe(116);
  });

  it("una materia fuera del plan tampoco cuenta como avance", () => {
    // 3 créditos de una electiva libre en el índice, 0 en el avance.
    const r = proyectarObjetivoConAvance(9, 3, 0, 120, 2);
    expect(r.creditosRestantes).toBe(120);
  });

  it("sin F ni materias fuera del plan coincide con la proyección clásica", () => {
    const nuevo = proyectarObjetivoConAvance(120, 60, 60, 180, 2.5);
    const viejo = proyectarObjetivoCarrera(120, 60, 180, 2.5);
    expect(nuevo).toEqual(viejo);
  });

  it("plan cumplido: no quedan créditos", () => {
    const r = proyectarObjetivoConAvance(300, 150, 150, 150, 2.5);
    expect(r.creditosRestantes).toBe(0);
    expect(r.puntosPromedioPorCredito).toBeNull();
  });

  it("creditosPlanRestantes nunca es negativo", () => {
    expect(creditosPlanRestantes(100, 110)).toBe(0);
    expect(creditosPlanRestantes(100, 40)).toBe(60);
  });
});

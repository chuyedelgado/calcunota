import { describe, it, expect } from "vitest";
import { planProbablementeEquivocado, UMBRAL_DESAJUSTE, type DesajustePlan } from "./expediente";

const d = (fueraDelPlan: number, conNota: number): DesajustePlan => ({
  fueraDelPlan,
  conNota,
  creditosFuera: fueraDelPlan * 3,
  proporcion: conNota === 0 ? 0 : fueraDelPlan / conNota,
});

describe("planProbablementeEquivocado", () => {
  it("no avisa por un desajuste pequeño: es lo NORMAL", () => {
    // El caso real de Mauro tras corregirse: convalidaciones y una nivelación
    // fuera del pénsum. 1 de 32 no es un plan equivocado, es un expediente sano.
    expect(planProbablementeEquivocado(d(1, 32))).toBe(false);
    expect(planProbablementeEquivocado(d(6, 37))).toBe(false);
  });

  it("avisa cuando la mayoría no encaja", () => {
    expect(planProbablementeEquivocado(d(20, 37))).toBe(true);
  });

  it("no avisa con pocos cursos aunque la proporción sea alta", () => {
    // Con 2 de 3 la proporción es 0.67, pero tres materias no son evidencia de
    // nada: quien acaba de empezar tendría un aviso permanente sin motivo.
    expect(planProbablementeEquivocado(d(2, 3))).toBe(false);
    expect(planProbablementeEquivocado(d(4, 4))).toBe(false);
  });

  it("justo en el umbral, avisa", () => {
    const n = UMBRAL_DESAJUSTE.MINIMO_CURSOS;
    expect(planProbablementeEquivocado(d(Math.ceil(n * UMBRAL_DESAJUSTE.PROPORCION), n))).toBe(true);
  });

  it("no divide por cero con el expediente vacío", () => {
    expect(planProbablementeEquivocado(d(0, 0))).toBe(false);
  });
});

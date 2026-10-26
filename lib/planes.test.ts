import { describe, it, expect } from "vitest";
import {
  etiquetaVersionPlan,
  ordenarPlanes,
  textoOpcionPlan,
  vigenciaDePlan,
  type PlanOpcion,
} from "./planes";

function plan(p: Partial<PlanOpcion> & { id: string; version: string }): PlanOpcion {
  return { totalCreditos: 180, materias: 50, vigente: false, ...p };
}

describe("etiquetaVersionPlan", () => {
  it("muestra COMPLETA la versión de matrícula: la M distingue dos planes del mismo año", () => {
    expect(etiquetaVersionPlan("2024")).toBe("Plan 2024");
    expect(etiquetaVersionPlan("M-2024")).toBe("Plan M-2024");
    expect(etiquetaVersionPlan("M-2024")).not.toBe(etiquetaVersionPlan("2024"));
  });

  it("en versiones legacy extrae el año y marca el segundo semestre", () => {
    expect(etiquetaVersionPlan("isc-2019")).toBe("Plan 2019");
    expect(etiquetaVersionPlan("2024-2")).toBe("Plan 2024-2");
    expect(etiquetaVersionPlan("2024-1")).toBe("Plan 2024");
  });

  it("no confunde '-2' seguido de más dígitos con el segundo semestre", () => {
    expect(etiquetaVersionPlan("2024-25")).toBe("Plan 2024");
  });

  it("sin año reconocible devuelve la versión tal cual", () => {
    expect(etiquetaVersionPlan("antiguo")).toBe("Plan antiguo");
  });
});

describe("vigenciaDePlan", () => {
  it.each([
    ["M-2024", "I Semestre 2024"],
    ["2025", "Verano 2025"],
    ["2024-1", "I Semestre 2024"],
    ["2024-2", "II Semestre 2024"],
  ])("%s -> %s", (version, vigencia) => {
    expect(vigenciaDePlan(version)).toBe(vigencia);
  });

  it("null cuando no se puede derivar", () => {
    expect(vigenciaDePlan("isc-2019")).toBeNull();
    expect(vigenciaDePlan("2024-3")).toBeNull();
  });
});

describe("ordenarPlanes", () => {
  it("el vigente primero, luego de más reciente a más antiguo (orden numérico)", () => {
    const planes = [
      plan({ id: "a", version: "2019" }),
      plan({ id: "b", version: "2024-2" }),
      plan({ id: "c", version: "2021", vigente: true }),
      plan({ id: "d", version: "2024" }),
    ];
    expect(ordenarPlanes(planes).map((p) => p.id)).toEqual(["c", "b", "d", "a"]);
  });

  it("no muta el arreglo de entrada", () => {
    const planes = [plan({ id: "a", version: "2019" }), plan({ id: "b", version: "2024" })];
    ordenarPlanes(planes);
    expect(planes.map((p) => p.id)).toEqual(["a", "b"]);
  });
});

describe("textoOpcionPlan", () => {
  it("versión, vigencia, créditos, materias y 'Vigente'", () => {
    const p = plan({ id: "a", version: "M-2024", vigente: true, totalCreditos: 175, materias: 53 });
    expect(textoOpcionPlan(p, [p])).toBe(
      "Plan M-2024 · vigente desde I Semestre 2024 · 175 créditos · 53 materias · Vigente"
    );
  });

  it("sin vigencia derivable omite el 'vigente desde'", () => {
    const p = plan({ id: "a", version: "isc-2019" });
    expect(textoOpcionPlan(p, [p])).toBe("Plan 2019 · 180 créditos · 50 materias");
  });

  it("solo si dos planes quedarían idénticos añade la versión cruda", () => {
    const a = plan({ id: "a", version: "isc-2019" });
    const b = plan({ id: "b", version: "isc-2019b" });
    expect(textoOpcionPlan(a, [a, b])).toBe("Plan 2019 · 180 créditos · 50 materias · isc-2019");
    expect(textoOpcionPlan(b, [a, b])).toMatch(/· isc-2019b$/);
  });

  it("si las cifras difieren no hace falta la versión cruda", () => {
    const a = plan({ id: "a", version: "isc-2019" });
    const b = plan({ id: "b", version: "isc-2019b", totalCreditos: 176 });
    expect(textoOpcionPlan(a, [a, b])).not.toContain("isc-2019");
  });
});

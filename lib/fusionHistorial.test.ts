import { describe, it, expect } from "vitest";
import { secuenciaDePeriodo } from "./calculos";
import { planificarFusion, type CursoExistente } from "./fusionHistorial";

const S2023 = secuenciaDePeriodo(2023, "PRIMER_SEMESTRE");
const S2024 = secuenciaDePeriodo(2024, "PRIMER_SEMESTRE");

const item = (materiaId: string, periodoId: string, secuencia: number) => ({
  materiaId,
  periodoId,
  secuencia,
  codigoNota: "B" as const,
});

describe("planificarFusion", () => {
  it("no pisa un curso con secciones: se cuenta como conservado", () => {
    // Cálculo I cerrada en la app con 87.5: el PDF trae la B de ese mismo periodo.
    const existentes: CursoExistente[] = [
      { materiaId: "calc", periodoId: "p2024", secuencia: S2024, tieneSecciones: true },
    ];
    const plan = planificarFusion([item("calc", "p2024", S2024), item("fis", "p2024", S2024)], existentes);
    expect(plan.conservados.map((c) => c.materiaId)).toEqual(["calc"]);
    expect(plan.escribir.map((c) => c.materiaId)).toEqual(["fis"]);
  });

  it("sí reescribe un curso importado (sin secciones) del mismo periodo", () => {
    const existentes: CursoExistente[] = [
      { materiaId: "calc", periodoId: "p2024", secuencia: S2024, tieneSecciones: false },
    ];
    const plan = planificarFusion([item("calc", "p2024", S2024)], existentes);
    expect(plan.conservados).toEqual([]);
    expect(plan.escribir).toHaveLength(1);
  });

  it("un curso con secciones de OTRO periodo no protege la materia: es otro intento", () => {
    const existentes: CursoExistente[] = [
      { materiaId: "calc", periodoId: "p2024", secuencia: S2024, tieneSecciones: true },
    ];
    const plan = planificarFusion([item("calc", "p2023", S2023)], existentes);
    expect(plan.conservados).toEqual([]);
    expect(plan.escribir).toEqual([{ ...item("calc", "p2023", S2023), esRepeticion: false }]);
  });

  it("marca repetición frente al expediente y frente al propio lote", () => {
    const existentes: CursoExistente[] = [
      { materiaId: "fis", periodoId: "p2023", secuencia: S2023, tieneSecciones: false },
    ];
    const plan = planificarFusion(
      [item("calc", "p2023", S2023), item("calc", "p2024", S2024), item("fis", "p2024", S2024)],
      existentes,
    );
    const rep = Object.fromEntries(plan.escribir.map((c) => [`${c.materiaId}|${c.periodoId}`, c.esRepeticion]));
    expect(rep).toEqual({ "calc|p2023": false, "calc|p2024": true, "fis|p2024": true });
  });

  it("conserva los campos extra del ítem", () => {
    const plan = planificarFusion([item("calc", "p2024", S2024)], []);
    expect(plan.escribir[0].codigoNota).toBe("B");
  });
});

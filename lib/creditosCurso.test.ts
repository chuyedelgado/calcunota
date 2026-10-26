import { describe, it, expect } from "vitest";
import { CREDITOS_MAXIMOS, creditosValidos, resolverCreditosCurso } from "./creditosCurso";

describe("creditosValidos", () => {
  it("acepta enteros de 0 a 12", () => {
    expect(creditosValidos(0)).toBe(true);
    expect(creditosValidos(4)).toBe(true);
    expect(creditosValidos(CREDITOS_MAXIMOS)).toBe(true);
  });

  it("rechaza fuera de rango, decimales y lo que no es número", () => {
    for (const x of [-1, 13, 99, 3.5, NaN, Infinity, "3", null, undefined, true, {}]) {
      expect(creditosValidos(x)).toBe(false);
    }
  });
});

describe("resolverCreditosCurso", () => {
  const delPlan = { creditos: 4, fundamental: true };

  it("dentro del plan manda MateriaPlan aunque el cliente mande otra cosa", () => {
    // Payload alterado: créditos inflados, fuera de rango y de otro tipo.
    for (const cliente of [12, 0, 99, -3, "doce", null]) {
      expect(resolverCreditosCurso(cliente, delPlan)).toEqual({
        ok: true,
        creditos: 4,
        fundamental: true,
        fuente: "plan",
      });
    }
  });

  it("dentro del plan respeta una materia de 0 créditos", () => {
    expect(resolverCreditosCurso(3, { creditos: 0, fundamental: false })).toMatchObject({
      ok: true,
      creditos: 0,
      fundamental: false,
    });
  });

  it("fuera del plan acepta los créditos del cliente y fundamental es siempre false", () => {
    expect(resolverCreditosCurso(3, undefined)).toEqual({
      ok: true,
      creditos: 3,
      fundamental: false,
      fuente: "cliente",
    });
    expect(resolverCreditosCurso(0, undefined)).toMatchObject({ ok: true, creditos: 0, fundamental: false });
  });

  it("fuera del plan rechaza créditos que no sean un entero 0-12", () => {
    for (const cliente of [13, -1, 2.5, "3", null, undefined]) {
      expect(resolverCreditosCurso(cliente, undefined)).toEqual({ ok: false, error: "Créditos inválidos." });
    }
  });
});

import { describe, expect, it } from "vitest";
import { codigoPrisma, esDuplicado, esReferenciaRota, mensajeMateriasNoCreadas } from "./errorPrisma";

describe("codigoPrisma", () => {
  it("lee el código de un error de Prisma", () => {
    expect(codigoPrisma({ code: "P2002", meta: {} })).toBe("P2002");
    expect(esDuplicado({ code: "P2002" })).toBe(true);
    expect(esReferenciaRota({ code: "P2003" })).toBe(true);
  });

  it("devuelve null con cualquier otra cosa", () => {
    expect(codigoPrisma(new Error("conexión"))).toBeNull();
    expect(codigoPrisma({ code: "ECONNREFUSED" })).toBeNull();
    expect(codigoPrisma({ code: 2002 })).toBeNull();
    expect(codigoPrisma(null)).toBeNull();
    expect(codigoPrisma("P2002")).toBeNull();
    expect(esDuplicado(new Error("P2002"))).toBe(false);
  });
});

describe("mensajeMateriasNoCreadas", () => {
  it("nombra la materia que falló", () => {
    expect(mensajeMateriasNoCreadas(["Cálculo I"], 0)).toBe(
      "No pudimos guardar Cálculo I. Vuelve a intentarlo: lo que ya está guardado no se duplica.",
    );
  });

  it("cuenta y lista varias, y dice cuántas sí se guardaron", () => {
    const m = mensajeMateriasNoCreadas(["Física I", "Química"], 3);
    expect(m).toContain("2 materias: Física I, Química");
    expect(m).toContain("Las otras 3 se guardaron bien.");
  });

  it("singular para una sola guardada", () => {
    expect(mensajeMateriasNoCreadas(["Física I"], 1)).toContain("La otra se guardó bien.");
  });
});

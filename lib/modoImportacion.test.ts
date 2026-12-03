import { describe, it, expect } from "vitest";
import { modoInicialImportacion } from "./modoImportacion";

describe("modoInicialImportacion", () => {
  it("sin cursos cargados arranca en reemplazar: no hay nada que perder", () => {
    expect(modoInicialImportacion(0)).toBe("reemplazar");
  });

  it("con cursos cargados no preselecciona nada: el estudiante elige", () => {
    expect(modoInicialImportacion(1)).toBeNull();
    expect(modoInicialImportacion(40)).toBeNull();
  });
});

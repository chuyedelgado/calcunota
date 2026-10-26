import { describe, it, expect } from "vitest";
import {
  nombreTipoPeriodo,
  parseAnioPeriodo,
  parseTipoPeriodo,
  periodosEnRango,
} from "./periodo";

describe("parseTipoPeriodo", () => {
  it.each(["VERANO", "PRIMER_SEMESTRE", "SEGUNDO_SEMESTRE"])("acepta %s", (tipo) => {
    expect(parseTipoPeriodo(tipo)).toBe(tipo);
  });

  it.each([undefined, null, "", "verano", "TERCER_SEMESTRE", 3, ["VERANO", "X"]])(
    "cae en PRIMER_SEMESTRE con %j",
    (valor) => {
      expect(parseTipoPeriodo(valor)).toBe("PRIMER_SEMESTRE");
    }
  );

  // SEG-6: el chequeo usa `s in ORDEN_PERIODO`, que también ve las claves
  // heredadas de Object.prototype. `?tipo=constructor` pasa como si fuera un
  // tipo válido y llega a Prisma, que responde con un 500. Cuando SEG-6 cambie
  // el chequeo a Object.hasOwn, este it.fails empezará a fallar: pasarlo a it().
  it.fails.each(["constructor", "toString", "__proto__", "hasOwnProperty"])(
    "rechaza la clave heredada %s",
    (valor) => {
      expect(parseTipoPeriodo(valor)).toBe("PRIMER_SEMESTRE");
    }
  );

  it("comportamiento actual documentado: 'constructor' se cuela", () => {
    expect(parseTipoPeriodo("constructor")).toBe("constructor");
  });
});

describe("parseAnioPeriodo", () => {
  it("acepta un año entero dentro del rango", () => {
    expect(parseAnioPeriodo("2024", 2026)).toBe(2024);
    expect(parseAnioPeriodo(1980, 2026)).toBe(1980);
    expect(parseAnioPeriodo("2027", 2026)).toBe(2027); // el año siguiente sí
  });

  it.each(["2028", "1979", "2024.5", "abc", "", null, undefined, "Infinity"])(
    "cae en el año actual con %j",
    (valor) => {
      expect(parseAnioPeriodo(valor, 2026)).toBe(2026);
    }
  );
});

describe("nombreTipoPeriodo", () => {
  it("quita el año de la etiqueta", () => {
    expect(nombreTipoPeriodo("VERANO")).toBe("Verano");
    expect(nombreTipoPeriodo("PRIMER_SEMESTRE")).toBe("1er semestre");
    expect(nombreTipoPeriodo("SEGUNDO_SEMESTRE")).toBe("2do semestre");
  });
});

describe("periodosEnRango", () => {
  it("dentro de cada año: Verano → 1er → 2do", () => {
    expect(periodosEnRango(2025, 2026)).toEqual([
      { anio: 2025, tipo: "VERANO" },
      { anio: 2025, tipo: "PRIMER_SEMESTRE" },
      { anio: 2025, tipo: "SEGUNDO_SEMESTRE" },
      { anio: 2026, tipo: "VERANO" },
      { anio: 2026, tipo: "PRIMER_SEMESTRE" },
      { anio: 2026, tipo: "SEGUNDO_SEMESTRE" },
    ]);
  });

  it("rango invertido: vacío", () => {
    expect(periodosEnRango(2026, 2025)).toEqual([]);
  });
});

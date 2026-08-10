import { describe, it, expect } from "vitest";
import {
  LIMITES_ESQUEMA,
  validarNombreSeccion,
  validarPorcentajeSeccion,
  validarCantidadNotas,
  validarEstructuraEsquema,
  seccionesMuyPesadas,
} from "./esquema";
import { plantillaConLaboratorio, plantillaInicial } from "../components/calculadora/tipos";

const hoja = (nombre: string, porcentaje: number, cantidad = 1) => ({ nombre, porcentaje, cantidad });

describe("validarNombreSeccion", () => {
  it("acepta nombres normales, con tildes y ñ", () => {
    for (const n of ["Parciales", "Exámenes", "Diseño", "Taller 1", "Nota 50%", "Pre-parcial", "Sec. A"]) {
      expect(validarNombreSeccion(n), n).toBeNull();
    }
  });

  it("rechaza los que no llegan al mínimo y dice el límite", () => {
    expect(validarNombreSeccion("A")).toContain(`mínimo ${LIMITES_ESQUEMA.NOMBRE_MIN}`);
    expect(validarNombreSeccion("  ")).toContain(`mínimo ${LIMITES_ESQUEMA.NOMBRE_MIN}`);
  });

  it("rechaza los que pasan del máximo y dice el límite", () => {
    expect(validarNombreSeccion("x".repeat(41))).toContain(`máximo ${LIMITES_ESQUEMA.NOMBRE_MAX}`);
    expect(validarNombreSeccion("x".repeat(40))).toBeNull();
  });

  it("exige al menos una letra: no vale solo dígitos ni solo símbolos", () => {
    expect(validarNombreSeccion("123")).toContain("al menos una letra");
    expect(validarNombreSeccion("50%")).toContain("al menos una letra");
    expect(validarNombreSeccion("---")).toContain("al menos una letra");
    expect(validarNombreSeccion("A1")).toBeNull();
  });

  it("rechaza caracteres fuera de la lista permitida", () => {
    for (const n of ["<script>", "Taller@casa", "Nota#1", "a/b", 'Con "comillas"']) {
      expect(validarNombreSeccion(n), n).toContain("no permitidos");
    }
  });

  it("rechaza lo que no es texto", () => {
    expect(validarNombreSeccion(null)).toContain("necesita un nombre");
    expect(validarNombreSeccion(42)).toContain("necesita un nombre");
  });
});

describe("validarPorcentajeSeccion", () => {
  it("acepta enteros de 1 a 100", () => {
    for (const v of [1, 30, 50, 60, 100]) expect(validarPorcentajeSeccion(v, "X"), String(v)).toBeNull();
  });

  it("rechaza fuera de rango diciendo el valor y el límite", () => {
    expect(validarPorcentajeSeccion(0, "X")).toContain("entre 1 y 100");
    expect(validarPorcentajeSeccion(-5, "X")).toContain("entre 1 y 100");
    expect(validarPorcentajeSeccion(101, "X")).toContain("entre 1 y 100");
    expect(validarPorcentajeSeccion(9999, "X")).toContain("9999");
  });

  it("rechaza decimales y no números", () => {
    expect(validarPorcentajeSeccion(33.3, "X")).toContain("entero");
    expect(validarPorcentajeSeccion(NaN, "X")).toContain("no es un número");
    expect(validarPorcentajeSeccion(Infinity, "X")).toContain("no es un número");
    expect(validarPorcentajeSeccion("30", "X")).toContain("no es un número");
  });

  it("permite una sección única del 100%: una materia con una sola evaluación", () => {
    expect(validarEstructuraEsquema([hoja("Nota única", 100)])).toBeNull();
  });
});

describe("validarCantidadNotas", () => {
  it("acepta de 1 a 20", () => {
    for (const v of [1, 10, 20]) expect(validarCantidadNotas(v, "X"), String(v)).toBeNull();
  });

  it("rechaza fuera de rango diciendo el límite", () => {
    expect(validarCantidadNotas(0, "X")).toContain("entre 1 y 20");
    expect(validarCantidadNotas(21, "X")).toContain("entre 1 y 20");
    expect(validarCantidadNotas(1000, "X")).toContain("1000");
  });

  it("rechaza decimales y no números", () => {
    expect(validarCantidadNotas(2.5, "X")).toContain("entero");
    expect(validarCantidadNotas("3", "X")).toContain("entero");
  });
});

describe("validarEstructuraEsquema", () => {
  it("acepta la plantilla típica", () => {
    expect(
      validarEstructuraEsquema([hoja("Parciales", 40, 2), hoja("Talleres", 30, 3), hoja("Examen final", 30, 1)]),
    ).toBeNull();
  });

  it("exige al menos una sección", () => {
    expect(validarEstructuraEsquema([])).toContain("al menos una sección");
    expect(validarEstructuraEsquema(null)).toContain("al menos una sección");
    expect(validarEstructuraEsquema("no soy un arreglo")).toContain("al menos una sección");
  });

  it("corta al pasar de 10 secciones y dice cuántas hay", () => {
    const once = Array.from({ length: 11 }, (_, i) => hoja(`Sección ${i + 1}`, 9));
    const error = validarEstructuraEsquema(once);
    expect(error).toContain("11");
    expect(error).toContain(`máximo es ${LIMITES_ESQUEMA.MAX_SECCIONES}`);
    expect(validarEstructuraEsquema(once.slice(0, 10))).toBeNull();
  });

  it("valida también dentro de las subsecciones", () => {
    const conLab = [
      hoja("Parciales", 75, 2),
      { nombre: "Laboratorio", porcentaje: 25, cantidad: 0, subsecciones: [hoja("Informes", 60, 3), hoja("Quices", 40, 2)] },
    ];
    expect(validarEstructuraEsquema(conLab)).toBeNull();

    const subMala = [
      hoja("Parciales", 75, 2),
      { nombre: "Laboratorio", porcentaje: 25, cantidad: 0, subsecciones: [hoja("Informes", 60, 99), hoja("Q", 40, 2)] },
    ];
    expect(validarEstructuraEsquema(subMala)).toContain("entre 1 y 20");
  });

  it("un laboratorio de dos partes al 60/40 es válido (por eso el tope no es 50)", () => {
    const lab = [
      { nombre: "Laboratorio", porcentaje: 100, cantidad: 0, subsecciones: [hoja("Informes", 60, 3), hoja("Asistencia", 40, 1)] },
    ];
    expect(validarEstructuraEsquema(lab)).toBeNull();
  });

  it("corta al pasar de 10 subsecciones", () => {
    const subs = Array.from({ length: 11 }, (_, i) => hoja(`Sub ${i + 1}`, 9));
    const error = validarEstructuraEsquema([{ nombre: "Laboratorio", porcentaje: 100, cantidad: 0, subsecciones: subs }]);
    expect(error).toContain(`máximo es ${LIMITES_ESQUEMA.MAX_SUBSECCIONES}`);
  });

  it("rechaza la basura que mandaría un cliente manipulado", () => {
    expect(validarEstructuraEsquema([{ nombre: "<img onerror=x>", porcentaje: 100, cantidad: 1 }])).toContain(
      "no permitidos",
    );
    expect(validarEstructuraEsquema([{ nombre: "OK", porcentaje: 1e9, cantidad: 1 }])).toContain("entre 1 y 100");
    expect(validarEstructuraEsquema([{ nombre: "OK", porcentaje: 50, cantidad: 1e6 }])).toContain("entre 1 y 20");
    expect(validarEstructuraEsquema([null])).toContain("no es válida");
  });
});

describe("seccionesMuyPesadas", () => {
  it("avisa por encima del umbral, sin bloquear", () => {
    const pesadas = seccionesMuyPesadas([
      { nombre: "Semestral", porcentaje: 70 },
      { nombre: "Parciales", porcentaje: 30 },
    ]);
    expect(pesadas).toHaveLength(1);
    expect(pesadas[0].nombre).toBe("Semestral");
    // Sigue siendo un esquema VÁLIDO: el aviso no lo invalida.
    expect(validarEstructuraEsquema([hoja("Semestral", 70), hoja("Parciales", 30)])).toBeNull();
  });

  it("no avisa justo en el umbral", () => {
    expect(seccionesMuyPesadas([{ nombre: "X", porcentaje: LIMITES_ESQUEMA.AVISO_CONCENTRACION }])).toHaveLength(0);
  });
});

// Las plantillas que se le sirven al estudiante tienen que pasar el MISMO
// validador que aplican crearCurso y guardarEsquema. Si alguien cambia una
// plantilla a algo que el servidor rechaza, el esquema se arma bien en pantalla
// y explota al guardar; esta prueba lo caza antes.
describe("las plantillas de partida son esquemas válidos", () => {
  it("plantilla inicial", () => {
    expect(validarEstructuraEsquema(plantillaInicial())).toBeNull();
  });

  it("plantilla con laboratorio", () => {
    expect(validarEstructuraEsquema(plantillaConLaboratorio())).toBeNull();
  });
});

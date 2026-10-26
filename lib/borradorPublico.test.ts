import { describe, expect, it } from "vitest";
import {
  adjuntarNotas,
  contarNotasEscritas,
  materiaDelBorrador,
  nombreDelBorrador,
  notasDelBorrador,
  notasParaCrear,
  validarNotasIniciales,
} from "./borradorPublico";

const materias = [
  { id: "mp1", codigo: "0709", nombre: "Ecuaciones Diferenciales Ordinarias" },
  { id: "mp2", codigo: "8109", nombre: "Cálculo I" },
  { id: "mp3", codigo: "8110", nombre: "Cálculo II" },
  { id: "mp4", codigo: "1432", nombre: "Comunicación de Datos" },
];

describe("materiaDelBorrador", () => {
  it("reconoce el formato del combobox por código", () => {
    expect(materiaDelBorrador("0709 · Ecuaciones Diferenciales Ordinarias", materias)).toBe("mp1");
  });

  it("acepta el sufijo de créditos de los nombres ambiguos", () => {
    expect(materiaDelBorrador("8109 · Cálculo I · 4 cr", materias)).toBe("mp2");
  });

  it("si el código no está en el plan, cae al nombre exacto (sin tildes ni mayúsculas)", () => {
    expect(materiaDelBorrador("9999 · calculo i", materias)).toBe("mp2");
  });

  it("texto libre: acepta buscar() solo si deja una candidata", () => {
    expect(materiaDelBorrador("comunicacion de datos", materias)).toBe("mp4");
    // "Cálculo" casa con I y II: no se adivina.
    expect(materiaDelBorrador("Cálculo", materias)).toBeNull();
  });

  it("vacío o sin coincidencias da null", () => {
    expect(materiaDelBorrador("", materias)).toBeNull();
    expect(materiaDelBorrador(null, materias)).toBeNull();
    expect(materiaDelBorrador("Historia del Arte Bizantino", materias)).toBeNull();
  });

  it("nombreDelBorrador quita el código y los créditos", () => {
    expect(nombreDelBorrador("8109 · Cálculo I · 4 cr")).toBe("Cálculo I");
    expect(nombreDelBorrador("Mi materia")).toBe("Mi materia");
  });
});

describe("notasDelBorrador y adjuntarNotas", () => {
  const secciones = [
    {
      id: "s1",
      notas: [
        { puntaje: 80, puntajeMax: 100, descripcion: null },
        { puntaje: null, puntajeMax: 100, descripcion: " Parcial 2 " },
      ],
    },
    {
      id: "s4",
      notas: [],
      subsecciones: [
        { id: "s4-a", notas: [{ puntaje: 9, puntajeMax: 10, descripcion: null }] },
        { id: "s4-b", notas: [{ puntaje: null, puntajeMax: 100, descripcion: null }] },
      ],
    },
  ];

  it("reúne las notas de cada sección hoja, incluidas las del laboratorio", () => {
    const n = notasDelBorrador(secciones);
    expect(Object.keys(n).sort()).toEqual(["s1", "s4-a", "s4-b"]);
    expect(n.s1[1].descripcion).toBe("Parcial 2");
    expect(contarNotasEscritas(n)).toBe(2);
  });

  it("sanea lo fuera de rango para que crearCurso no rechace la materia", () => {
    const sucias = [
      {
        id: "s1",
        notas: [
          { puntaje: 150, puntajeMax: 100, descripcion: null },
          { puntaje: 95, puntajeMax: 50, descripcion: null },
          { puntaje: -5, puntajeMax: 100, descripcion: "x".repeat(200) },
          { puntaje: 900, puntajeMax: 2000, descripcion: null },
          { puntaje: 40, puntajeMax: 50, descripcion: null },
        ],
      },
    ];
    const n = notasDelBorrador(sucias);
    expect(n.s1.map((x) => x.puntaje)).toEqual([null, null, null, null, 40]);
    expect(n.s1[3].puntajeMax).toBe(100);
    expect(n.s1[2].descripcion?.length).toBe(80);
    const [fila] = adjuntarNotas([{ id: "s1", cantidad: 5 }], n);
    expect(validarNotasIniciales(fila.notas, 5, "Parciales").ok).toBe(true);
  });

  it("pendiente sigue siendo null, nunca cero", () => {
    const n = notasDelBorrador(secciones);
    expect(n.s1[1].puntaje).toBeNull();
    expect(n["s4-b"][0].puntaje).toBeNull();
  });

  it("recorta a la cantidad del editor y deja sin notas las secciones nuevas", () => {
    const n = notasDelBorrador(secciones);
    const filas = adjuntarNotas(
      [
        { id: "s1", cantidad: 1 },
        { id: "nueva", cantidad: 2 },
        { id: "s4", cantidad: 0, subsecciones: [{ id: "s4-a", cantidad: 3 }] },
      ],
      n,
    );
    expect(filas[0].notas).toEqual([{ puntaje: 80, puntajeMax: 100, descripcion: null }]);
    expect(filas[1].notas).toBeUndefined();
    const sub = (filas[2] as { subsecciones: { notas?: unknown[] }[] }).subsecciones[0];
    expect(sub.notas).toHaveLength(1);
  });
});

describe("validarNotasIniciales", () => {
  it("sin notas: todas pendientes", () => {
    expect(validarNotasIniciales(undefined, 3, "Parciales")).toEqual({ ok: true, notas: [] });
  });

  it("acepta puntajes entre 0 y el máximo, y null como pendiente", () => {
    const r = validarNotasIniciales(
      [
        { puntaje: 0, puntajeMax: 100, descripcion: null },
        { puntaje: 15, puntajeMax: 15 },
        { puntaje: null, puntajeMax: 100, descripcion: "  " },
      ],
      3,
      "Parciales",
    );
    expect(r).toEqual({
      ok: true,
      notas: [
        { puntaje: 0, puntajeMax: 100, descripcion: null },
        { puntaje: 15, puntajeMax: 15, descripcion: null },
        { puntaje: null, puntajeMax: 100, descripcion: null },
      ],
    });
  });

  it.each([
    ["puntaje por encima del máximo", [{ puntaje: 101, puntajeMax: 100 }]],
    ["puntaje negativo", [{ puntaje: -1, puntajeMax: 100 }]],
    ["puntaje no finito", [{ puntaje: Number.POSITIVE_INFINITY, puntajeMax: 100 }]],
    ["puntaje como texto", [{ puntaje: "90", puntajeMax: 100 }]],
    ["máximo en cero", [{ puntaje: null, puntajeMax: 0 }]],
    ["máximo desmedido", [{ puntaje: 5, puntajeMax: 5000 }]],
    ["descripción larga", [{ puntaje: 5, puntajeMax: 10, descripcion: "x".repeat(81) }]],
    ["no es un arreglo", { puntaje: 5 }],
    ["un elemento que no es objeto", [7]],
  ])("rechaza: %s", (_caso, notas) => {
    expect(validarNotasIniciales(notas, 3, "Parciales").ok).toBe(false);
  });

  it("rechaza más notas que la cantidad de la sección", () => {
    const r = validarNotasIniciales([{ puntaje: 1, puntajeMax: 10 }, { puntaje: 2, puntajeMax: 10 }], 1, "Final");
    expect(r.ok).toBe(false);
  });
});

describe("notasParaCrear", () => {
  it("rellena las primeras y deja el resto pendientes sobre 100", () => {
    expect(notasParaCrear(3, [{ puntaje: 0, puntajeMax: 20, descripcion: "Quiz" }])).toEqual([
      { orden: 1, puntaje: 0, puntajeMax: 20, descripcion: "Quiz" },
      { orden: 2, puntaje: null, puntajeMax: 100, descripcion: null },
      { orden: 3, puntaje: null, puntajeMax: 100, descripcion: null },
    ]);
  });
});

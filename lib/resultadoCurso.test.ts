import { describe, it, expect } from "vitest";
import {
  calcularEstadoMateria,
  habilitaGraduacion,
  type TipoPeriodo,
} from "./calculos";
import { calcularIndiceDesdeCursos, type CursoParaIndice } from "./indice";
import {
  buscarDPrevia,
  estadoDeCierre,
  fundamentalesConDVigente,
  letraEfectiva,
  notaHabilitaGraduacion,
  propuestaDeCierre,
  seccionesDbAEval,
  ultimoIntentoPorMateria,
  type SeccionDb,
} from "./resultadoCurso";

type Intento = {
  id: string;
  materiaId: string;
  fundamental: boolean;
  notaFinal: number | null;
  letraFinal: string | null;
  periodo: { anio: number; tipo: TipoPeriodo };
};

function intento(p: Partial<Intento> & { id: string }): Intento {
  return {
    materiaId: "mat",
    fundamental: false,
    notaFinal: null,
    letraFinal: null,
    periodo: { anio: 2024, tipo: "PRIMER_SEMESTRE" },
    ...p,
  };
}

// Nota de una sola evaluación, para armar esquemas cortos.
const n = (puntaje: number | null, puntajeMax = 100) => ({ puntaje, puntajeMax });

describe("letraEfectiva", () => {
  it("con nota, la letra sale de la nota truncada (manda sobre la guardada)", () => {
    expect(letraEfectiva({ notaFinal: 90.9, letraFinal: "A" })).toBe("B");
  });

  it("sin nota (historial importado), usa la letra guardada", () => {
    expect(letraEfectiva({ notaFinal: null, letraFinal: "D" })).toBe("D");
  });

  it("sin nota ni letra (convalidada, retirada, en curso) no hay letra", () => {
    expect(letraEfectiva({ notaFinal: null, letraFinal: null })).toBeNull();
  });
});

describe("estadoDeCierre", () => {
  it("61 aprueba y 60.99 reprueba (trunca a 60, F)", () => {
    expect(estadoDeCierre(61)).toBe("APROBADO");
    expect(estadoDeCierre(60.99)).toBe("REPROBADO");
  });

  it("el ruido de coma flotante de un 61 exacto no lo reprueba", () => {
    // 60.99999999999999 es 61 para la UTP: letra D, y por tanto aprobado.
    expect(estadoDeCierre(60.99999999999999)).toBe("APROBADO");
  });

  it("el estado nunca contradice a la letra", () => {
    for (let nota = 0; nota <= 100; nota += 0.25) {
      const letra = letraEfectiva({ notaFinal: nota, letraFinal: null });
      expect(estadoDeCierre(nota)).toBe(letra === "F" ? "REPROBADO" : "APROBADO");
    }
  });
});

describe("notaHabilitaGraduacion (COR-8)", () => {
  // Parciales 30% (1/15 y 7/15) y Taller 70% (63/70): exactamente 71, que la
  // aritmética deja en 70.99999999999999.
  const secciones = [
    { nombre: "Parciales", porcentaje: 30, cantidad: 2, notas: [n(1, 15), n(7, 15)] },
    { nombre: "Taller", porcentaje: 70, cantidad: 1, notas: [n(63, 70)] },
  ];
  const { notaActual } = calcularEstadoMateria(secciones);

  it("el caso reproduce el ruido de coma flotante", () => {
    expect(notaActual).toBeLessThan(71);
    expect(notaActual).toBeCloseTo(71, 9);
    // Este es el fallo de lib/calculos.ts (solo lectura) que se rodea aquí.
    expect(habilitaGraduacion(notaActual, true)).toBe(false);
  });

  it("con la letra truncada la C queda asegurada en una fundamental", () => {
    expect(notaHabilitaGraduacion(notaActual, true)).toBe(true);
  });

  it("D no habilita en fundamental pero sí en normal; F nunca", () => {
    expect(notaHabilitaGraduacion(70.9, true)).toBe(false);
    expect(notaHabilitaGraduacion(70.9, false)).toBe(true);
    expect(notaHabilitaGraduacion(60.9, false)).toBe(false);
  });
});

describe("ultimoIntentoPorMateria y fundamentalesConDVigente (COR-5)", () => {
  it("una D repetida y aprobada con C deja de figurar", () => {
    const cursos = [
      intento({ id: "d", fundamental: true, letraFinal: "D", periodo: { anio: 2023, tipo: "PRIMER_SEMESTRE" } }),
      intento({ id: "c", fundamental: true, notaFinal: 75, letraFinal: "C" }),
    ];
    expect(fundamentalesConDVigente(cursos)).toEqual([]);
  });

  it("si el último intento es D, sí figura (y es ese intento)", () => {
    const cursos = [
      intento({ id: "f", fundamental: true, notaFinal: 40, letraFinal: "F", periodo: { anio: 2023, tipo: "PRIMER_SEMESTRE" } }),
      intento({ id: "d", fundamental: true, notaFinal: 65, letraFinal: "D" }),
    ];
    expect(fundamentalesConDVigente(cursos).map((c) => c.id)).toEqual(["d"]);
  });

  it("una D sin repetir figura; en materia normal no", () => {
    const cursos = [
      intento({ id: "fund", materiaId: "a", fundamental: true, letraFinal: "D" }),
      intento({ id: "norm", materiaId: "b", fundamental: false, letraFinal: "D" }),
    ];
    expect(fundamentalesConDVigente(cursos).map((c) => c.id)).toEqual(["fund"]);
  });

  it("repetirla ahora (en curso) o retirarse no borra la D", () => {
    const cursos = [
      intento({ id: "d", fundamental: true, letraFinal: "D", periodo: { anio: 2023, tipo: "PRIMER_SEMESTRE" } }),
      intento({ id: "en-curso", fundamental: true }),
    ];
    expect(fundamentalesConDVigente(cursos).map((c) => c.id)).toEqual(["d"]);
  });

  it("el verano va antes que el I semestre del mismo año", () => {
    const cursos = [
      intento({ id: "i", notaFinal: 80, periodo: { anio: 2025, tipo: "PRIMER_SEMESTRE" } }),
      intento({ id: "v", notaFinal: 65, periodo: { anio: 2025, tipo: "VERANO" } }),
    ];
    expect(ultimoIntentoPorMateria(cursos).get("mat")?.id).toBe("i");
  });
});

describe("buscarDPrevia (COR-1)", () => {
  it("detecta una D importada (sin nota numérica)", () => {
    const cursos = [intento({ id: "d", letraFinal: "D", periodo: { anio: 2024, tipo: "PRIMER_SEMESTRE" } })];
    expect(buscarDPrevia(cursos, "mat", 2025, "PRIMER_SEMESTRE")?.id).toBe("d");
  });

  it("detecta una D cerrada en la app (por la nota)", () => {
    const cursos = [intento({ id: "d", notaFinal: 70.5, letraFinal: "D" })];
    expect(buscarDPrevia(cursos, "mat", 2025, "PRIMER_SEMESTRE")?.id).toBe("d");
  });

  it("no cuenta una D posterior, de otra materia, ni una F", () => {
    const cursos = [
      intento({ id: "despues", letraFinal: "D", periodo: { anio: 2026, tipo: "PRIMER_SEMESTRE" } }),
      intento({ id: "otra", materiaId: "otra", letraFinal: "D" }),
      intento({ id: "f", letraFinal: "F" }),
    ];
    expect(buscarDPrevia(cursos, "mat", 2025, "PRIMER_SEMESTRE")).toBeNull();
  });
});

describe("índice del cierre con historial por letra (COR-1)", () => {
  // Así arma CierreCurso el "antes": los cursos con resultado, pasando la letra
  // cuando no hay nota. Un perfil 100% importado tiene índice real, no 0.
  const importados = [
    intento({ id: "a", materiaId: "a", letraFinal: "A" }),
    intento({ id: "b", materiaId: "b", letraFinal: "B" }),
    intento({ id: "c", materiaId: "c", letraFinal: "C" }),
    intento({ id: "d", materiaId: "d", letraFinal: "D" }),
  ].map(
    (c): CursoParaIndice => ({
      id: c.id,
      materiaId: c.materiaId,
      creditos: 3,
      notaFinal: c.notaFinal,
      letra: c.notaFinal === null ? (letraEfectiva(c) ?? null) : null,
      periodo: c.periodo,
    }),
  );

  it("el 'antes' cuenta lo importado", () => {
    expect(calcularIndiceDesdeCursos(importados).indice).toBeCloseTo(6 / 4);
  });

  it("repetir la D importada con 85 la borra del índice", () => {
    const despues = calcularIndiceDesdeCursos([
      ...importados,
      { id: "rep", materiaId: "d", creditos: 3, notaFinal: 85, periodo: { anio: 2025, tipo: "PRIMER_SEMESTRE" } },
    ]);
    // A + B + C + B (la D se fue): 8 puntos en 4 materias.
    expect(despues.excluidos).toEqual(["d"]);
    expect(despues.indice).toBeCloseTo(8 / 4);
  });
});

describe("propuestaDeCierre (COR-12)", () => {
  const laboratorio = (notas: ReturnType<typeof n>[]): SeccionDb => ({
    nombre: "Laboratorio",
    porcentaje: 40,
    cantidad: 0,
    notas: [],
    subsecciones: [
      { nombre: "Informes", porcentaje: 50, cantidad: 1, notas: [notas[0]] },
      { nombre: "Parcial", porcentaje: 50, cantidad: 1, notas: [notas[1]] },
    ],
  });
  const teoria = (puntaje: number | null): SeccionDb => ({
    nombre: "Teoría",
    porcentaje: 60,
    cantidad: 1,
    notas: [n(puntaje)],
    subsecciones: [],
  });

  it("con laboratorio completo propone la nota (subsecciones relativas al padre)", () => {
    const r = propuestaDeCierre([teoria(80), laboratorio([n(90), n(70)])]);
    expect(r.completa).toBe(true);
    // 60% × 80 + 40% × (50% × 90 + 50% × 70) = 48 + 32 = 80
    expect(r.propuesta).toBeCloseTo(80);
  });

  it("con el laboratorio incompleto no propone, pero da lo asegurado", () => {
    const r = propuestaDeCierre([teoria(80), laboratorio([n(90), n(null)])]);
    expect(r.completa).toBe(false);
    expect(r.propuesta).toBeNull();
    expect(r.algunaNota).toBe(true);
    // 48 + 40% × 50% × 90 = 48 + 18 = 66
    expect(r.notaActual).toBeCloseTo(66);
  });

  it("sin ninguna nota anotada, no hay 'vas en'", () => {
    const r = propuestaDeCierre([teoria(null), laboratorio([n(null), n(null)])]);
    expect(r.algunaNota).toBe(false);
    expect(r.propuesta).toBeNull();
  });

  it("sin secciones no hay propuesta", () => {
    expect(propuestaDeCierre([]).completa).toBe(false);
  });

  it("el grupo pasa al motor sin notas propias y con sus subsecciones", () => {
    const [, lab] = seccionesDbAEval([teoria(80), laboratorio([n(90), n(70)])]);
    expect(lab.cantidad).toBe(0);
    expect(lab.notas).toEqual([]);
    expect(lab.subsecciones?.map((s) => s.porcentaje)).toEqual([50, 50]);
  });
});

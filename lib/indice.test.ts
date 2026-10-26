import { describe, it, expect } from "vitest";
import { calcularIndiceDesdeCursos, type CursoParaIndice } from "./indice";

// Puente entre los Curso de Prisma y el motor. Lo que se prueba aquí es la
// traducción (precedencia nota/letra, filtro y secuencia), no las reglas UTP,
// que ya cubre lib/calculos.test.ts.

function curso(p: Partial<CursoParaIndice> & { id: string }): CursoParaIndice {
  return {
    materiaId: p.id,
    creditos: 3,
    notaFinal: null,
    letra: null,
    periodo: { anio: 2025, tipo: "PRIMER_SEMESTRE" },
    ...p,
  };
}

describe("calcularIndiceDesdeCursos", () => {
  it("con nota y letra a la vez, gana la NOTA (al revés que calcularIndice)", () => {
    // Un curso cerrado en la app guarda notaFinal y también letraFinal; si la
    // letra quedara vieja (p.ej. tras reabrir), la nota es la fuente de verdad.
    const r = calcularIndiceDesdeCursos([curso({ id: "a", notaFinal: 95, letra: "C" })]);
    expect(r.indice).toBe(3);
  });

  it("usa la letra cuando la nota es null (historial importado o por letra)", () => {
    const r = calcularIndiceDesdeCursos([
      curso({ id: "a", letra: "B" }),
      curso({ id: "b", letra: "A" }),
    ]);
    expect(r.indice).toBe(2.5);
    expect(r.creditos).toBe(6);
  });

  it("descarta los cursos sin resultado (en curso, convalidadas sin letra)", () => {
    const r = calcularIndiceDesdeCursos([
      curso({ id: "en-curso", creditos: 5 }),
      curso({ id: "a", notaFinal: 75 }),
    ]);
    expect(r.creditos).toBe(3);
    expect(r.indice).toBe(1);
    // Ni siquiera llegan al motor: no aparecen como no calificables ni excluidos
    expect(r.noCalificables).toEqual([]);
    expect(r.excluidos).toEqual([]);
  });

  it("acepta letra undefined como 'sin letra'", () => {
    const r = calcularIndiceDesdeCursos([
      { id: "a", materiaId: "a", creditos: 3, notaFinal: null, periodo: { anio: 2025, tipo: "VERANO" } },
    ]);
    expect(r.creditos).toBe(0);
    expect(r.indice).toBe(0);
  });

  it("el verano va ANTES del primer semestre del mismo año (la D del verano se borra)", () => {
    // Si el orden saliera del enum de Prisma, el verano quedaría al final y la
    // D del verano se tomaría como último intento.
    const r = calcularIndiceDesdeCursos([
      curso({
        id: "b-primer",
        materiaId: "m",
        notaFinal: 85,
        periodo: { anio: 2026, tipo: "PRIMER_SEMESTRE" },
      }),
      curso({ id: "d-verano", materiaId: "m", letra: "D", periodo: { anio: 2026, tipo: "VERANO" } }),
    ]);
    expect(r.excluidos).toEqual(["d-verano"]);
    expect(r.indice).toBe(2);
  });

  it("el verano de un año va DESPUÉS del segundo semestre del anterior", () => {
    const r = calcularIndiceDesdeCursos([
      curso({ id: "c-verano", materiaId: "m", letra: "C", periodo: { anio: 2026, tipo: "VERANO" } }),
      curso({
        id: "d-segundo",
        materiaId: "m",
        letra: "D",
        periodo: { anio: 2025, tipo: "SEGUNDO_SEMESTRE" },
      }),
    ]);
    expect(r.excluidos).toEqual(["d-segundo"]);
  });

  it("mezcla historial por letra y cursos con nota en el mismo índice", () => {
    const r = calcularIndiceDesdeCursos([
      curso({ id: "hist", creditos: 4, letra: "A" }),
      curso({ id: "app", creditos: 2, notaFinal: 72 }),
      curso({ id: "f", creditos: 3, letra: "F" }),
    ]);
    expect(r.puntos).toBe(14);
    expect(r.creditos).toBe(9);
  });

  it("las materias de 0 créditos no entran al índice", () => {
    const r = calcularIndiceDesdeCursos([
      curso({ id: "sem", creditos: 0, letra: "A" }),
      curso({ id: "a", notaFinal: 95 }),
    ]);
    expect(r.noCalificables).toEqual(["sem"]);
    expect(r.indice).toBe(3);
  });
});

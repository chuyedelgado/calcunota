import { describe, expect, it } from "vitest";
import { ajustarCantidadNotas, idLocal, notaLocalVacia, type NotaLocal } from "./notasLocales";

describe("idLocal", () => {
  it("no repite ids aunque se pidan en el mismo milisegundo", () => {
    const ids = Array.from({ length: 50 }, () => idLocal("s4-a"));
    expect(new Set(ids).size).toBe(50);
    expect(ids.every((id) => id.startsWith("s4-a-"))).toBe(true);
  });
});

describe("ajustarCantidadNotas", () => {
  const una: NotaLocal[] = [{ id: "s1-n1", orden: 1, descripcion: null, puntaje: 80, puntajeMax: 100 }];

  it("al pasar de 1 a 3 notas, las nuevas tienen ids distintos entre sí y de la original", () => {
    const tres = ajustarCantidadNotas(una, 3, "s1-x");
    expect(tres).toHaveLength(3);
    expect(new Set(tres.map((n) => n.id)).size).toBe(3);
    expect(tres.map((n) => n.orden)).toEqual([1, 2, 3]);
  });

  it("editar la segunda no cambia la tercera (se edita por id)", () => {
    const tres = ajustarCantidadNotas(una, 3, "s1-x");
    const objetivo = tres[1].id;
    const editadas = tres.map((n) => (n.id === objetivo ? { ...n, puntaje: 55 } : n));
    expect(editadas[1].puntaje).toBe(55);
    expect(editadas[2].puntaje).toBeNull();
  });

  it("conserva la nota escrita y las nuevas quedan pendientes (null, no cero)", () => {
    const tres = ajustarCantidadNotas(una, 3, "s1");
    expect(tres[0]).toBe(una[0]);
    expect(tres[1].puntaje).toBeNull();
    expect(tres[2].puntaje).toBeNull();
    expect(tres[2].puntajeMax).toBe(100);
  });

  it("al bajar la cantidad quita desde el final y renumera", () => {
    const tres = ajustarCantidadNotas(una, 3, "s1");
    const dos = ajustarCantidadNotas(tres, 2, "s1");
    expect(dos.map((n) => n.id)).toEqual([tres[0].id, tres[1].id]);
    expect(dos.map((n) => n.orden)).toEqual([1, 2]);
  });

  it("notaLocalVacia da ids distintos en llamadas seguidas", () => {
    expect(notaLocalVacia("s1", 1).id).not.toBe(notaLocalVacia("s1", 1).id);
  });
});

import { describe, it, expect } from "vitest";
import type { SeccionEvaluacion } from "./calculos";
import {
  agruparPorCategoria,
  generarRecomendaciones,
  type ContextoEstudiante,
  type MateriaCerrada,
  type MateriaEnCurso,
} from "./recomendaciones";

// ============================================================
// Fábricas
// ============================================================

function seccion(
  nombre: string,
  porcentaje: number,
  cantidad: number,
  puntajes: (number | null)[] = []
): SeccionEvaluacion {
  return {
    nombre,
    porcentaje,
    cantidad,
    notas: Array.from({ length: cantidad }, (_, i) => ({
      puntaje: puntajes[i] ?? null,
      puntajeMax: 100,
    })),
  };
}

function enCurso(p: Partial<MateriaEnCurso> & { cursoId: string }): MateriaEnCurso {
  return {
    materiaNombre: `Materia ${p.cursoId}`,
    creditos: 3,
    fundamental: false,
    objetivo: null,
    secciones: [],
    ...p,
  };
}

function cerrada(p: Partial<MateriaCerrada> & { cursoId: string }): MateriaCerrada {
  return {
    materiaId: p.cursoId,
    materiaNombre: `Materia ${p.cursoId}`,
    creditos: 3,
    fundamental: false,
    letra: null,
    notaFinal: null,
    anio: 2025,
    periodo: "PRIMER_SEMESTRE",
    ...p,
  };
}

/** Historial "neutro" con varias A: evita los avisos de vacío. */
const HISTORIAL_BASE: MateriaCerrada[] = [
  cerrada({ cursoId: "h1", letra: "A" }),
  cerrada({ cursoId: "h2", letra: "A" }),
];

function ctx(p: Partial<ContextoEstudiante> = {}): ContextoEstudiante {
  return {
    enCurso: [],
    cursosPeriodoActual: 5,
    historial: HISTORIAL_BASE,
    indiceObjetivo: 2,
    creditosPlan: 0, // sin plan, proyeccionDeCarrera calla
    ...p,
  };
}

const ids = (rs: { id: string }[]) => rs.map((r) => r.id);

// Materias en curso con perfiles conocidos ------------------------------

/** Máximo alcanzable 44: no puede aprobar. */
const imposible = (id: string) =>
  enCurso({
    cursoId: id,
    secciones: [seccion("Parciales", 80, 1, [30]), seccion("Final", 20, 1)],
  });

/** Fundamental: necesita 82 en lo que falta y viene con 60. */
const apretada = enCurso({
  cursoId: "apretada",
  fundamental: true,
  secciones: [seccion("Parcial", 50, 1, [60]), seccion("Final", 50, 1)],
});

/**
 * 62 asegurado (D asegurada), una sola evaluación pendiente, A alcanzable con
 * 96.7, y 40 puntos de brecha entre parciales y talleres. Genera tres avisos:
 * meta (media), logro (baja) y patrón (baja).
 */
const tresAvisos = (id: string) =>
  enCurso({
    cursoId: id,
    secciones: [
      seccion("Parciales", 50, 1, [100]),
      seccion("Talleres", 20, 1, [60]),
      seccion("Final", 30, 1),
    ],
  });

/** Solo genera patrón: cuatro pendientes (sin meta), sin logro, sin riesgo. */
const soloPatron = (id: string) =>
  enCurso({
    cursoId: id,
    secciones: [seccion("Parciales", 50, 3, [100]), seccion("Talleres", 50, 3, [60])],
  });

// ============================================================
// Un caso por generador
// ============================================================

describe("generadores", () => {
  it("semestresSinCerrar: un solo aviso agregado, severidad alta", () => {
    const r = generarRecomendaciones(
      ctx({
        cursosSinCerrar: [
          { anio: 2025, periodo: "PRIMER_SEMESTRE", cantidad: 2 },
          { anio: 2025, periodo: "SEGUNDO_SEMESTRE", cantidad: 3 },
        ],
      })
    );
    const aviso = r.find((x) => x.id === "mantenimiento-sin-cerrar")!;
    expect(aviso.severidad).toBe("alta");
    expect(aviso.titulo).toBe("Tienes 5 materias sin cerrar de 2 semestres");
    expect(aviso.detalle).toContain("1er semestre 2025 y 2do semestre 2025");
    expect(aviso.accion?.ruta).toBe("/semestre/cerrar");
  });

  it("semestresSinCerrar: con cantidad 0 no dice nada", () => {
    const r = generarRecomendaciones(
      ctx({ cursosSinCerrar: [{ anio: 2025, periodo: "VERANO", cantidad: 0 }] })
    );
    expect(ids(r)).not.toContain("mantenimiento-sin-cerrar");
  });

  it("riesgo imposible: crítica", () => {
    const r = generarRecomendaciones(ctx({ enCurso: [imposible("x")] }));
    const aviso = r.find((x) => x.id === "riesgo-imposible-x")!;
    expect(aviso.severidad).toBe("critica");
    expect(aviso.detalle).toContain("44.0");
  });

  it("riesgo exigente: alta, usa el umbral de 71 en una fundamental", () => {
    const r = generarRecomendaciones(ctx({ enCurso: [apretada] }));
    const aviso = r.find((x) => x.id === "riesgo-exigente-apretada")!;
    expect(aviso.severidad).toBe("alta");
    expect(aviso.detalle).toContain("necesitas 82 de promedio");
  });

  it("riesgo: sin notas no se opina", () => {
    const sinNotas = enCurso({ cursoId: "s", secciones: [seccion("Final", 100, 1)] });
    const r = generarRecomendaciones(ctx({ enCurso: [sinNotas] }));
    expect(r.some((x) => x.cursoId === "s")).toBe(false);
  });

  it("bloqueo por F: pide repetirla", () => {
    const r = generarRecomendaciones(
      ctx({ historial: [...HISTORIAL_BASE, cerrada({ cursoId: "f", letra: "F" })] })
    );
    const aviso = r.find((x) => x.id === "bloqueo-f-f")!;
    expect(aviso.categoria).toBe("bloqueo");
    expect(aviso.titulo).toBe("Debes repetir Materia f");
  });

  it("bloqueo por F: si ya la está repitiendo, lo reconoce", () => {
    const r = generarRecomendaciones(
      ctx({
        historial: [...HISTORIAL_BASE, cerrada({ cursoId: "f", letra: "F" })],
        enCurso: [enCurso({ cursoId: "rep", materiaNombre: "Materia f" })],
      })
    );
    expect(r.find((x) => x.id === "bloqueo-f-f")!.titulo).toBe(
      "Estás repitiendo Materia f, que tenías reprobada"
    );
  });

  it("bloqueo por F: no aparece si el último intento ya aprobó", () => {
    const r = generarRecomendaciones(
      ctx({
        historial: [
          ...HISTORIAL_BASE,
          cerrada({ cursoId: "f1", materiaId: "m", letra: "F", anio: 2024 }),
          cerrada({ cursoId: "b2", materiaId: "m", letra: "B", anio: 2025 }),
        ],
      })
    );
    expect(r.some((x) => x.categoria === "bloqueo")).toBe(false);
  });

  it("bloqueo por D en fundamental, también si la nota es numérica", () => {
    const r = generarRecomendaciones(
      ctx({
        historial: [
          ...HISTORIAL_BASE,
          cerrada({ cursoId: "d", fundamental: true, notaFinal: 65 }),
        ],
      })
    );
    const aviso = r.find((x) => x.id === "bloqueo-d-fund-d")!;
    expect(aviso.titulo).toBe("Materia d te bloquea la graduación");
  });

  it("meta: el escalón más alto alcanzable, no el primero", () => {
    const r = generarRecomendaciones(ctx({ enCurso: [tresAvisos("x")] }));
    const meta = r.find((x) => x.id === "meta-x")!;
    expect(meta.titulo).toBe("Materia x: 96.7 para la A");
    expect(meta.detalle).toContain("la evaluación que falta");
  });

  it("meta: con más de 3 pendientes es muy pronto", () => {
    const r = generarRecomendaciones(ctx({ enCurso: [soloPatron("y")] }));
    expect(ids(r)).not.toContain("meta-y");
  });

  it("logro: el escalón más alto ya asegurado", () => {
    const r = generarRecomendaciones(ctx({ enCurso: [tresAvisos("x")] }));
    expect(r.find((x) => x.id === "logro-x")!.titulo).toBe("D asegurada en Materia x");
  });

  it("oportunidad: la mejor D no fundamental, y cuenta las demás", () => {
    const r = generarRecomendaciones(
      ctx({
        historial: [
          ...HISTORIAL_BASE,
          cerrada({ cursoId: "d1", letra: "D", creditos: 4 }),
          cerrada({ cursoId: "d2", letra: "D", creditos: 2 }),
        ],
      })
    );
    const op = r.filter((x) => x.categoria === "oportunidad");
    expect(op).toHaveLength(1);
    expect(op[0].id).toBe("oportunidad-d1"); // más créditos, más ganancia
    expect(op[0].detalle).toContain("Tienes 1 materia más");
    expect(op[0].accion?.ruta).toBe("/carrera/repeticiones");
  });

  it("oportunidad: no si ya la está cursando de nuevo", () => {
    const r = generarRecomendaciones(
      ctx({
        historial: [...HISTORIAL_BASE, cerrada({ cursoId: "d1", letra: "D" })],
        enCurso: [enCurso({ cursoId: "rep", materiaNombre: "Materia d1" })],
      })
    );
    expect(r.some((x) => x.categoria === "oportunidad")).toBe(false);
  });

  describe("proyección de carrera", () => {
    // HISTORIAL_BASE: 6 créditos con A (18 puntos).
    it("normal: traduce los puntos por crédito a una letra", () => {
      const r = generarRecomendaciones(ctx({ creditosPlan: 36, indiceObjetivo: 2 }));
      // 72 − 18 = 54 en 30 créditos = 1.80 -> B
      const aviso = r.find((x) => x.id === "carrera-objetivo")!;
      expect(aviso.titulo).toBe("Para llegar a 2.00 necesitas promediar B");
      expect(aviso.detalle).toContain("1.80 puntos por crédito");
      expect(aviso.severidad).toBe("baja");
    });

    it("ya cubierto: logro", () => {
      const r = generarRecomendaciones(ctx({ creditosPlan: 9, indiceObjetivo: 2 }));
      expect(ids(r)).toContain("carrera-objetivo-superado");
    });

    it("inalcanzable: bloqueo con el techo real", () => {
      const historial = [
        cerrada({ cursoId: "c1", letra: "C", creditos: 30 }),
        cerrada({ cursoId: "c2", letra: "C", creditos: 30 }),
      ];
      const r = generarRecomendaciones(ctx({ historial, creditosPlan: 80, indiceObjetivo: 2.5 }));
      const aviso = r.find((x) => x.id === "carrera-objetivo-inalcanzable")!;
      expect(aviso.categoria).toBe("bloqueo");
      expect(aviso.detalle).toContain("Tu techo real es 1.50"); // (60 + 60) / 80
    });

    it("las F pendientes alargan el denominador final", () => {
      // 6 cr de A + 3 cr de F = 18 pts en 9 cr. Plan 12 + 3 extra por la F = 15
      // finales, 6 restantes. Objetivo 2: 30 − 18 = 12 / 6 = 2.00.
      const historial = [...HISTORIAL_BASE, cerrada({ cursoId: "f", letra: "F" })];
      const r = generarRecomendaciones(ctx({ historial, creditosPlan: 12, indiceObjetivo: 2 }));
      expect(r.find((x) => x.id === "carrera-objetivo")!.detalle).toContain("2.00 puntos");
    });

    it("sin objetivo no proyecta", () => {
      const r = generarRecomendaciones(ctx({ creditosPlan: 36, indiceObjetivo: null }));
      expect(r.some((x) => x.id.startsWith("carrera-"))).toBe(false);
    });
  });

  it("patrón: compara la mejor y la peor sección", () => {
    const r = generarRecomendaciones(ctx({ enCurso: [soloPatron("y")] }));
    const aviso = r.find((x) => x.id === "patron-y")!;
    expect(aviso.titulo).toBe("En Materia y rindes mejor en parciales");
    expect(aviso.detalle).toContain("Promedias 100 en parciales y 60 en talleres");
  });

  it("patrón: una brecha menor de 15 es irrelevante", () => {
    const parejo = enCurso({
      cursoId: "p",
      secciones: [seccion("Parciales", 50, 3, [80]), seccion("Talleres", 50, 3, [70])],
    });
    const r = generarRecomendaciones(ctx({ enCurso: [parejo] }));
    expect(ids(r)).not.toContain("patron-p");
  });

  describe("faltan datos", () => {
    it("sin historial ni materias: invita a importar y a agregar", () => {
      const r = generarRecomendaciones(
        ctx({ historial: [], cursosPeriodoActual: 0, indiceObjetivo: null })
      );
      expect(ids(r)).toEqual(["vacio-historial", "vacio-semestre"]);
      expect(r[0].accion?.ruta).toBe("/historial/importar");
    });

    it("semestre ya cerrado (cursos en el periodo, ninguno abierto): no pide agregar", () => {
      const r = generarRecomendaciones(ctx({ enCurso: [], cursosPeriodoActual: 6 }));
      expect(ids(r)).not.toContain("vacio-semestre");
    });

    it("sin cursosPeriodoActual se asume el largo de enCurso", () => {
      const r = generarRecomendaciones(ctx({ cursosPeriodoActual: undefined }));
      expect(ids(r)).toContain("vacio-semestre");
    });

    it("materias sin ninguna nota: pide registrar las primeras", () => {
      const r = generarRecomendaciones(
        ctx({ enCurso: [enCurso({ cursoId: "a", secciones: [seccion("Final", 100, 1)] })] })
      );
      expect(ids(r)).toContain("vacio-notas");
    });

    it("con historial y sin objetivo: pide definirlo", () => {
      const r = generarRecomendaciones(ctx({ indiceObjetivo: null }));
      expect(ids(r)).toEqual(["vacio-objetivo"]);
    });
  });

  it("sin nada que decir, devuelve vacío (el silencio es válido)", () => {
    expect(generarRecomendaciones(ctx())).toEqual([]);
  });
});

// ============================================================
// Composición: orden y recortes
// ============================================================

describe("generarRecomendaciones: orden y recortes", () => {
  it("ordena por severidad y luego por peso", () => {
    const r = generarRecomendaciones(
      ctx({ enCurso: [imposible("x"), tresAvisos("t")], historial: [] }),
      { limite: 20 }
    );
    const orden = { critica: 0, alta: 1, media: 2, baja: 3 } as const;
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1];
      const b = r[i];
      expect(orden[a.severidad]).toBeLessThanOrEqual(orden[b.severidad]);
      if (a.severidad === b.severidad) expect(a.peso).toBeGreaterThanOrEqual(b.peso);
    }
  });

  it("las críticas no se recortan: ni por límite ni por categoría", () => {
    const criticas = ["a", "b", "c", "d"].map(imposible);
    const r = generarRecomendaciones(ctx({ enCurso: criticas }), { limite: 2 });
    expect(r.filter((x) => x.severidad === "critica")).toHaveLength(4);
    // Cuatro del mismo tipo "riesgo": el tope de 2 por categoría no aplica
    expect(r.every((x) => x.categoria === "riesgo")).toBe(true);
  });

  it("el límite (6 por defecto) recorta solo las no críticas", () => {
    const historial = [
      ...HISTORIAL_BASE,
      ...["f1", "f2"].map((id) => cerrada({ cursoId: id, letra: "F" })),
    ];
    const r = generarRecomendaciones(
      ctx({
        historial,
        enCurso: [imposible("x"), tresAvisos("t1"), tresAvisos("t2"), soloPatron("p")],
        cursosSinCerrar: [{ anio: 2025, periodo: "VERANO", cantidad: 1 }],
      }),
      { limite: 3 }
    );
    expect(r).toHaveLength(3);
    expect(r[0].severidad).toBe("critica");
  });

  it("máximo 2 por categoría (no críticas)", () => {
    const historial = [
      ...HISTORIAL_BASE,
      ...["f1", "f2", "f3"].map((id) => cerrada({ cursoId: id, letra: "F" })),
    ];
    const r = generarRecomendaciones(ctx({ historial }), { limite: 20 });
    expect(r.filter((x) => x.categoria === "bloqueo")).toHaveLength(2);
  });

  it("máximo 2 por curso: de los tres avisos pasan los dos más importantes", () => {
    const r = generarRecomendaciones(ctx({ enCurso: [tresAvisos("x")] }), { limite: 20 });
    expect(ids(r.filter((x) => x.cursoId === "x"))).toEqual(["meta-x", "logro-x"]);
  });

  // COR-16, en archivo de solo lectura (lib/recomendaciones.ts): el cupo por
  // categoría se cuenta ANTES de comprobar el cupo por curso. El patrón de "x"
  // se descarta por el tope de su curso, pero ya gastó una de las dos plazas de
  // "patron", así que solo cabe el de "y" y el de "z" se pierde sin razón.
  it.fails("COR-16: un aviso descartado por el tope de su curso no gasta cupo de categoría", () => {
    const r = generarRecomendaciones(
      ctx({ enCurso: [tresAvisos("x"), soloPatron("y"), soloPatron("z")] }),
      { limite: 20 }
    );
    expect(ids(r.filter((x) => x.categoria === "patron"))).toEqual(["patron-y", "patron-z"]);
  });

  it("COR-16: comportamiento actual documentado (solo pasa un patrón)", () => {
    const r = generarRecomendaciones(
      ctx({ enCurso: [tresAvisos("x"), soloPatron("y"), soloPatron("z")] }),
      { limite: 20 }
    );
    expect(ids(r.filter((x) => x.categoria === "patron"))).toEqual(["patron-y"]);
  });
});

describe("agruparPorCategoria", () => {
  it("agrupa respetando el orden recibido", () => {
    const r = generarRecomendaciones(
      ctx({ enCurso: [tresAvisos("x"), tresAvisos("w")] }),
      { limite: 20 }
    );
    const grupos = agruparPorCategoria(r);
    expect(ids(grupos.get("meta")!)).toEqual(["meta-x", "meta-w"]);
    expect(ids(grupos.get("logro")!)).toEqual(["logro-x", "logro-w"]);
    expect(grupos.has("patron")).toBe(false);
  });
});

import { describe, it, expect } from "vitest";
import {
  APROBACION_FUNDAMENTAL,
  APROBACION_NORMAL,
  ESCALA_UTP,
  aplanarSecciones,
  calcularEstadoMateria,
  calcularIndice,
  cursosQueCuentan,
  distribuirObjetivo,
  esCalificable,
  esMarcadorDeElectiva,
  formatearNota,
  habilitaGraduacion,
  letraAPuntos,
  letraAprueba,
  letraHabilitaGraduacion,
  nombreEvaluacion,
  nombrePeriodo,
  notaALetra,
  notaAPuntos,
  notaARango,
  periodoDeFecha,
  proyectar,
  proyectarEscala,
  secuenciaDePeriodo,
  simularRepeticion,
  techo,
  truncar,
  validarSecciones,
  type CursoIndice,
  type SeccionEvaluacion,
} from "./calculos";

// Fábricas mínimas. El motor es aritmética pura: no hace falta Prisma.
function curso(p: Partial<CursoIndice> & { id: string }): CursoIndice {
  return {
    materiaId: p.id,
    creditos: 3,
    notaFinal: null,
    secuencia: 1,
    ...p,
  };
}

/** Sección con `cantidad` notas; `puntajes` rellena las primeras, el resto queda pendiente. */
function seccion(
  nombre: string,
  porcentaje: number,
  cantidad: number,
  puntajes: (number | null)[] = [],
  puntajeMax = 100
): SeccionEvaluacion {
  return {
    nombre,
    porcentaje,
    cantidad,
    notas: Array.from({ length: cantidad }, (_, i) => ({
      puntaje: puntajes[i] ?? null,
      puntajeMax,
    })),
  };
}

// ============================================================
// Escala y truncamiento
// ============================================================

describe("escala UTP", () => {
  it.each([
    [100, "A", 3],
    [91, "A", 3],
    [90, "B", 2],
    [81, "B", 2],
    [80, "C", 1],
    [71, "C", 1],
    [70, "D", 0],
    [61, "D", 0],
    [60, "F", 0],
    [0, "F", 0],
  ])("%d es %s con %d puntos", (nota, letra, puntos) => {
    expect(notaALetra(nota)).toBe(letra);
    expect(notaAPuntos(nota)).toBe(puntos);
  });

  it("TRUNCA, no redondea: 90.9 es B y 60.99 es F", () => {
    expect(notaALetra(90.9)).toBe("B");
    expect(notaALetra(60.99)).toBe("F");
    expect(notaALetra(70.5)).toBe("D");
  });

  it("absorbe el ruido de coma flotante: 90.99999999999999 cuenta como 91", () => {
    expect(truncar(90.99999999999999)).toBe(91);
    expect(notaALetra(90.99999999999999)).toBe("A");
    // 0.1 + 0.2 + 90.7 = 90.99999999999999 en coma flotante
    expect(notaALetra(0.1 + 0.2 + 90.7)).toBe("A");
  });

  it("acota fuera de rango en vez de lanzar: >100 es A, <0 es F", () => {
    expect(notaARango(120).letra).toBe("A");
    expect(notaARango(-5).letra).toBe("F");
  });

  it("los tramos cubren 0-100 sin huecos ni solapes", () => {
    for (let n = 0; n <= 100; n++) {
      expect(ESCALA_UTP.filter((r) => n >= r.desde && n <= r.hasta)).toHaveLength(1);
    }
  });

  it("formatearNota muestra la nota truncada y acotada", () => {
    expect(formatearNota(95.31)).toBe("95");
    expect(formatearNota(90.99999999999999)).toBe("91");
    expect(formatearNota(104)).toBe("100");
    expect(formatearNota(-3)).toBe("0");
  });

  it("techo redondea hacia arriba sin inflar los valores exactos", () => {
    expect(techo(57.53)).toBe(57.6);
    expect(techo(57.5)).toBe(57.5);
    expect(techo(57.500000000001)).toBe(57.5); // ruido, no un requisito real
    expect(techo(1.234, 2)).toBe(1.24);
  });
});

describe("letras directas (historial)", () => {
  it("letraAPuntos: A=3, B=2, C=1, D=0, F=0", () => {
    expect(["A", "B", "C", "D", "F"].map((l) => letraAPuntos(l as never))).toEqual([
      3, 2, 1, 0, 0,
    ]);
  });

  it("letraAprueba: solo la F reprueba", () => {
    expect(letraAprueba("D")).toBe(true);
    expect(letraAprueba("F")).toBe(false);
  });

  it("letraHabilitaGraduacion: D no basta en una fundamental, F nunca", () => {
    expect(letraHabilitaGraduacion("D", false)).toBe(true);
    expect(letraHabilitaGraduacion("D", true)).toBe(false);
    expect(letraHabilitaGraduacion("C", true)).toBe(true);
    expect(letraHabilitaGraduacion("F", false)).toBe(false);
  });

  it("lanza con una letra fuera de escala", () => {
    expect(() => letraAPuntos("E" as never)).toThrow();
  });
});

describe("habilitaGraduacion (regla 4)", () => {
  it("umbrales: 61 en normales, 71 en fundamentales", () => {
    expect(APROBACION_NORMAL).toBe(61);
    expect(APROBACION_FUNDAMENTAL).toBe(71);
    expect(habilitaGraduacion(61, false)).toBe(true);
    expect(habilitaGraduacion(60, false)).toBe(false);
    expect(habilitaGraduacion(71, true)).toBe(true);
    expect(habilitaGraduacion(70, true)).toBe(false);
  });

  it("con 70.5 en una fundamental (D truncada) no habilita", () => {
    expect(habilitaGraduacion(70.5, true)).toBe(false);
  });

  // BUG conocido (COR-14), en archivo de solo lectura: habilitaGraduacion
  // compara la nota cruda sin truncar(). Con 70.99999999999999 la letra es C
  // (notaALetra sí trunca con épsilon) pero "no habilita". Cuando se corrija,
  // este it.fails empezará a fallar y habrá que pasarlo a it().
  it.fails("es coherente con la letra cuando hay ruido de coma flotante", () => {
    const nota = 70.99999999999999;
    expect(notaALetra(nota)).toBe("C");
    expect(habilitaGraduacion(nota, true)).toBe(true);
  });
});

describe("esCalificable y marcadores de electiva (reglas 5 y 6)", () => {
  it("0 créditos no es calificable", () => {
    expect(esCalificable(0)).toBe(false);
    expect(esCalificable(1)).toBe(true);
  });

  it("reconoce los cuatro códigos marcador y nada más", () => {
    for (const c of ["0676", "9979", "9980", "9981"]) {
      expect(esMarcadorDeElectiva(c)).toBe(true);
    }
    expect(esMarcadorDeElectiva("8361")).toBe(false);
    expect(esMarcadorDeElectiva("676")).toBe(false);
  });
});

// ============================================================
// Calendario
// ============================================================

describe("calendario académico", () => {
  it.each([
    [0, "VERANO"],
    [1, "VERANO"],
    [2, "PRIMER_SEMESTRE"],
    [6, "PRIMER_SEMESTRE"],
    [7, "SEGUNDO_SEMESTRE"],
    [11, "SEGUNDO_SEMESTRE"],
  ])("mes %d (base 0) es %s", (mes, tipo) => {
    expect(periodoDeFecha(new Date(2026, mes, 15))).toEqual({ anio: 2026, tipo });
  });

  it("el verano va ANTES del primer semestre del mismo año", () => {
    expect(secuenciaDePeriodo(2026, "VERANO")).toBeLessThan(
      secuenciaDePeriodo(2026, "PRIMER_SEMESTRE")
    );
    expect(secuenciaDePeriodo(2026, "PRIMER_SEMESTRE")).toBeLessThan(
      secuenciaDePeriodo(2026, "SEGUNDO_SEMESTRE")
    );
  });

  it("el segundo semestre va antes del verano del año siguiente", () => {
    expect(secuenciaDePeriodo(2025, "SEGUNDO_SEMESTRE")).toBeLessThan(
      secuenciaDePeriodo(2026, "VERANO")
    );
  });

  it("nombrePeriodo da etiquetas legibles", () => {
    expect(nombrePeriodo(2026, "VERANO")).toBe("Verano 2026");
    expect(nombrePeriodo(2026, "PRIMER_SEMESTRE")).toBe("1er semestre 2026");
    expect(nombrePeriodo(2026, "SEGUNDO_SEMESTRE")).toBe("2do semestre 2026");
  });
});

// ============================================================
// Índice
// ============================================================

describe("calcularIndice", () => {
  it("sin cursos da índice 0 (no NaN)", () => {
    expect(calcularIndice([])).toEqual({
      puntos: 0,
      creditos: 0,
      indice: 0,
      excluidos: [],
      noCalificables: [],
    });
  });

  it("pondera por créditos", () => {
    const r = calcularIndice([
      curso({ id: "a", creditos: 4, notaFinal: 95 }), // A: 12
      curso({ id: "b", creditos: 2, notaFinal: 75 }), // C: 2
    ]);
    expect(r.puntos).toBe(14);
    expect(r.creditos).toBe(6);
    expect(r.indice).toBeCloseTo(14 / 6);
  });

  it("regla 1: una F suma sus créditos al denominador", () => {
    const r = calcularIndice([
      curso({ id: "a", creditos: 3, notaFinal: 95 }),
      curso({ id: "f", creditos: 4, notaFinal: 40 }),
    ]);
    expect(r.creditos).toBe(7);
    expect(r.indice).toBeCloseTo(9 / 7);
  });

  it("regla 2: al repetir, la D anterior desaparece del numerador y del denominador", () => {
    const r = calcularIndice([
      curso({ id: "d", materiaId: "m", creditos: 4, notaFinal: 65, secuencia: 1 }),
      curso({ id: "b", materiaId: "m", creditos: 4, notaFinal: 85, secuencia: 2 }),
    ]);
    expect(r.excluidos).toEqual(["d"]);
    expect(r.creditos).toBe(4);
    expect(r.indice).toBe(2);
  });

  it("regla 3: una F nunca desaparece; conviven la F y el nuevo intento", () => {
    const r = calcularIndice([
      curso({ id: "f", materiaId: "m", creditos: 4, notaFinal: 50, secuencia: 1 }),
      curso({ id: "b", materiaId: "m", creditos: 4, notaFinal: 85, secuencia: 2 }),
    ]);
    expect(r.excluidos).toEqual([]);
    expect(r.creditos).toBe(8);
    expect(r.indice).toBe(1);
  });

  it("la D que es el ÚLTIMO intento sí cuenta", () => {
    const r = calcularIndice([
      curso({ id: "f", materiaId: "m", creditos: 3, notaFinal: 50, secuencia: 1 }),
      curso({ id: "d", materiaId: "m", creditos: 3, notaFinal: 65, secuencia: 2 }),
    ]);
    expect(r.excluidos).toEqual([]);
    expect(r.creditos).toBe(6);
  });

  it("el orden lo da la secuencia, no la posición en el arreglo", () => {
    const r = calcularIndice([
      curso({ id: "b", materiaId: "m", creditos: 4, notaFinal: 85, secuencia: 9 }),
      curso({ id: "d", materiaId: "m", creditos: 4, notaFinal: 65, secuencia: 3 }),
    ]);
    expect(r.excluidos).toEqual(["d"]);
  });

  it("varias D anteriores se borran todas", () => {
    const r = cursosQueCuentan([
      curso({ id: "d1", materiaId: "m", notaFinal: 62, secuencia: 1 }),
      curso({ id: "d2", materiaId: "m", notaFinal: 68, secuencia: 2 }),
      curso({ id: "a", materiaId: "m", notaFinal: 95, secuencia: 3 }),
    ]);
    expect(r.excluidos.sort()).toEqual(["d1", "d2"]);
    expect(r.cuentan.map((c) => c.id)).toEqual(["a"]);
  });

  it("regla 5: 0 créditos van a noCalificables y no tocan el índice", () => {
    const r = calcularIndice([
      curso({ id: "sem", creditos: 0, notaFinal: null, letra: "A" }),
      curso({ id: "a", creditos: 3, notaFinal: 75 }),
    ]);
    expect(r.noCalificables).toEqual(["sem"]);
    expect(r.creditos).toBe(3);
    expect(r.indice).toBe(1);
  });

  it("los cursos sin resultado (en curso) se ignoran", () => {
    const r = calcularIndice([
      curso({ id: "x", creditos: 5, notaFinal: null }),
      curso({ id: "a", creditos: 3, notaFinal: 95 }),
    ]);
    expect(r.creditos).toBe(3);
    expect(r.noCalificables).toEqual([]);
  });

  it("acepta letras directas (historial importado)", () => {
    const r = calcularIndice([
      curso({ id: "a", creditos: 3, letra: "A" }),
      curso({ id: "b", creditos: 3, letra: "B" }),
    ]);
    expect(r.indice).toBe(2.5);
  });

  it("si vienen letra y nota, gana la letra (prioridad del motor)", () => {
    const r = calcularIndice([curso({ id: "a", creditos: 3, notaFinal: 95, letra: "C" })]);
    expect(r.indice).toBe(1);
  });

  it("una D cargada por letra también se borra al repetir", () => {
    const r = calcularIndice([
      curso({ id: "d", materiaId: "m", creditos: 3, letra: "D", secuencia: 1 }),
      curso({ id: "c", materiaId: "m", creditos: 3, notaFinal: 75, secuencia: 2 }),
    ]);
    expect(r.excluidos).toEqual(["d"]);
    expect(r.indice).toBe(1);
  });
});

describe("simularRepeticion", () => {
  const base = [
    curso({ id: "a", materiaId: "x", creditos: 4, notaFinal: 95, secuencia: 1 }),
    curso({ id: "d", materiaId: "m", creditos: 4, notaFinal: 65, secuencia: 1 }),
  ];

  it("repetir una D con A: la D sale y entra la A", () => {
    const r = simularRepeticion(base, base[1], 95);
    expect(r.antes).toBe(1.5); // 12 / 8
    expect(r.despues).toBe(3); // 24 / 8
    expect(r.ganancia).toBe(1.5);
  });

  it("repetir una F con A rinde menos que repetir una D (la F se queda)", () => {
    const conF = [
      base[0],
      curso({ id: "f", materiaId: "m", creditos: 4, notaFinal: 40, secuencia: 1 }),
    ];
    const rF = simularRepeticion(conF, conF[1], 95);
    expect(rF.antes).toBe(1.5);
    expect(rF.despues).toBe(2); // 24 / 12
    const rD = simularRepeticion(base, base[1], 95);
    expect(rD.ganancia).toBe(3 * rF.ganancia);
  });

  it("no muta el arreglo de entrada", () => {
    const copia = [...base];
    simularRepeticion(base, base[1], 95);
    expect(base).toEqual(copia);
  });
});

// ============================================================
// Secciones y estado de la materia
// ============================================================

describe("validarSecciones", () => {
  it("válido cuando suma 100", () => {
    const r = validarSecciones([seccion("Parciales", 40, 2), seccion("Final", 60, 1)]);
    expect(r).toMatchObject({ valido: true, suma: 100, diferencia: 0 });
  });

  it("informa la diferencia cuando no suma 100", () => {
    const r = validarSecciones([seccion("Parciales", 40, 2), seccion("Final", 50, 1)]);
    expect(r.valido).toBe(false);
    expect(r.diferencia).toBe(10);
  });

  it("tolera el ruido de coma flotante (33.33 × 3 + 0.01)", () => {
    const r = validarSecciones([
      seccion("a", 33.33, 1),
      seccion("b", 33.33, 1),
      seccion("c", 33.34, 1),
    ]);
    expect(r.valido).toBe(true);
  });

  it("exige que las subsecciones sumen 100 entre ellas, no el porcentaje del padre", () => {
    const lab: SeccionEvaluacion = {
      ...seccion("Laboratorio", 25, 0),
      subsecciones: [seccion("Parciales", 35, 1), seccion("Informes", 25, 1)],
    };
    const r = validarSecciones([seccion("Teoría", 75, 1), lab]);
    expect(r.valido).toBe(false);
    expect(r.subseccionesInvalidas).toEqual([{ nombre: "Laboratorio", suma: 60 }]);
  });
});

describe("aplanarSecciones", () => {
  it("convierte el porcentaje relativo de la subsección en peso efectivo", () => {
    const lab: SeccionEvaluacion = {
      ...seccion("Laboratorio", 25, 0),
      subsecciones: [seccion("Parciales", 35, 2), seccion("Informes", 65, 3)],
    };
    const planas = aplanarSecciones([seccion("Teoría", 75, 1), lab]);
    expect(planas.map((s) => s.nombre)).toEqual([
      "Teoría",
      "Laboratorio · Parciales",
      "Laboratorio · Informes",
    ]);
    expect(planas[1].porcentaje).toBeCloseTo(8.75);
    expect(planas[2].porcentaje).toBeCloseTo(16.25);
  });
});

describe("calcularEstadoMateria", () => {
  it("sin notas: nada asegurado, todo en juego", () => {
    const r = calcularEstadoMateria([seccion("Parciales", 50, 2), seccion("Final", 50, 1)]);
    expect(r).toEqual({
      notaActual: 0,
      porcentajeRestante: 100,
      notaMaxima: 100,
      promedioParcial: null,
    });
  });

  it("null es PENDIENTE, no cero; 0 sí es cero", () => {
    const pendiente = calcularEstadoMateria([seccion("Parciales", 100, 2, [80, null])]);
    const cero = calcularEstadoMateria([seccion("Parciales", 100, 2, [80, 0])]);
    expect(pendiente.notaActual).toBe(40);
    expect(pendiente.porcentajeRestante).toBe(50);
    expect(pendiente.promedioParcial).toBe(80);
    expect(cero.notaActual).toBe(40);
    expect(cero.porcentajeRestante).toBe(0);
    expect(cero.promedioParcial).toBe(40);
  });

  it("normaliza puntajes sobre su máximo real", () => {
    const r = calcularEstadoMateria([seccion("Talleres", 100, 1, [15], 20)]);
    expect(r.notaActual).toBe(75);
  });

  it("aplica la fórmula del CLAUDE.md con varias secciones", () => {
    // Parciales 40% (2): 80 y 90 -> 34. Talleres 20% (4): 100 -> 5. Final 40% pendiente.
    const r = calcularEstadoMateria([
      seccion("Parciales", 40, 2, [80, 90]),
      seccion("Talleres", 20, 4, [100]),
      seccion("Final", 40, 1),
    ]);
    expect(r.notaActual).toBeCloseTo(39);
    expect(r.porcentajeRestante).toBeCloseTo(55);
    expect(r.notaMaxima).toBeCloseTo(94);
    // (85 × 40 + 100 × 5) / 45
    expect(r.promedioParcial).toBeCloseTo(3900 / 45);
  });

  it("ignora secciones con cantidad 0 y puntajeMax 0 no divide por cero", () => {
    const r = calcularEstadoMateria([
      seccion("Vacía", 10, 0),
      seccion("Rara", 90, 1, [5], 0),
    ]);
    expect(r.notaActual).toBe(0);
    expect(Number.isFinite(r.notaActual)).toBe(true);
  });

  it("respeta el anidamiento", () => {
    const lab: SeccionEvaluacion = {
      ...seccion("Laboratorio", 25, 0),
      subsecciones: [seccion("Parciales", 100, 1, [80])],
    };
    const r = calcularEstadoMateria([seccion("Teoría", 75, 1), lab]);
    expect(r.notaActual).toBeCloseTo(20);
    expect(r.porcentajeRestante).toBeCloseTo(75);
  });
});

// ============================================================
// Proyección
// ============================================================

describe("proyectar", () => {
  it("calcula la nota necesaria en lo pendiente", () => {
    // 50 asegurado con 50% en juego; para 71 hace falta (21 / 50) × 100 = 42
    const r = proyectar([seccion("Parcial", 50, 1, [100]), seccion("Final", 50, 1)], 71);
    expect(r).toMatchObject({ alcanzable: true, yaAlcanzado: false, notaNecesaria: 42 });
  });

  it("redondea la meta hacia ARRIBA para que el truncamiento no robe la letra", () => {
    // Asegurado 30 de 70 restantes; para 71: 41 / 70 × 100 = 58.571... -> 58.6
    const r = proyectar([seccion("Parcial", 30, 1, [100]), seccion("Final", 70, 1)], 71);
    expect(r.notaNecesaria).toBe(58.6);
    expect(30 + 0.7 * r.notaNecesaria!).toBeGreaterThanOrEqual(71);
  });

  it("ya alcanzado: necesaria 0", () => {
    const r = proyectar([seccion("Parcial", 80, 1, [100]), seccion("Final", 20, 1)], 71);
    expect(r).toMatchObject({ yaAlcanzado: true, alcanzable: true, notaNecesaria: 0 });
  });

  it("imposible: necesaria por encima de 100", () => {
    const r = proyectar([seccion("Parcial", 80, 1, [50]), seccion("Final", 20, 1)], 91);
    expect(r.alcanzable).toBe(false);
    expect(r.notaNecesaria).toBeGreaterThan(100);
    expect(r.mensaje).toContain("por encima del máximo");
  });

  it("sin pendientes y sin alcanzar: necesaria null", () => {
    const r = proyectar([seccion("Final", 100, 1, [60])], 61);
    expect(r).toMatchObject({ alcanzable: false, yaAlcanzado: false, notaNecesaria: null });
  });

  it("exactamente 100 necesario es alcanzable", () => {
    const r = proyectar([seccion("Parcial", 50, 1, [82]), seccion("Final", 50, 1)], 91);
    expect(r.notaNecesaria).toBe(100);
    expect(r.alcanzable).toBe(true);
  });
});

describe("proyectarEscala", () => {
  const secs = [seccion("Parcial", 50, 1, [80]), seccion("Final", 50, 1)];

  it("normal: aprobar (61), C, B y A, en orden", () => {
    expect(proyectarEscala(secs, false).map((p) => p.objetivo)).toEqual([61, 71, 81, 91]);
  });

  it("fundamental: aprobar coincide con la C y no se duplica", () => {
    expect(proyectarEscala(secs, true).map((p) => p.objetivo)).toEqual([71, 81, 91]);
  });

  it("las notas necesarias crecen con el objetivo", () => {
    const n = proyectarEscala(secs, false).map((p) => p.notaNecesaria!);
    expect(n).toEqual([...n].sort((a, b) => a - b));
    expect(n[0]).toBe(42); // (61 − 40) / 50
  });
});

// ============================================================
// Nombres de evaluaciones
// ============================================================

describe("nombreEvaluacion", () => {
  it.each([
    ["Parciales", "Parcial"],
    ["Talleres", "Taller"],
    ["Quices", "Quiz"],
    ["Exámenes", "Examen"],
    ["Prácticas", "Práctica"],
    ["Presentaciones", "Presentación"],
    ["Tareas", "Tarea"],
    ["Lecturas", "Lectura"],
  ])("%s -> %s #n", (seccionNombre, singular) => {
    expect(nombreEvaluacion(seccionNombre, 2, 3)).toBe(`${singular} #2`);
  });

  it("una sola nota no se numera ni se singulariza", () => {
    expect(nombreEvaluacion("  Examen final ", 1, 1)).toBe("Examen final");
  });

  it("en nombres anidados solo singulariza el último segmento", () => {
    expect(nombreEvaluacion("Laboratorio · Parciales", 1, 2)).toBe(
      "Laboratorio · Parcial #1"
    );
  });

  it("deja igual lo que ya está en singular", () => {
    expect(nombreEvaluacion("Quiz", 1, 2)).toBe("Quiz #1");
  });

  // BUG conocido (COR-14), en archivo de solo lectura: la regla de vocal + s
  // (/[aeiouáéíóú]s$/) va antes que la de "es", así que un plural en "-ones"
  // que no esté en SINGULARES pierde solo la s: "Exposicione #1".
  it.fails("singulariza los plurales en -ones que no están en el diccionario", () => {
    expect(nombreEvaluacion("Exposiciones", 1, 2)).toBe("Exposición #1");
  });

  it("documenta el comportamiento actual del bug de plural", () => {
    expect(nombreEvaluacion("Exposiciones", 1, 2)).toBe("Exposicione #1");
  });
});

// ============================================================
// distribuirObjetivo
// ============================================================

describe("distribuirObjetivo", () => {
  /** Nota final que resultaría si saca exactamente las metas propuestas. */
  function notaConMetas(secs: SeccionEvaluacion[], plan: ReturnType<typeof distribuirObjetivo>) {
    const copia = aplanarSecciones(secs).map((s) => ({
      ...s,
      notas: s.notas.map((n) => ({ ...n })),
    }));
    for (const m of plan.metas) {
      copia[m.seccionIndice].notas[m.orden - 1].puntaje = m.metaEnPuntaje;
    }
    return calcularEstadoMateria(copia).notaActual;
  }

  it("sin datos reparte plano y llega al objetivo", () => {
    const secs = [seccion("Parciales", 50, 2), seccion("Final", 50, 1)];
    const plan = distribuirObjetivo(secs, 71);
    expect(plan.alcanzable).toBe(true);
    expect(plan.metas).toHaveLength(3);
    expect(plan.metas.map((m) => m.metaEnPuntaje)).toEqual([71, 71, 71]);
    expect(notaConMetas(secs, plan)).toBeGreaterThanOrEqual(71);
  });

  it("las metas son enteras y su suma alcanza el objetivo aunque haya residuos", () => {
    const secs = [
      seccion("Parciales", 40, 3, [88]),
      seccion("Talleres", 20, 4, [60, 100]),
      seccion("Final", 40, 1),
    ];
    const plan = distribuirObjetivo(secs, 81);
    expect(plan.alcanzable).toBe(true);
    for (const m of plan.metas) expect(Number.isInteger(m.metaEnPuntaje)).toBe(true);
    expect(notaConMetas(secs, plan)).toBeGreaterThanOrEqual(81 - 1e-9);
  });

  it("pide más donde el estudiante rinde mejor", () => {
    const secs = [seccion("Parciales", 50, 2, [95]), seccion("Talleres", 50, 2, [60])];
    const plan = distribuirObjetivo(secs, 81);
    const parcial = plan.metas.find((m) => m.seccionIndice === 0)!;
    const taller = plan.metas.find((m) => m.seccionIndice === 1)!;
    expect(parcial.meta).toBeGreaterThan(taller.meta);
  });

  it("nunca propone más de 100 y redistribuye el excedente", () => {
    const secs = [seccion("Parciales", 50, 2, [100]), seccion("Talleres", 50, 2, [50])];
    // Asegurado 37.5; para 81 el reparto proporcional pediría 116 en el parcial
    const plan = distribuirObjetivo(secs, 81);
    for (const m of plan.metas) expect(m.meta).toBeLessThanOrEqual(100);
    expect(plan.metas.find((m) => m.seccionIndice === 0)!.metaEnPuntaje).toBe(100);
    expect(plan.metas.find((m) => m.seccionIndice === 1)!.metaEnPuntaje).toBe(74);
    expect(plan.alcanzable).toBe(true);
    expect(notaConMetas(secs, plan)).toBeGreaterThanOrEqual(81 - 1e-9);
  });

  it("expresa la meta en el puntaje real de la evaluación", () => {
    const secs = [seccion("Talleres", 100, 2, [], 20)];
    const plan = distribuirObjetivo(secs, 71);
    for (const m of plan.metas) {
      expect(m.puntajeMax).toBe(20);
      expect(m.metaEnPuntaje).toBeLessThanOrEqual(20);
    }
    expect(notaConMetas(secs, plan)).toBeGreaterThanOrEqual(71);
  });

  it("ya alcanzado: todas las metas libres en 0", () => {
    const secs = [seccion("Parcial", 80, 1, [100]), seccion("Final", 20, 1)];
    const plan = distribuirObjetivo(secs, 71);
    expect(plan.yaAlcanzado).toBe(true);
    expect(plan.metas.map((m) => m.metaEnPuntaje)).toEqual([0]);
  });

  it("imposible: informa el techo y propone el máximo", () => {
    const secs = [seccion("Parcial", 80, 1, [50]), seccion("Final", 20, 1)];
    const plan = distribuirObjetivo(secs, 91);
    expect(plan.alcanzable).toBe(false);
    expect(plan.techoAlcanzable).toBeCloseTo(60);
    expect(plan.metas[0].metaEnPuntaje).toBe(100);
    expect(plan.mensaje).toContain("60.0");
  });

  it("sin pendientes: sin metas y no alcanzable", () => {
    const plan = distribuirObjetivo([seccion("Final", 100, 1, [60])], 61);
    expect(plan).toMatchObject({ alcanzable: false, yaAlcanzado: false, metas: [] });
  });

  it("respeta la meta fijada a mano y reparte el resto", () => {
    const secs = [seccion("Parciales", 50, 2), seccion("Final", 50, 1)];
    const plan = distribuirObjetivo(secs, 71, [{ seccionIndice: 0, orden: 1, puntaje: 50 }]);
    const fijada = plan.metas.find((m) => m.fijada)!;
    expect(fijada.metaEnPuntaje).toBe(50);
    expect(plan.mensaje).toBe("Plan reajustado con las notas que fijaste.");
    expect(notaConMetas(secs, plan)).toBeGreaterThanOrEqual(71 - 1e-9);
  });

  it("si lo fijado ya cubre el objetivo, lo libre queda en 0", () => {
    const secs = [seccion("Parcial", 80, 1), seccion("Final", 20, 1)];
    const plan = distribuirObjetivo(secs, 71, [{ seccionIndice: 0, orden: 1, puntaje: 100 }]);
    expect(plan.alcanzable).toBe(true);
    expect(plan.metas.find((m) => !m.fijada)!.metaEnPuntaje).toBe(0);
  });

  it("si lo fijado hace imposible el objetivo, lo dice", () => {
    const secs = [seccion("Parcial", 80, 1), seccion("Final", 20, 1)];
    const plan = distribuirObjetivo(secs, 91, [{ seccionIndice: 0, orden: 1, puntaje: 50 }]);
    expect(plan.alcanzable).toBe(false);
    expect(plan.mensaje).toContain("Con las notas que fijaste");
  });

  it("clasifica la exigencia contra el desempeño demostrado", () => {
    const secs = [seccion("Parciales", 50, 2, [60]), seccion("Final", 50, 1)];
    const plan = distribuirObjetivo(secs, 91);
    expect(plan.metas.every((m) => m.exigencia === "muy exigente")).toBe(true);
  });
});

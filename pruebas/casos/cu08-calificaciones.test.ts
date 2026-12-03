// CU-08 · Registrar calificaciones de evaluación
//
// CP-10 exitoso · CP-11 (D-01) y CP-12 (D-03) no satisfactorios.
//
// Esquema de Programación II: Parciales 40 % (2 sobre 100) · Laboratorios 35 %
// (3 sobre 50) · Examen final 25 % (1). Cada parcial pesa 20 %, cada
// laboratorio 35/3 = 11.667 % y el final 25 %.

import { describe, it, expect } from "vitest";
import {
  calcularEstadoMateria,
  proyectarEscala,
  notaALetra,
  notaAPuntos,
  formatearNota,
} from "../sistema";
import { programacionII, estructurasDeDatosLimite } from "../datos";

describe("CU-08 · Registrar calificaciones de evaluación", () => {
  it("CP-10 · Registra 88/100 en el Parcial #1 y actualiza la nota", () => {
    const estado = calcularEstadoMateria(programacionII({ parciales: [88] }));

    // (88/100) · 20 % = 17.60 asegurados; quedan 80 % en juego.
    expect(estado.notaActual, "Nota actual (puntos asegurados sobre 100)").toBeCloseTo(17.6, 2);
    expect(estado.porcentajeRestante, "Porcentaje en juego").toBeCloseTo(80, 2);
    expect(estado.notaMaxima, "Nota máxima alcanzable").toBeCloseTo(97.6, 2);

    // El promedio de lo evaluado NO es la nota actual: son dos cosas distintas
    // y confundirlas es el malentendido más común de esta pantalla.
    expect(estado.promedioParcial, "Promedio de lo evaluado").toBeCloseTo(88, 2);
    expect(estado.promedioParcial).not.toBeCloseTo(estado.notaActual, 2);

    const paraLaA = proyectarEscala(programacionII({ parciales: [88] }), false).find(
      (p) => p.objetivo === 91,
    );
    expect(paraLaA?.alcanzable, "La A todavía es alcanzable").toBe(true);
    expect(paraLaA?.notaNecesaria, "Promedio necesario en lo que falta para la A").toBeCloseTo(91.8, 1);
  });

  it("CP-11 · Normaliza a 100 un laboratorio calificado sobre 50 (43/50)", () => {
    const estado = calcularEstadoMateria(
      programacionII({ parciales: [88], laboratorios: [43] }),
    );

    // (88/100)·20 + (43/50)·(35/3) = 17.60 + 10.0333 = 27.6333
    expect(estado.notaActual, "Nota actual (puntos asegurados sobre 100)").toBeCloseTo(27.63, 2);
    expect(estado.porcentajeRestante, "Porcentaje en juego").toBeCloseTo(68.33, 2);
    expect(estado.notaMaxima, "Nota máxima alcanzable").toBeCloseTo(95.97, 2);

    // Invariante de la escala: ninguna nota puede pasar de 100. Es lo que
    // delata el doble escalado sin tener que conocer el valor exacto.
    expect(estado.notaMaxima, "Invariante: la nota no puede pasar de 100").toBeLessThanOrEqual(100);
  });

  it("CP-12 · Comunica A cuando la suma ponderada vale 91 (coma flotante)", () => {
    const estado = calcularEstadoMateria(estructurasDeDatosLimite);

    // Precondición del caso: 30·84 + 35·92 + 35·96 vale 91 en aritmética
    // decimal, pero en coma flotante da 90.99999999999999. Si algún día deja
    // de ocurrir, este caso dejaría de probar lo que dice probar.
    expect(
      estado.notaActual,
      "Precondición: la suma ponderada arrastra ruido de coma flotante",
    ).toBe(90.99999999999999);
    expect(estado.notaActual, "La nota equivale a 91").toBeCloseTo(91, 9);

    expect(notaALetra(estado.notaActual), "Letra comunicada").toBe("A");
    expect(notaAPuntos(estado.notaActual), "Puntos por crédito").toBe(3);
    expect(formatearNota(estado.notaActual), "Nota mostrada al estudiante").toBe("91");
  });
});

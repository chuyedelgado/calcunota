// CU-07 · Definir el esquema de evaluación
//
// CP-07 exitoso · CP-08 (D-07) y CP-09 (D-08) no satisfactorios.
// Los casos importan SIEMPRE de "../sistema": no saben contra qué versión
// corren, y eso es lo que permite ejecutarlos sin tocar el producto.

import { describe, it, expect } from "vitest";
import {
  validarEstructuraEsquema,
  validarSecciones,
  seccionesMuyPesadas,
  calcularEstadoMateria,
} from "../sistema";
import {
  esquemaValido,
  esquemaCon500Notas,
  esquemaConNombreHostil,
  programacionII,
  NOMBRE_HOSTIL,
} from "../datos";

describe("CU-07 · Definir el esquema de evaluación", () => {
  it("CP-07 · Acepta un esquema válido de tres secciones que suman 100 %", () => {
    expect(
      validarEstructuraEsquema(esquemaValido),
      "El servidor debe aceptar el esquema (null = sin error)",
    ).toBeNull();

    const suma = validarSecciones(programacionII());
    expect(suma.valido, "Los porcentajes deben sumar 100").toBe(true);
    expect(suma.suma, "Suma de los porcentajes").toBe(100);

    expect(
      seccionesMuyPesadas(esquemaValido),
      "Ninguna sección pasa del 60 %: no debe haber aviso de concentración",
    ).toEqual([]);

    // La materia arranca con todo en juego y nada asegurado.
    const estado = calcularEstadoMateria(programacionII());
    expect(estado.notaActual, "Nota actual al empezar").toBe(0);
    expect(estado.porcentajeRestante, "Porcentaje en juego al empezar").toBe(100);
    expect(estado.notaMaxima, "Nota máxima alcanzable").toBe(100);
  });

  it("CP-08 · Rechaza una sección con 500 evaluaciones (máximo 20)", () => {
    // Los porcentajes SÍ suman 100: lo que debe rechazar es la cantidad, y no
    // hay que confundir un motivo con el otro.
    expect(
      esquemaCon500Notas.reduce((t, s) => t + s.porcentaje, 0),
      "Precondición: los porcentajes del esquema suman 100",
    ).toBe(100);

    const error = validarEstructuraEsquema(esquemaCon500Notas);
    expect(error, "El servidor debe rechazar el esquema").not.toBeNull();
    expect(error, "El mensaje debe decir cuál es el límite").toContain("entre 1 y 20");
    expect(error, "El mensaje debe nombrar la sección culpable").toContain("Talleres");
  });

  it("CP-09 · Rechaza un nombre de sección con marcado HTML", () => {
    const error = validarEstructuraEsquema(esquemaConNombreHostil);
    expect(error, "El servidor debe rechazar el nombre").not.toBeNull();
    expect(error, "El mensaje debe explicar el motivo").toContain("caracteres no permitidos");
    expect(error, "El mensaje debe mostrar el nombre rechazado").toContain(NOMBRE_HOSTIL);
  });
});

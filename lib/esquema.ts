// Límites y validación del esquema de evaluación de una materia.
//
// Vive aparte de lib/calculos.ts a propósito: allí está la ARITMÉTICA (qué nota
// necesitas), aquí la HIGIENE DE LA ENTRADA (qué esquemas se aceptan). Son
// preguntas distintas y calculos.ts es de solo lectura.
//
// Lo usan los cuatro puntos donde se define un esquema —la calculadora pública,
// /semestre/agregar, el editor de la calculadora interna y el esquema por
// defecto al armar semestre— y, sobre todo, las Server Actions: cada una es un
// endpoint público, así que validar solo en la interfaz no valida nada.

export const LIMITES_ESQUEMA = {
  MAX_SECCIONES: 10,
  MAX_SUBSECCIONES: 10,
  NOMBRE_MIN: 2,
  NOMBRE_MAX: 40,
  PORCENTAJE_MIN: 1,
  PORCENTAJE_MAX: 100,
  CANTIDAD_MIN: 1,
  CANTIDAD_MAX: 20,
  /** Por encima de esto se AVISA, no se bloquea. Ver la nota de abajo. */
  AVISO_CONCENTRACION: 60,
} as const;

// Sobre el tope del porcentaje: es 100, no 50.
//
// La propuesta inicial era 50, para impedir que una sola sección concentrara más
// de la mitad de la nota. No se aplicó porque haría irrepresentables esquemas
// legítimos y no arregla nada que estuviera roto:
//
//  1. La suma de los porcentajes ya tiene que dar 100 (validarSecciones). Una
//     sección del 70% solo puede existir si el resto completa el 30 restante:
//     el total nunca se desborda. El invariante que protege las proyecciones es
//     ese, no un tope por sección.
//  2. Con tope 50 harían falta SIEMPRE dos secciones como mínimo. Una materia
//     con una sola evaluación —seminarios, cursos de nivelación, un laboratorio
//     suelto, "nota única"— dejaría de poder capturarse, y el estudiante tendría
//     que inventarse un reparto falso.
//  3. Las SUBSECCIONES suman 100 entre ellas. Un laboratorio de dos partes al
//     60/40 es corriente y quedaría rechazado. El propio editor arranca los
//     grupos en 50/50, justo en el límite.
//  4. Un porcentaje alto no rompe la proyección: notaNecesaria divide por el
//     porcentaje RESTANTE, nunca por el peso de una sección suelta. Lo que sí
//     rompe —0, negativos, no finitos, decimales basura— lo ataja el rango
//     entero 1..100.
//
// La intención de avisar de la concentración se conserva con AVISO_CONCENTRACION:
// se advierte al pasar del 60%, sin impedir guardar.

// Letras (con tildes y ñ), números, espacios, puntos, guiones y el símbolo de
// porcentaje. El guion va al final para que no se lea como rango.
const CARACTERES_PERMITIDOS = /^[\p{L}\p{M}\d .%-]+$/u;
const CONTIENE_LETRA = /\p{L}/u;

/**
 * Valida el nombre de una sección o subsección.
 * @returns el mensaje de error, o `null` si es válido.
 */
export function validarNombreSeccion(nombre: unknown, que = "La sección"): string | null {
  if (typeof nombre !== "string") return `${que} necesita un nombre.`;
  const limpio = nombre.trim();
  if (limpio.length < LIMITES_ESQUEMA.NOMBRE_MIN) {
    return `El nombre de ${que.toLowerCase()} es muy corto: mínimo ${LIMITES_ESQUEMA.NOMBRE_MIN} caracteres.`;
  }
  if (limpio.length > LIMITES_ESQUEMA.NOMBRE_MAX) {
    return `El nombre "${limpio.slice(0, 20)}…" es muy largo: máximo ${LIMITES_ESQUEMA.NOMBRE_MAX} caracteres.`;
  }
  if (!CONTIENE_LETRA.test(limpio)) {
    return `El nombre "${limpio}" debe tener al menos una letra: no vale solo números ni símbolos.`;
  }
  if (!CARACTERES_PERMITIDOS.test(limpio)) {
    return `El nombre "${limpio}" tiene caracteres no permitidos. Solo letras, números, espacios, puntos, guiones y %.`;
  }
  return null;
}

export function validarPorcentajeSeccion(valor: unknown, etiqueta: string): string | null {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    return `El porcentaje de "${etiqueta}" no es un número.`;
  }
  if (!Number.isInteger(valor)) {
    return `El porcentaje de "${etiqueta}" debe ser un número entero, sin decimales.`;
  }
  if (valor < LIMITES_ESQUEMA.PORCENTAJE_MIN || valor > LIMITES_ESQUEMA.PORCENTAJE_MAX) {
    return `El porcentaje de "${etiqueta}" es ${valor}: debe estar entre ${LIMITES_ESQUEMA.PORCENTAJE_MIN} y ${LIMITES_ESQUEMA.PORCENTAJE_MAX}.`;
  }
  return null;
}

export function validarCantidadNotas(valor: unknown, etiqueta: string): string | null {
  if (typeof valor !== "number" || !Number.isInteger(valor)) {
    return `La cantidad de notas de "${etiqueta}" debe ser un número entero.`;
  }
  if (valor < LIMITES_ESQUEMA.CANTIDAD_MIN || valor > LIMITES_ESQUEMA.CANTIDAD_MAX) {
    return `"${etiqueta}" tiene ${valor} notas: deben ser entre ${LIMITES_ESQUEMA.CANTIDAD_MIN} y ${LIMITES_ESQUEMA.CANTIDAD_MAX}.`;
  }
  return null;
}

export type SubseccionValidable = { nombre: unknown; porcentaje: unknown; cantidad: unknown };
export type SeccionValidable = {
  nombre: unknown;
  porcentaje: unknown;
  cantidad: unknown;
  subsecciones?: unknown;
};

/**
 * Valida la estructura completa de un esquema: cuántas secciones, y el nombre,
 * porcentaje y cantidad de notas de cada una (y de sus subsecciones).
 *
 * NO comprueba que los porcentajes sumen 100: de eso se encarga
 * `validarSecciones()` de lib/calculos.ts, que es donde vive esa regla.
 *
 * @returns el mensaje de error, o `null` si el esquema es válido.
 */
export function validarEstructuraEsquema(secciones: unknown): string | null {
  if (!Array.isArray(secciones) || secciones.length === 0) {
    return "Agrega al menos una sección de evaluación.";
  }
  if (secciones.length > LIMITES_ESQUEMA.MAX_SECCIONES) {
    return `Son ${secciones.length} secciones: el máximo es ${LIMITES_ESQUEMA.MAX_SECCIONES} por materia.`;
  }

  for (const [i, cruda] of secciones.entries()) {
    if (!cruda || typeof cruda !== "object") return `La sección ${i + 1} no es válida.`;
    const s = cruda as SeccionValidable;

    const errorNombre = validarNombreSeccion(s.nombre, `la sección ${i + 1}`);
    if (errorNombre) return errorNombre;
    const etiqueta = String(s.nombre).trim();

    const errorPorcentaje = validarPorcentajeSeccion(s.porcentaje, etiqueta);
    if (errorPorcentaje) return errorPorcentaje;

    const subs = Array.isArray(s.subsecciones) ? s.subsecciones : [];
    if (subs.length === 0) {
      // Sección hoja: tiene notas propias.
      const errorCantidad = validarCantidadNotas(s.cantidad, etiqueta);
      if (errorCantidad) return errorCantidad;
      continue;
    }

    // Sección grupo (laboratorio): no tiene notas propias, las tienen sus hijas.
    if (subs.length > LIMITES_ESQUEMA.MAX_SUBSECCIONES) {
      return `"${etiqueta}" tiene ${subs.length} subsecciones: el máximo es ${LIMITES_ESQUEMA.MAX_SUBSECCIONES}.`;
    }
    for (const [j, crudaSub] of subs.entries()) {
      if (!crudaSub || typeof crudaSub !== "object") return `La subsección ${j + 1} de "${etiqueta}" no es válida.`;
      const x = crudaSub as SubseccionValidable;
      const errorNombreSub = validarNombreSeccion(x.nombre, `la subsección ${j + 1} de "${etiqueta}"`);
      if (errorNombreSub) return errorNombreSub;
      const etiquetaSub = `${etiqueta} · ${String(x.nombre).trim()}`;
      const errorPorcentajeSub = validarPorcentajeSeccion(x.porcentaje, etiquetaSub);
      if (errorPorcentajeSub) return errorPorcentajeSub;
      const errorCantidadSub = validarCantidadNotas(x.cantidad, etiquetaSub);
      if (errorCantidadSub) return errorCantidadSub;
    }
  }
  return null;
}

/**
 * Secciones que concentran demasiado peso. Aviso, no error: hay materias en las
 * que el semestral vale de verdad más de la mitad.
 */
export function seccionesMuyPesadas(
  secciones: { nombre: string; porcentaje: number }[],
): { nombre: string; porcentaje: number }[] {
  return secciones.filter((s) => s.porcentaje > LIMITES_ESQUEMA.AVISO_CONCENTRACION);
}

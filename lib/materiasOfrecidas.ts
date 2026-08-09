// Qué materias se ofrecen en las búsquedas y cómo se colapsan las repetidas.
//
// Funciones puras, sin Prisma: lib/catalogo.ts hace la consulta y estas deciden
// qué se enseña. Separarlas es lo que permite probarlas sin base de datos.

import { normalizar } from "./texto";

/** Una materia como se ofrece en las búsquedas. */
export type MateriaOfrecida = {
  id: string;
  codigo: string;
  nombre: string;
  /** Créditos según el plan de donde sale. */
  creditos: number;
  /** ¿Viene de un plan marcado como vigente? */
  vigente: boolean;
};

/**
 * Colapsa las materias repetidas entre planes.
 *
 * CalcuNota trabaja con planes vigentes; los anteriores son un caso especial que
 * se busca a propósito. Sin esto, la misma "Programación I" aparecía tres veces
 * —una por plan— y para el estudiante eso es ruido.
 *
 * La clave es nombre + CRÉDITOS, no el nombre solo. Dos materias con el mismo
 * nombre y distintos créditos son materias distintas de verdad: esconder una
 * detrás de la otra daría un cálculo silenciosamente equivocado. Es el mismo
 * problema que Dibujo Lineal (4 cr) frente a Dibujo Asistido (3 cr), que ya nos
 * costó un diagnóstico entero.
 */
export function deduplicarOfrecidas(materias: MateriaOfrecida[]): MateriaOfrecida[] {
  const porClave = new Map<string, MateriaOfrecida>();
  for (const m of materias) {
    const clave = `${normalizar(m.nombre)}|${m.creditos}`;
    const previa = porClave.get(clave);
    // Ante un empate gana la vigente y, si las dos lo son, el código menor:
    // elección estable, no la que devuelva la base ese día.
    if (
      !previa ||
      (m.vigente && !previa.vigente) ||
      (m.vigente === previa.vigente && m.codigo < previa.codigo)
    ) {
      porClave.set(clave, m);
    }
  }
  return [...porClave.values()];
}

/**
 * Nombres que aparecen en más de una entrada. Ahí los créditos son lo que las
 * distingue y hay que enseñarlos; si el nombre es único, mostrarlos solo añade
 * ruido.
 */
export function nombresAmbiguos(materias: MateriaOfrecida[]): Set<string> {
  const cuenta = new Map<string, number>();
  for (const m of materias) {
    const n = normalizar(m.nombre);
    cuenta.set(n, (cuenta.get(n) ?? 0) + 1);
  }
  return new Set([...cuenta].filter(([, n]) => n > 1).map(([n]) => n));
}

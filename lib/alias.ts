// Diccionario de apodos de materias, editable a mano.
//
// Es el tercero de los tres mecanismos de búsqueda, y el único que necesita
// mantenimiento. Los otros dos salen solos de lib/texto.ts:
//
//   1. SIGLAS        siglas("Ecuaciones Diferenciales Ordinarias") -> "EDO"
//   2. PREFIJOS      coincidePorPrefijos("Matemática Superior", "matsup")
//   3. ALIAS (aquí)  lo que no se deduce de ninguna regla: "progra", "bd1", "so"
//
// Solo hace falta añadir aquí lo que (1) y (2) NO pueden deducir. "EDO" no hace
// falta —es la sigla—, "matsup" tampoco —son prefijos—; "progra" y "autocad" sí,
// porque no se derivan del nombre.
//
// FORMATO, igual que prisma/nombres-carreras.json:
//   "Nombre de la materia tal como está en el catálogo": "apodo1 apodo2 apodo3"
//
// La clave se compara normalizada (sin tildes ni mayúsculas), así que no hay que
// clavar la ortografía exacta. Un alias que no corresponda a ninguna materia no
// rompe nada: simplemente nunca coincide.
//
// Para ampliarlo durante la beta: añadir la línea y desplegar. No hay que tocar
// código ni migrar nada.

import aliasCrudos from "./alias-materias.json";
import { normalizar } from "./texto";

// Las claves que empiezan por guion bajo son notas del propio fichero (de qué
// plan y de qué fecha salió cada tanda), no materias. JSON no admite
// comentarios, y la procedencia hay que poder leerla dentro del archivo: dentro
// de seis meses, cuando una clave no case con ningún plan vigente, lo primero
// que se pregunta es de dónde salió.
const esNota = (clave: string) => clave.startsWith("_");

const POR_NOMBRE = new Map<string, string>(
  Object.entries(aliasCrudos as Record<string, string>)
    .filter(([clave]) => !esNota(clave))
    .map(([nombre, apodos]) => [normalizar(nombre), apodos]),
);

/**
 * Apodos de una materia, listos para pasar como cuarto argumento de `buscar()`.
 * Devuelve "" si la materia no tiene ninguno, que es el caso normal.
 */
export function aliasDeMateria(nombre: string): string {
  return POR_NOMBRE.get(normalizar(nombre)) ?? "";
}

/** Cuántas materias tienen apodo. Para la prueba de humo del diccionario. */
export function cantidadDeAlias(): number {
  return POR_NOMBRE.size;
}

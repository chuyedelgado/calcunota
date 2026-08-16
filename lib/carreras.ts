import { normalizar } from "./texto";
import { ordenarPlanes, type PlanOpcion } from "./planes";

/**
 * Presentación del catálogo de carreras en los selectores.
 *
 * POR QUÉ EXISTE. El primer usuario de prueba eligió mal la carrera y no se dio
 * cuenta hasta que su índice no cuadró con el oficial. No fue descuido suyo: en
 * una sola facultad conviven
 *
 *     Licenciatura en Ingeniería de Software
 *     Licenciatura en Desarrollo de Software
 *     Licenciatura en Desarrollo y Gestión de Software
 *     Licenciatura en Ingeniería de Sistemas de Información
 *     Licenciatura en Ingeniería de Sistemas y Computación
 *     Licenciatura en Ingeniería de Sistemas de Información Gerencial
 *
 * y en una lista desplegable nativa, que además recorta por la derecha en el
 * teléfono, esos seis nombres son el mismo borrón. Equivocarse aquí no es un
 * error recuperable de un formulario: contamina TODO el expediente, porque los
 * créditos de cada materia salen del plan elegido.
 *
 * La respuesta es marcar en negrita lo que DIFERENCIA a cada nombre de sus
 * parecidos, en vez de repetir seis veces "Licenciatura en … de Software".
 */

export type CarreraOpcion = {
  id: string;
  nombre: string;
  grado: string;
  planes: PlanOpcion[];
};

/**
 * Palabras que no distinguen nada. Marcar "de" en negrita no ayuda a nadie, y
 * dejarlas contar al comparar hace que dos carreras sin relación parezcan
 * parecidas solo por compartir preposiciones.
 */
const VACIAS = new Set([
  "de", "del", "en", "y", "e", "la", "el", "los", "las",
  "con", "para", "a", "al", "un", "una",
]);

/**
 * El grado con el que ARRANCA casi todo nombre del catálogo. Tampoco distingue
 * —el grado se enseña aparte, en su propia etiqueta— y contarlo hacía que
 * "Licenciatura en Contabilidad" y "Licenciatura en Ingeniería de Software"
 * salieran parecidas por la única palabra que comparten.
 *
 * Solo cuenta como grado si va DELANTE. "Ingeniería" en medio del nombre sí
 * distingue, y de hecho es justo la palabra que separa "Ingeniería de Software"
 * de "Desarrollo de Software": perderla sería perder el caso que importa.
 */
const GRADOS = new Set(["licenciatura", "tecnico", "ingenieria", "maestria", "doctorado"]);

const esGradoInicial = (palabras: string[], i: number) => i === 0 && GRADOS.has(palabras[i]);

/** Palabras del nombre, normalizadas y sin las vacías ni el grado de cabeza. */
export function palabrasSignificativas(nombre: string): string[] {
  const palabras = normalizar(nombre).split(" ").filter(Boolean);
  return palabras.filter((p, i) => !VACIAS.has(p) && !esGradoInicial(palabras, i));
}

/**
 * ¿Estos dos nombres se pueden confundir?
 *
 * Se mide sobre las palabras que importan: cuántas comparten respecto al más
 * corto de los dos. Se usa el más corto y no la unión a propósito, porque
 * "Desarrollo de Software" está CONTENIDO en "Desarrollo y Gestión de Software"
 * —es justo el par que más se confunde— y con la unión saldría 0.75 en vez de 1.
 */
export function seConfunden(a: string, b: string, umbral = 0.5): boolean {
  const pa = new Set(palabrasSignificativas(a));
  const pb = new Set(palabrasSignificativas(b));
  if (pa.size === 0 || pb.size === 0) return false;
  let comunes = 0;
  for (const p of pa) if (pb.has(p)) comunes++;
  return comunes / Math.min(pa.size, pb.size) >= umbral;
}

/**
 * Para cada palabra del nombre, si DISTINGUE a esta carrera de sus parecidas.
 *
 * Una palabra distingue cuando le falta a alguno de los nombres parecidos. En
 * el grupo de arriba, "Ingeniería de Software" resalta solo "Ingeniería" —lo
 * demás lo comparte con las otras dos— y "Desarrollo y Gestión de Software"
 * resalta "Desarrollo" y "Gestión". Que es exactamente lo que hay que leer.
 *
 * Devuelve un booleano por palabra del nombre ORIGINAL (con tildes y vacías),
 * para poder pintarlo sin recomponer el texto.
 */
export function palabrasDistintivas(nombre: string, parecidos: string[]): boolean[] {
  const palabras = nombre.split(/\s+/).filter(Boolean);
  if (parecidos.length === 0) return palabras.map(() => false);

  const conjuntos = parecidos.map((p) => new Set(palabrasSignificativas(p)));
  const normalizadas = palabras.map((p) => normalizar(p));
  return palabras.map((_, i) => {
    const n = normalizadas[i];
    if (!n || VACIAS.has(n) || esGradoInicial(normalizadas, i)) return false;
    // Basta con que a UNO de los parecidos le falte: eso ya la vuelve útil
    // para separarlos.
    return conjuntos.some((c) => !c.has(n));
  });
}

/**
 * Marca en cada carrera qué palabras la distinguen de las demás de la lista.
 * El grupo de comparación son sus parecidas, no la lista entera: contra una
 * carrera sin relación, TODAS las palabras distinguen y se resaltaría el
 * nombre completo, que es lo mismo que no resaltar nada.
 */
export function resaltarDiferencias<T extends { nombre: string }>(
  carreras: T[],
): (T & { resaltada: boolean[] })[] {
  return carreras.map((c) => {
    const parecidas = carreras
      .filter((o) => o !== c && seConfunden(c.nombre, o.nombre))
      .map((o) => o.nombre);
    return { ...c, resaltada: palabrasDistintivas(c.nombre, parecidas) };
  });
}

/**
 * Plan de referencia de una carrera: el vigente, y si no hay, el más reciente.
 * Es de donde salen los créditos que se enseñan junto al nombre — el dato con
 * el que un estudiante reconoce la suya cuando el nombre no le basta.
 */
export function planDeReferencia(planes: PlanOpcion[]): PlanOpcion | null {
  if (planes.length === 0) return null;
  return planes.find((p) => p.vigente) ?? ordenarPlanes(planes)[0];
}

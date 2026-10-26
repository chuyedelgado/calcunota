// Recuperar la materia que un visitante calculó en /calcular (sin cuenta) al
// agregarla a su semestre en /semestre/agregar?recuperar=1.
//
// Antes solo viajaba el ESQUEMA: las notas que el visitante ya había escrito se
// descartaban, la materia había que buscarla otra vez y el borrador se borraba
// de localStorage al montar el formulario, así que un error al guardar (o
// cerrar la pestaña) lo perdía para siempre. Aquí viven las piezas puras:
//
//  - En el cliente: elegir la materia del plan que corresponde al texto que el
//    visitante eligió en /calcular y reunir sus notas por sección.
//  - En el servidor (crearCurso): validar esas notas, porque la acción es un
//    endpoint y el cliente puede mandar cualquier cosa.

import { aliasDeMateria } from "@/lib/alias";
import { buscar, normalizar } from "@/lib/texto";

/**
 * Tope del puntaje máximo de una nota recuperada del borrador público (lo
 * valida crearCurso). actualizarNota, en la ficha, no tiene tope: por eso
 * `notasDelBorrador` sanea en el cliente lo que crearCurso rechazaría.
 */
export const PUNTAJE_MAX_TOPE = 1000;
/** Largo máximo del nombre propio de una evaluación. */
export const DESCRIPCION_MAX = 80;

export type NotaInicial = {
  puntaje: number | null; // null = pendiente (no es cero)
  puntajeMax: number;
  descripcion: string | null;
};

// ---------------------------------------------------------------------------
// Cliente: materia y notas del borrador
// ---------------------------------------------------------------------------

type MateriaElegible = { id: string; codigo: string; nombre: string };

// El combobox de /calcular guarda "0709 · Ecuaciones Diferenciales" y, si dos
// materias se llaman igual, "0709 · Ecuaciones Diferenciales · 4 cr". Con
// "materia libre" puede ser cualquier texto.
const FORMATO_CATALOGO = /^\s*(\d{3,5})\s*·\s*(.+?)(?:\s*·\s*\d+\s*cr)?\s*$/;

/**
 * Id de la materia del plan que corresponde al texto del borrador, o `null` si
 * no hay una sola candidata clara. Por orden: el código, el nombre exacto
 * (tolerante a tildes y mayúsculas) y, por último, `buscar()` sobre las materias
 * del plan, aceptado solo si deja UNA. Preseleccionar la equivocada es peor que
 * no preseleccionar: el estudiante podría agregar otra materia sin darse cuenta.
 */
export function materiaDelBorrador<T extends MateriaElegible>(texto: string | null | undefined, materias: T[]): string | null {
  const limpio = (texto ?? "").trim();
  if (!limpio || materias.length === 0) return null;

  const m = FORMATO_CATALOGO.exec(limpio);
  if (m) {
    const porCodigo = materias.find((x) => x.codigo === m[1]);
    if (porCodigo) return porCodigo.id;
  }

  const nombre = m ? m[2] : limpio;
  const exactas = materias.filter((x) => normalizar(x.nombre) === normalizar(nombre));
  if (exactas.length === 1) return exactas[0].id;
  if (exactas.length > 1) return null;

  const encontradas = buscar(materias, nombre, (x) => x.nombre, (x) => `${x.codigo} ${aliasDeMateria(x.nombre)}`);
  return encontradas.length === 1 ? encontradas[0].id : null;
}

/** Nombre a mostrar del texto del borrador ("0709 · Cálculo I" → "Cálculo I"). */
export function nombreDelBorrador(texto: string | null | undefined): string {
  const limpio = (texto ?? "").trim();
  const m = FORMATO_CATALOGO.exec(limpio);
  return m ? m[2] : limpio;
}

type SeccionConNotas = {
  id: string;
  notas: { puntaje: number | null; puntajeMax: number; descripcion: string | null }[];
  subsecciones?: SeccionConNotas[];
};

/**
 * Notas de cada sección hoja del borrador (las de nivel superior y las
 * subsecciones de un laboratorio), por id de sección y en su orden. Se guardan
 * aparte del esquema porque el editor de /semestre/agregar solo maneja la
 * estructura; se vuelven a unir al enviar con `adjuntarNotas`.
 */
export function notasDelBorrador(secciones: SeccionConNotas[]): Record<string, NotaInicial[]> {
  const out: Record<string, NotaInicial[]> = {};
  const hoja = (s: SeccionConNotas) => {
    out[s.id] = (Array.isArray(s.notas) ? s.notas : []).map((n) => {
      // Un máximo inválido o por encima del tope vuelve a 100, y su puntaje (que
      // era sobre otro máximo) queda pendiente.
      const maxValido =
        typeof n.puntajeMax === "number" && Number.isFinite(n.puntajeMax) &&
        n.puntajeMax > 0 && n.puntajeMax <= PUNTAJE_MAX_TOPE;
      const puntajeMax = maxValido ? n.puntajeMax : 100;
      // La calculadora pública deja escribir 150/100 o -5: fuera de rango pasa
      // a pendiente (null, nunca 0), o crearCurso rechazaría la materia entera.
      const puntaje =
        maxValido && typeof n.puntaje === "number" && Number.isFinite(n.puntaje) &&
        n.puntaje >= 0 && n.puntaje <= puntajeMax
          ? n.puntaje
          : null;
      const desc = typeof n.descripcion === "string" ? n.descripcion.trim().slice(0, DESCRIPCION_MAX).trim() : "";
      return { puntaje, puntajeMax, descripcion: desc || null };
    });
  };
  for (const s of secciones) {
    if (s.subsecciones && s.subsecciones.length > 0) s.subsecciones.forEach(hoja);
    else hoja(s);
  }
  return out;
}

/** ¿Cuántas notas con puntaje trae el borrador? (para avisarle al estudiante). */
export function contarNotasEscritas(notas: Record<string, NotaInicial[]>): number {
  return Object.values(notas).reduce((a, ns) => a + ns.filter((n) => n.puntaje !== null).length, 0);
}

type FilaBorrador = { id: string; cantidad: number; subsecciones?: { id: string; cantidad: number }[] };

/**
 * Une el esquema (tal como quedó en el editor) con las notas recuperadas. Cada
 * sección hoja lleva como mucho `cantidad` notas: si el estudiante bajó la
 * cantidad, sobran las del final; si la subió, las nuevas quedan pendientes.
 * Una sección que no venía del borrador (agregada en el editor) va sin notas.
 */
export function adjuntarNotas<T extends FilaBorrador>(
  filas: T[],
  notas: Record<string, NotaInicial[]>,
): (T & { notas?: NotaInicial[] })[] {
  const de = (id: string, cantidad: number) => {
    const ns = notas[id];
    return ns && ns.length > 0 ? ns.slice(0, Math.max(0, cantidad)) : undefined;
  };
  return filas.map((f) => {
    const subs = f.subsecciones ?? [];
    if (subs.length > 0) {
      return { ...f, subsecciones: subs.map((x) => ({ ...x, notas: de(x.id, x.cantidad) })) };
    }
    return { ...f, notas: de(f.id, f.cantidad) };
  });
}

// ---------------------------------------------------------------------------
// Servidor: validar las notas que llegan con el esquema
// ---------------------------------------------------------------------------

/**
 * Valida las notas iniciales de una sección hoja. Ausentes = todas pendientes.
 * Cada puntaje es null o un número finito entre 0 y su `puntajeMax`, que a su
 * vez es mayor que 0 y como mucho `PUNTAJE_MAX_TOPE`. No puede haber más notas
 * que la cantidad de la sección.
 */
export function validarNotasIniciales(
  notas: unknown,
  cantidad: number,
  etiqueta: string,
): { ok: true; notas: NotaInicial[] } | { ok: false; error: string } {
  if (notas === undefined || notas === null) return { ok: true, notas: [] };
  if (!Array.isArray(notas)) return { ok: false, error: `Las notas de "${etiqueta}" no son válidas.` };
  if (notas.length > cantidad) {
    return { ok: false, error: `"${etiqueta}" trae más notas (${notas.length}) que las previstas (${cantidad}).` };
  }
  const out: NotaInicial[] = [];
  for (const n of notas) {
    if (!n || typeof n !== "object") return { ok: false, error: `Las notas de "${etiqueta}" no son válidas.` };
    const { puntaje, puntajeMax, descripcion } = n as Record<string, unknown>;
    if (typeof puntajeMax !== "number" || !Number.isFinite(puntajeMax) || puntajeMax <= 0 || puntajeMax > PUNTAJE_MAX_TOPE) {
      return { ok: false, error: `En "${etiqueta}", el puntaje máximo debe ser mayor que 0 y como mucho ${PUNTAJE_MAX_TOPE}.` };
    }
    if (puntaje !== null && puntaje !== undefined) {
      if (typeof puntaje !== "number" || !Number.isFinite(puntaje) || puntaje < 0 || puntaje > puntajeMax) {
        return { ok: false, error: `En "${etiqueta}", cada puntaje debe estar entre 0 y su máximo.` };
      }
    }
    let desc: string | null = null;
    if (descripcion !== null && descripcion !== undefined) {
      if (typeof descripcion !== "string") return { ok: false, error: `Las notas de "${etiqueta}" no son válidas.` };
      desc = descripcion.trim() || null;
      if (desc && desc.length > DESCRIPCION_MAX) {
        return { ok: false, error: `En "${etiqueta}", el nombre de una evaluación pasa de ${DESCRIPCION_MAX} caracteres.` };
      }
    }
    out.push({ puntaje: typeof puntaje === "number" ? puntaje : null, puntajeMax, descripcion: desc });
  }
  return { ok: true, notas: out };
}

/**
 * Filas de Nota a crear para una sección hoja: `cantidad` notas, rellenando las
 * primeras con las iniciales y dejando el resto pendientes (null) sobre 100.
 */
export function notasParaCrear(cantidad: number, iniciales: NotaInicial[] = []) {
  return Array.from({ length: cantidad }, (_, k) => ({
    orden: k + 1,
    puntaje: iniciales[k]?.puntaje ?? null,
    puntajeMax: iniciales[k]?.puntajeMax ?? 100,
    descripcion: iniciales[k]?.descripcion ?? null,
  }));
}

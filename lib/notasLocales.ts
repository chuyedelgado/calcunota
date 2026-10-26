// Ids y cantidad de las notas que solo viven en el navegador (la calculadora
// pública /calcular, sin cuenta ni base de datos).
//
// El id era `${prefijo}-n1-${Math.round(performance.now())}-0`: al subir de 1 a
// 3 notas, las dos nuevas se creaban en el mismo milisegundo con el mismo
// prefijo y salían con el MISMO id. React las trataba como una sola (avisos de
// keys duplicadas) y editar la segunda cambiaba también la tercera, porque
// editarNota busca por id.

// Misma forma que NotaUI (components/calculadora/tipos.ts), repetida aquí para
// que lib/ no dependa de components/.
export type NotaLocal = {
  id: string;
  orden: number;
  descripcion: string | null;
  puntaje: number | null; // null = pendiente (no es cero)
  puntajeMax: number;
};

let contador = 0;

/**
 * Id único dentro de la pestaña. El contador garantiza que dos ids pedidos en
 * el mismo milisegundo no choquen; la marca de tiempo evita chocar con ids de un
 * borrador guardado en una visita anterior (el contador vuelve a 0 al recargar).
 */
export function idLocal(prefijo: string): string {
  contador += 1;
  return `${prefijo}-${Date.now().toString(36)}-${contador.toString(36)}`;
}

/** Una nota vacía (pendiente) con id único. */
export function notaLocalVacia(prefijo: string, orden: number): NotaLocal {
  return { id: idLocal(`${prefijo}-n${orden}`), orden, descripcion: null, puntaje: null, puntajeMax: 100 };
}

/**
 * Ajusta las notas de una sección a `cantidad`: agrega vacías al final (cada una
 * con su propio id) o quita desde el final, y renumera el orden. Las notas que
 * se conservan mantienen su id, así que lo ya escrito no se mueve de casilla.
 */
export function ajustarCantidadNotas(notas: NotaLocal[], cantidad: number, prefijo: string): NotaLocal[] {
  const out = notas.slice(0, Math.max(0, cantidad));
  while (out.length < cantidad) out.push(notaLocalVacia(prefijo, out.length + 1));
  return out.map((n, k) => (n.orden === k + 1 ? n : { ...n, orden: k + 1 }));
}

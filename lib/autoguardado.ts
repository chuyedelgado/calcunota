// Cola de autoguardado de las notas de la ficha de una materia.
//
// Antes vivía como un Map de timers dentro de CalculadoraMateria y, al
// desmontar, solo hacía clearTimeout: si el estudiante anotaba una nota y salía
// de la ficha en menos de 600 ms, la nota se perdía sin aviso. Aquí la regla es
// la contraria: lo pendiente NUNCA se descarta, se adelanta. Cancelar un timer
// siempre va acompañado de guardar en ese momento.
//
// La cola solo maneja ids. El valor a guardar lo lee `guardar(id)` cuando le
// toca correr, así que siempre manda lo último que hay en pantalla aunque el
// estudiante haya seguido escribiendo mientras esperaba.

export type Autoguardado = {
  /** Guarda dentro de `esperaMs`; cada llamada reinicia la espera de ese id. */
  programar(id: string): void;
  /** Guarda ya, sin esperar (el "Guardar" de la hoja de nota). */
  ahora(id: string): Promise<void>;
  /** Adelanta todo lo programado y espera también lo que ya está en vuelo. */
  vaciar(): Promise<void>;
  /** ¿Queda algo por escribir (programado o en vuelo)? */
  hayPendientes(): boolean;
};

export function crearAutoguardado(
  guardar: (id: string) => Promise<void>,
  esperaMs = 600,
): Autoguardado {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  // Último guardado de cada id. Los de un mismo id se encadenan: si el
  // estudiante corrige mientras el primero sigue en vuelo, el segundo sale
  // después y no lo puede pisar una respuesta que llegue tarde.
  const enVuelo = new Map<string, Promise<void>>();

  function ahora(id: string): Promise<void> {
    const t = timers.get(id);
    if (t !== undefined) clearTimeout(t);
    timers.delete(id);

    const previa = enVuelo.get(id) ?? Promise.resolve();
    // `guardar` informa sus propios errores; aquí se ataja cualquier rechazo
    // para que un fallo no rompa la cadena del siguiente guardado.
    const p = previa.then(() => guardar(id)).catch(() => {});
    enVuelo.set(id, p);
    void p.then(() => {
      if (enVuelo.get(id) === p) enVuelo.delete(id);
    });
    return p;
  }

  return {
    programar(id) {
      const t = timers.get(id);
      if (t !== undefined) clearTimeout(t);
      timers.set(
        id,
        setTimeout(() => {
          void ahora(id);
        }, esperaMs),
      );
    },
    ahora,
    async vaciar() {
      for (const id of [...timers.keys()]) void ahora(id);
      await Promise.all([...enVuelo.values()]);
    },
    hayPendientes() {
      return timers.size > 0 || enVuelo.size > 0;
    },
  };
}

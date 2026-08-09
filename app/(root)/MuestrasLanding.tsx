// Muestras de la interfaz para la landing.
//
// POR QUÉ SON MARCADO Y NO CAPTURAS DE PANTALLA (.png):
// Se pidieron capturas reales de la app. Están construidas con las MISMAS clases
// y tokens que las pantallas de verdad (tarjeta, tarjeta-hero, badge-letra, los
// colores semánticos), así que se ven igual, y además:
//   - se leen nítidas en cualquier pantalla, sin versiones @2x ni peso de imagen;
//   - el texto es texto: se puede seleccionar, lo lee un lector de pantalla y lo
//     indexa un buscador;
//   - si mañana cambia el sistema de diseño, cambian con él en vez de quedarse
//     como una foto vieja de la app.
// Si en algún momento se prefieren PNG de verdad, estos componentes son
// exactamente lo que habría que fotografiar.
//
// TODOS LOS DATOS SON INVENTADOS. Aquí no entra el expediente de nadie.

const CHROME =
  "rounded-2xl bg-crema border border-hairline p-3 sm:p-4 shadow-[0_12px_30px_-14px_rgba(42,36,31,0.26)]";

/** Marco tenue que hace leer el bloque como "una pantalla de la app". */
function Marco({ children, etiqueta }: { children: React.ReactNode; etiqueta: string }) {
  return (
    <div className={CHROME} role="img" aria-label={etiqueta}>
      {/* Decorativo: sugiere la barra de una pantalla sin imitar un navegador. */}
      <div className="flex gap-1.5 mb-3 px-1" aria-hidden>
        <span className="w-2 h-2 rounded-full bg-borde" />
        <span className="w-2 h-2 rounded-full bg-borde" />
        <span className="w-2 h-2 rounded-full bg-borde" />
      </div>
      <div aria-hidden>{children}</div>
    </div>
  );
}

/** Calculadora con objetivo B: el número grande es la nota que hace falta. */
export function MuestraProyeccion() {
  return (
    <Marco etiqueta="Pantalla de la calculadora: con objetivo B en Cálculo II, hacen falta 78 puntos en el examen final. Llevas 71.4 y queda por evaluar el 40% de la nota.">
      <div className="tarjeta-hero p-5">
        <p className="text-[11px] uppercase tracking-wide font-bold !text-black-300">
          Cálculo II · objetivo B
        </p>
        <div className="mt-3 flex items-baseline gap-2">
          {/* El número protagonista va en casi-negro: es un DATO. La ciruela se
              reserva para lo interactivo. */}
          <span className="text-[52px] leading-none font-extrabold text-tinta tabular-nums">78</span>
          <span className="text-16-medium !text-black-300">en el examen final</span>
        </div>
        <div className="mt-4 h-2 rounded-full bg-crema overflow-hidden" aria-hidden>
          <div className="h-full w-[60%] bg-primary/70 rounded-full" />
        </div>
        <div className="mt-2 flex items-center justify-between text-14-normal !text-black-300 tabular-nums">
          <span>Llevas 71.4</span>
          <span>Falta el 40%</span>
        </div>
        <p className="mt-4 inline-flex items-center gap-1.5 text-14-normal font-semibold !text-verde-fuerte bg-verde-suave rounded-full px-3 py-1">
          Alcanzable
        </p>
      </div>
    </Marco>
  );
}

/** Optimizador: cuánto sube el índice repetir cada materia. */
export function MuestraRepeticiones() {
  const filas = [
    { materia: "Cálculo I", letra: "D", clase: "badge-letra--d", sube: "+0.12", nota: "la D se borra" },
    { materia: "Física II", letra: "F", clase: "badge-letra--f", sube: "+0.04", nota: "la F se mantiene" },
  ];
  return (
    <Marco etiqueta="Pantalla del optimizador de repeticiones: repetir Cálculo I, aprobada con D, sube el índice 0.12 porque la D anterior se borra del cálculo. Repetir Física II, reprobada con F, lo sube 0.04 porque la F se mantiene.">
      <div className="tarjeta p-5">
        <p className="text-[11px] uppercase tracking-wide font-bold !text-black-300 mb-3">
          Qué te conviene repetir
        </p>
        <ul className="space-y-3 list-none p-0">
          {filas.map((f) => (
            <li key={f.materia} className="flex items-center gap-3">
              <span className={`badge-letra ${f.clase} w-9 h-9 text-16-medium shrink-0`}>{f.letra}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-16-medium font-semibold text-tinta truncate">{f.materia}</span>
                <span className="block text-14-normal !text-black-300">{f.nota}</span>
              </span>
              <span className="text-20-medium font-extrabold text-tinta tabular-nums shrink-0">{f.sube}</span>
            </li>
          ))}
        </ul>
        <p className="text-14-normal !text-black-300 mt-4 pt-3 border-t border-hairline leading-relaxed">
          Repetir una D rinde unas 3 veces más que repetir una F.
        </p>
      </div>
    </Marco>
  );
}

/** Aviso de graduación: aprobada con D en una materia fundamental. */
export function MuestraFundamental() {
  return (
    <Marco etiqueta="Aviso en la ficha de la materia: Programación I es fundamental y fue aprobada con D. Avanzas a las materias que dependen de ella, pero con D en una fundamental no puedes graduarte. Necesitas al menos C, 71 puntos.">
      <div className="tarjeta bg-ambar-suave border-ambar-fuerte/30 p-5">
        <div className="flex items-start gap-3">
          <span className="badge-letra badge-letra--d w-9 h-9 text-16-medium shrink-0">D</span>
          <div className="min-w-0">
            <p className="text-16-medium font-bold text-tinta">Programación I · fundamental</p>
            <p className="text-14-normal !text-ambar-fuerte font-semibold mt-1">
              Avanzas, pero no te gradúas
            </p>
          </div>
        </div>
        <p className="text-14-normal text-tinta mt-4 leading-relaxed">
          Puedes cursar las materias que dependen de ella, pero con D en una fundamental no cumples el
          requisito de graduación.
        </p>
        <p className="mt-4 inline-flex items-center gap-1.5 text-14-normal font-semibold text-tinta bg-superficie border border-borde rounded-full px-3 py-1 tabular-nums">
          Necesitas C · 71
        </p>
      </div>
    </Marco>
  );
}

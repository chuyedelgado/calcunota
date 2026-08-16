"use client";

import { useEffect, useId, useState } from "react";
import { ChevronDown, Laptop, Smartphone } from "lucide-react";

/**
 * Guía paso a paso para conseguir el PDF del Historial de Notas.
 *
 * POR QUÉ EXISTE. La app entera depende de que el estudiante consiga ese PDF, y
 * hasta ahora la pantalla lo despachaba con una línea ("Historial de Notas →
 * Imprimir → Guardar como PDF"). El primer usuario de prueba se atascó ahí: el
 * portal no tiene botón de descargar, así que hay que IMPRIMIR a PDF, y eso no
 * se le ocurre a nadie que no lo haya hecho antes. Es el primer escalón del
 * producto y era el más resbaladizo.
 *
 * POR QUÉ PLEGABLE Y NO UNA PÁGINA APARTE. Quien ya sabe conseguirlo no debería
 * tener que pasar por encima de veinte líneas de instrucciones, y quien no sabe
 * no debería perder la pantalla de subida para leerlas: si se va a otra ruta,
 * vuelve y ha perdido el archivo que había elegido. Se abre y se cierra aquí.
 *
 * POR QUÉ PESTAÑAS Y NO LAS DOS LISTAS SEGUIDAS. Los pasos del teléfono y los de
 * la computadora no se parecen en nada (compartir → imprimir → compartir otra
 * vez, contra menú → imprimir → destino), y verlos mezclados es justo lo que
 * hace que alguien siga los pasos del aparato equivocado.
 */

type Aparato = "computadora" | "telefono";

const PASOS: Record<Aparato, { navegador: string; pasos: string[]; nota: string }> = {
  computadora: {
    navegador: "Chrome",
    pasos: [
      "Entra al portal de matrícula de tu universidad.",
      "En el menú lateral, ve a Historial → Notas.",
      // Sin el glifo ⋮: Work Sans no lo trae y el navegador lo sustituye por
      // algo que parece una errata. Descrito con palabras se entiende igual.
      "Abre el menú del navegador —los tres puntos de la esquina— y elige Imprimir.",
      "En «Destino» elige Guardar como PDF y pulsa Guardar.",
    ],
    nota: "En Firefox o Edge es igual: el menú cambia de sitio, pero el destino «Guardar como PDF» está en todos.",
  },
  telefono: {
    navegador: "Safari",
    pasos: [
      "Entra al portal y ve a Historial → Notas.",
      "Toca el botón de compartir (el cuadrado con la flecha hacia arriba).",
      "Elige Imprimir.",
      "En la vista previa que aparece, vuelve a tocar compartir.",
      "Elige Guardar en Archivos y guárdalo donde lo encuentres.",
    ],
    nota: "En Android con Chrome: menú de los tres puntos → Compartir → Imprimir → «Guardar como PDF».",
  },
};

// Etiquetas de una palabra: en dos pestañas repartidas a 375px, "En la
// computadora" se parte en dos líneas y la segunda se sale del borde. El icono
// ya dice de qué aparato se habla.
const ETIQUETA: Record<Aparato, { texto: string; Icono: typeof Laptop }> = {
  computadora: { texto: "Computadora", Icono: Laptop },
  telefono: { texto: "Teléfono", Icono: Smartphone },
};

export default function GuiaDescargaHistorial({
  abiertaPorDefecto = false,
}: {
  /** Abierta para quien no ha importado nunca; plegada para quien repite. */
  abiertaPorDefecto?: boolean;
}) {
  const [abierta, setAbierta] = useState(abiertaPorDefecto);
  const [aparato, setAparato] = useState<Aparato>("computadora");
  const id = useId();

  // Quien entra desde el teléfono ve primero los pasos del teléfono. Va en un
  // efecto y no en el estado inicial a propósito: el servidor no sabe con qué
  // aparato se está mirando, y decidirlo al renderizar rompería la hidratación.
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) setAparato("telefono");
  }, []);

  const { navegador, pasos, nota } = PASOS[aparato];

  return (
    <div className="tarjeta bg-crema overflow-hidden">
      <button
        type="button"
        onClick={() => setAbierta((v) => !v)}
        aria-expanded={abierta}
        aria-controls={id}
        className="w-full flex items-center justify-between gap-3 text-left px-4 py-3 min-h-[44px] hover:bg-black/[0.03] transition-colors"
      >
        <span className="min-w-0">
          <span className="block text-16-medium font-semibold text-tinta">
            ¿Cómo consigo el PDF?
          </span>
          <span className="block text-14-normal !text-black-300">
            El portal no tiene botón de descargar: hay que imprimirlo a PDF.
          </span>
        </span>
        <ChevronDown
          size={20}
          className={`shrink-0 !text-primary-ink transition-transform duration-200 ${
            abierta ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>

      {abierta && (
        <div id={id} className="px-4 pb-4 pt-1">
          {/* Selector de aparato */}
          <div role="tablist" aria-label="Aparato" className="flex gap-2 mb-4">
            {(Object.keys(ETIQUETA) as Aparato[]).map((a) => {
              const { texto, Icono } = ETIQUETA[a];
              const activa = a === aparato;
              return (
                <button
                  key={a}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  onClick={() => setAparato(a)}
                  className={`flex-1 min-w-0 min-h-[44px] px-2 sm:px-3 rounded-xl border-2 text-14-normal font-semibold
                    inline-flex items-center justify-center gap-2 text-center transition-colors ${
                      activa
                        ? "border-primary bg-primary-100 !text-primary-ink"
                        : "border-borde bg-superficie !text-black-300 hover:border-primary/40"
                    }`}
                >
                  {/* El icono se esconde en pantalla estrecha: con él, la mitad
                      de 375px no da para "Computadora" y la palabra se sale.
                      La etiqueta sola se entiende; el icono es refuerzo. */}
                  <Icono size={16} strokeWidth={2.5} className="shrink-0 hidden xs:block" aria-hidden />
                  <span className="min-w-0">{texto}</span>
                </button>
              );
            })}
          </div>

          <p className="text-14-normal !text-black-300 mb-3">
            Pasos para <strong className="font-semibold text-tinta">{navegador}</strong>.
          </p>

          {/* La numeración aquí SÍ significa algo: es un orden que hay que
              seguir, no una lista adornada. */}
          <ol className="space-y-2.5">
            {pasos.map((paso, i) => (
              <li key={paso} className="flex gap-3">
                <span
                  className="shrink-0 w-7 h-7 rounded-full bg-primary !text-white text-14-normal font-bold
                             inline-flex items-center justify-center tabular-nums"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="text-14-normal !text-tinta leading-relaxed pt-0.5">{paso}</span>
              </li>
            ))}
          </ol>

          <p className="text-14-normal !text-black-300 mt-4 pt-3 border-t border-hairline">
            {nota}
          </p>
        </div>
      )}
    </div>
  );
}

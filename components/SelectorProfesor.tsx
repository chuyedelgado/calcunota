"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { buscar } from "@/lib/texto";
import { nombresCortosDeCatalogo } from "@/lib/profesor";
import type { ProfesorOpcion } from "@/lib/catalogoProfesores";

/**
 * Elegir profesor: se escribe para filtrar, pero se ELIGE de la lista.
 *
 * POR QUÉ NO HAY CAMPO LIBRE. `Profesor` es un catálogo COMPARTIDO: el nombre
 * que escribe uno lo ven todos los estudiantes de la universidad, y hasta la
 * calculadora pública, que no pide sesión. Un usuario metió nombres ficticios y
 * obscenos y desde la app no había forma de deshacerlo. Validar la forma del
 * nombre no sirve —un insulto bien escrito pasa cualquier expresión regular—;
 * lo que había que quitar era la capacidad de dar de alta filas.
 *
 * SIN PROFESOR ES UNA RESPUESTA VÁLIDA, y por eso está en la lista como una
 * opción más y no escondida. El catálogo oficial va a tardar en estar completo,
 * y bloquear el alta de una materia porque falte un profesor sería peor que el
 * problema que se está arreglando. El campo era opcional antes y lo sigue siendo.
 *
 * El componente solo rellena un campo oculto con el id. El servidor comprueba
 * que ese id exista, sea de su universidad y esté verificado
 * (lib/catalogoProfesores.ts): un cliente que mienta no consigue nada.
 */

/** Cuántas opciones se pintan a la vez. Ver `visibles` más abajo. */
const TOPE_VISIBLE = 40;

export default function SelectorProfesor({
  profesores,
  name = "profesorId",
  valorInicial = "",
  etiqueta = "Profesor",
  onCambio,
}: {
  profesores: ProfesorOpcion[];
  /** Nombre del campo oculto que se envía al formulario. */
  name?: string;
  valorInicial?: string;
  etiqueta?: string;
  /** Para formularios que no envían con FormData sino con estado. */
  onCambio?: (profesorId: string) => void;
}) {
  const [elegido, setElegido] = useState(valorInicial);
  const [consulta, setConsulta] = useState("");
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  const campoBusqueda = useRef<HTMLInputElement>(null);

  // Los nombres cortos se calculan UNA vez para todo el catálogo, no por fila:
  // detectar que dos docentes chocan exige verlos a todos juntos.
  const cortos = useMemo(() => nombresCortosDeCatalogo(profesores), [profesores]);
  const corto = (p: ProfesorOpcion) => cortos.get(p.id) ?? p.nombre;

  const seleccionado = profesores.find((p) => p.id === elegido) ?? null;

  // Se busca sobre el nombre COMPLETO aunque se muestre el corto: así el
  // apellido materno también encuentra ("murillo" saca a Aldo Afranchi).
  const resultados = useMemo(
    () => buscar(profesores, consulta, (p) => p.nombre),
    [profesores, consulta],
  );

  // Con dos facultades ya son >200 docentes, y pintarlos todos hace que abrir el
  // desplegable se note en el teléfono. Se pinta un tope y se invita a escribir;
  // el buscador es el que hace el trabajo, no el desplazamiento.
  const visibles = resultados.slice(0, TOPE_VISIBLE);
  const ocultos = resultados.length - visibles.length;

  function cerrar() {
    setAbierto(false);
    setConsulta("");
  }

  function elegir(profesorId: string) {
    setElegido(profesorId);
    setAbierto(false);
    setConsulta("");
    onCambio?.(profesorId);
  }

  // Al abrir, el foco va al buscador: es lo que se quiere hacer a continuación.
  useEffect(() => {
    if (abierto) campoBusqueda.current?.focus();
  }, [abierto]);

  const vacio = profesores.length === 0;

  return (
    <div
      ref={caja}
      // SE CIERRA AL SALIR DEL CAMPO. Antes se quedaba abierto ocupando media
      // pantalla mientras el estudiante rellenaba lo de abajo.
      //
      // Se escucha `focusout` en el CONTENEDOR y se mira `relatedTarget`, no un
      // `blur` del buscador: moverse dentro del propio desplegable no es salir.
      // Y las opciones llevan `onMouseDown` con preventDefault para no robar el
      // foco, porque en Safari de iOS un <button> no siempre lo recibe al
      // tocarlo: `relatedTarget` llegaría en null, esto cerraría la lista y el
      // clic se perdería justo al elegir.
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) cerrar();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && abierto) {
          e.stopPropagation();
          cerrar();
        }
      }}
    >
      <input type="hidden" name={name} value={elegido} />
      <p className="block text-16-medium font-semibold mb-2">
        {etiqueta} <span className="!text-black-300 font-normal">(opcional)</span>
      </p>

      {!abierto && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-expanded={false}
          aria-controls={id}
          className="w-full text-left min-h-[44px] px-4 py-3 rounded-xl border border-borde bg-superficie
                     hover:border-primary/50 transition-colors flex items-center justify-between gap-3"
        >
          <span className={`min-w-0 ${seleccionado ? "text-tinta" : "!text-black-300"}`}>
            {seleccionado ? corto(seleccionado) : "Sin profesor"}
          </span>
          <span className="shrink-0 text-14-normal font-semibold !text-primary-ink">
            {seleccionado ? "Cambiar" : "Elegir"}
          </span>
        </button>
      )}

      {abierto && (
        <div id={id}>
          {/* Con el catálogo aún corto, decirlo evita que el estudiante crea que
              la app está rota por no encontrar a su profesor. */}
          {vacio ? (
            <p className="text-14-normal !text-black-300 rounded-xl border border-borde bg-crema p-3">
              Todavía no hay profesores cargados para tu universidad. Deja la materia sin profesor;
              podrás asignarlo cuando esté el listado.
            </p>
          ) : (
            <>
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 !text-black-300 pointer-events-none"
                  aria-hidden
                />
                <input
                  ref={campoBusqueda}
                  type="search"
                  value={consulta}
                  onChange={(e) => setConsulta(e.target.value)}
                  placeholder="Escribe el apellido…"
                  aria-label="Buscar profesor"
                  autoComplete="off"
                  className="w-full border border-borde rounded-lg pl-10 pr-11 py-3 bg-superficie text-tinta
                             focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60"
                />
                <button
                  type="button"
                  onClick={cerrar}
                  aria-label="Cerrar la lista"
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center
                             justify-center rounded-lg !text-black-300 hover:!text-tinta transition-colors"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>

              <div className="tarjeta mt-2 max-h-64 overflow-y-auto divide-y divide-hairline">
                {/* "Sin profesor" va PRIMERO y siempre visible: es una respuesta
                    legítima, no un descarte. */}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => elegir("")}
                  aria-pressed={!elegido}
                  className={`w-full text-left px-4 py-3 min-h-[44px] transition-colors ${
                    !elegido ? "bg-primary-100" : "hover:bg-crema"
                  }`}
                >
                  <span className="text-16-medium !text-black-300 inline-flex items-center gap-2">
                    {!elegido && <Check size={16} strokeWidth={3} className="!text-primary-ink" aria-hidden />}
                    Sin profesor
                  </span>
                </button>

                {visibles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => elegir(p.id)}
                    aria-pressed={p.id === elegido}
                    className={`w-full text-left px-4 py-3 min-h-[44px] transition-colors ${
                      p.id === elegido ? "bg-primary-100" : "hover:bg-crema"
                    }`}
                  >
                    <span className="text-16-medium text-tinta inline-flex items-center gap-2">
                      {p.id === elegido && (
                        <Check size={16} strokeWidth={3} className="!text-primary-ink" aria-hidden />
                      )}
                      {corto(p)}
                    </span>
                  </button>
                ))}

                {ocultos > 0 && (
                  <p className="text-14-normal !text-black-300 px-4 py-3 bg-crema">
                    y {ocultos} más. Escribe el apellido para encontrarlo antes.
                  </p>
                )}

                {resultados.length === 0 && consulta.trim() && (
                  <p className="text-14-normal !text-black-300 px-4 py-3">
                    Ningún profesor coincide con «{consulta}». Si el tuyo no está, deja la materia sin
                    profesor.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

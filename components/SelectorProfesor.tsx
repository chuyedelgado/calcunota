"use client";

import { useId, useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { buscar } from "@/lib/texto";
import { nombreCortoProfesor } from "@/lib/profesor";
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

  const seleccionado = profesores.find((p) => p.id === elegido) ?? null;

  const resultados = useMemo(
    () => buscar(profesores, consulta, (p) => p.nombre),
    [profesores, consulta],
  );

  function elegir(profesorId: string) {
    setElegido(profesorId);
    setAbierto(false);
    setConsulta("");
    onCambio?.(profesorId);
  }

  const vacio = profesores.length === 0;

  return (
    <div>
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
            {seleccionado ? nombreCortoProfesor(seleccionado.nombre) : "Sin profesor"}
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
                  type="search"
                  value={consulta}
                  onChange={(e) => setConsulta(e.target.value)}
                  placeholder="Escribe para filtrar…"
                  aria-label="Buscar profesor"
                  autoComplete="off"
                  className="w-full border border-borde rounded-lg pl-10 pr-4 py-3 bg-superficie text-tinta
                             focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60"
                />
              </div>

              <div className="tarjeta mt-2 max-h-64 overflow-y-auto divide-y divide-hairline">
                {/* "Sin profesor" va PRIMERO y siempre visible: es una respuesta
                    legítima, no un descarte. */}
                <button
                  type="button"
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

                {resultados.map((p) => (
                  <button
                    key={p.id}
                    type="button"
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
                      {/* Se muestra corto; la BÚSQUEDA sigue mirando el nombre
                          completo, así que el apellido materno también encuentra. */}
                      {nombreCortoProfesor(p.nombre)}
                    </span>
                  </button>
                ))}

                {resultados.length === 0 && consulta.trim() && (
                  <p className="text-14-normal !text-black-300 px-4 py-3">
                    Ningún profesor coincide con «{consulta}». Si el tuyo no está, deja la materia sin
                    profesor.
                  </p>
                )}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setAbierto(false);
              setConsulta("");
            }}
            className="mt-2 min-h-[44px] px-3.5 rounded-xl border border-hairline text-14-normal font-semibold !text-tinta hover:border-primary/40 transition-colors"
          >
            Cerrar
          </button>
        </div>
      )}
    </div>
  );
}

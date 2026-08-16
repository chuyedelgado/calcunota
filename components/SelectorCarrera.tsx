"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { planDeReferencia, resaltarDiferencias } from "@/lib/carreras";
import { buscar } from "@/lib/texto";
import type { PlanOpcion } from "@/lib/planes";

/**
 * Elegir carrera: buscador + lista agrupada por facultad.
 *
 * QUÉ SUSTITUYE Y POR QUÉ. Antes eran dos listas desplegables en cascada:
 * primero la facultad, y solo entonces se abría la de carreras. Dos problemas
 * reales, no teóricos:
 *
 * 1. OBLIGABA A ACERTAR LA FACULTAD PRIMERO. Mucha gente sabe cómo se llama su
 *    carrera y no a qué facultad pertenece. Con la cascada, equivocarse ahí
 *    esconde la carrera correcta y no hay ninguna pista de por qué no aparece.
 *
 * 2. UNA LISTA NATIVA EN EL TELÉFONO RECORTA POR LA DERECHA, que es justo donde
 *    está la diferencia entre "Ingeniería de Sistemas de Información" e
 *    "Ingeniería de Sistemas de Información Gerencial".
 *
 * Ahora se escribe el nombre y se ven TODAS las candidatas juntas, con la
 * facultad como encabezado y en negrita lo que separa a cada una de sus
 * parecidas. Ver las tres seguidas es lo que hace visible la diferencia.
 *
 * Los créditos y el número de materias van en cada fila porque son el segundo
 * criterio de reconocimiento cuando el nombre no basta — y el único cuando dos
 * filas del catálogo tienen el nombre casi idéntico.
 *
 * SEGURIDAD: este componente solo rellena dos campos ocultos. Las acciones de
 * servidor vuelven a comprobar que el plan pertenece a la carrera y la carrera
 * a la facultad, así que un cliente que mienta no consigue nada.
 */

export type CarreraDeFacultad = {
  id: string;
  nombre: string;
  grado: string;
  planes: PlanOpcion[];
};

export type FacultadConCarreras = {
  id: string;
  nombre: string;
  carreras: CarreraDeFacultad[];
};

const GRADO_LABEL: Record<string, string> = {
  TECNICO: "Técnico",
  LICENCIATURA: "Licenciatura",
  INGENIERIA: "Ingeniería",
  MAESTRIA: "Maestría",
  DOCTORADO: "Doctorado",
};

type Fila = CarreraDeFacultad & {
  facultadId: string;
  facultadNombre: string;
  resaltada: boolean[];
};

/** Nombre con en negrita las palabras que lo separan de sus parecidos. */
function NombreResaltado({ nombre, resaltada }: { nombre: string; resaltada: boolean[] }) {
  return (
    <>
      {nombre.split(/\s+/).map((palabra, i) => (
        <span key={`${palabra}-${i}`} className={resaltada[i] ? "font-bold !text-primary-ink" : ""}>
          {palabra}
          {i < resaltada.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}

/** Línea de datos de una carrera: grado, créditos y materias del plan vigente. */
function DatosCarrera({ carrera }: { carrera: CarreraDeFacultad }) {
  const plan = planDeReferencia(carrera.planes);
  const grado = GRADO_LABEL[carrera.grado] ?? carrera.grado;
  const varios = carrera.planes.length > 1;
  return (
    <span className="block text-14-normal !text-black-300 mt-0.5">
      {grado}
      {/* Si no hay plan NO se inventa un número: se dice que falta. */}
      {plan ? (
        <>
          {" · "}
          <span className="tabular-nums">{plan.totalCreditos}</span> créditos ·{" "}
          <span className="tabular-nums">{plan.materias}</span> materias
          {varios && ` · ${carrera.planes.length} planes`}
        </>
      ) : (
        " · sin plan cargado"
      )}
    </span>
  );
}

export default function SelectorCarrera({
  facultades,
  carreraIdInicial = "",
  onCambio,
}: {
  facultades: FacultadConCarreras[];
  carreraIdInicial?: string;
  /** Avisa al formulario para que reinicie el plan al cambiar de carrera. */
  onCambio?: (carreraId: string, facultadId: string) => void;
}) {
  const [carreraId, setCarreraId] = useState(carreraIdInicial);
  const [consulta, setConsulta] = useState("");
  const [eligiendo, setEligiendo] = useState(!carreraIdInicial);

  // Se aplana el árbol: la carrera se busca en el catálogo entero, no dentro de
  // una facultad. "Ingeniería Eléctrica" y "Sistemas Eléctricos y
  // Automatización" están en facultades distintas y se confunden igual.
  const todas = useMemo(
    () =>
      facultades.flatMap((f) =>
        f.carreras.map((c) => ({ ...c, facultadId: f.id, facultadNombre: f.nombre })),
      ),
    [facultades],
  );

  const seleccionada = todas.find((c) => c.id === carreraId) ?? null;

  // Búsqueda tolerante a tildes y a términos sueltos (lib/texto). Se busca
  // también por facultad: quien la sabe la usa para acotar.
  //
  // EL RESALTADO SE CALCULA SOBRE LO FILTRADO, no sobre el catálogo entero, y
  // la diferencia se ve: al escribir "software" quedan tres carreras y la
  // palabra "Software" la comparten las tres, así que no distingue nada y no se
  // marca. Calculándolo sobre las 62, en cambio, "Software" sí las separaba de
  // "Ingeniería de Sistemas de Información" —cierto, pero invisible— y salía en
  // negrita en las tres a la vez, que es ruido justo donde hay que mirar. Se
  // resalta contra lo que el estudiante tiene delante, que es lo que compara.
  const resultados: Fila[] = useMemo(
    () => resaltarDiferencias(buscar(todas, consulta, (c) => c.nombre, (c) => c.facultadNombre)),
    [todas, consulta],
  );

  // Agrupadas por facultad, en el orden en que llegan (ya alfabético), y
  // alfabéticas dentro de cada grupo.
  const grupos = useMemo(() => {
    const mapa = new Map<string, { nombre: string; carreras: Fila[] }>();
    for (const c of resultados) {
      if (!mapa.has(c.facultadId)) mapa.set(c.facultadId, { nombre: c.facultadNombre, carreras: [] });
      mapa.get(c.facultadId)!.carreras.push(c);
    }
    for (const g of mapa.values()) {
      g.carreras.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    }
    return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [resultados]);

  function elegir(c: Fila) {
    setCarreraId(c.id);
    setEligiendo(false);
    setConsulta("");
    onCambio?.(c.id, c.facultadId);
  }

  return (
    <div>
      <input type="hidden" name="carreraId" value={seleccionada?.id ?? ""} />
      <input type="hidden" name="facultadId" value={seleccionada?.facultadId ?? ""} />

      <p className="block text-16-medium font-semibold mb-2">Tu carrera</p>

      {/* Elegida: se enseña completa, con su facultad y sus cifras, para que
          pueda comprobarla de un vistazo antes de guardar. */}
      {seleccionada && !eligiendo && (
        <div className="tarjeta p-4 flex items-start gap-3">
          <span className="shrink-0 w-7 h-7 rounded-full bg-verde-suave inline-flex items-center justify-center mt-0.5">
            <Check size={16} strokeWidth={3} className="!text-verde-fuerte" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-16-medium font-semibold text-tinta">
              {seleccionada.nombre}
            </span>
            <DatosCarrera carrera={seleccionada} />
            <span className="block text-14-normal !text-black-300 mt-1">
              {seleccionada.facultadNombre}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setEligiendo(true)}
            className="shrink-0 min-h-[44px] px-3.5 rounded-xl bg-primary-100 text-14-normal font-semibold !text-primary-ink hover:bg-primary/15 transition-colors"
          >
            Cambiar
          </button>
        </div>
      )}

      {eligiendo && (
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
              placeholder="Escribe tu carrera o tu facultad…"
              aria-label="Buscar carrera"
              autoComplete="off"
              className="w-full border border-borde rounded-lg pl-10 pr-4 py-3 bg-superficie text-tinta
                         focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60"
            />
          </div>

          <p className="text-14-normal !text-black-300 mt-2">
            En negrita, lo que diferencia a las carreras de nombre parecido.
          </p>

          <div className="tarjeta mt-2 max-h-[22rem] overflow-y-auto divide-y divide-hairline">
            {grupos.length === 0 && (
              <p className="text-14-normal !text-black-300 p-4">
                Ninguna carrera coincide con «{consulta}». Prueba con una palabra suelta.
              </p>
            )}
            {grupos.map((g) => (
              <div key={g.nombre}>
                <p className="sticky top-0 bg-crema px-4 py-2 text-[12px] uppercase tracking-[0.10em] font-bold !text-black-300">
                  {g.nombre}
                </p>
                <ul className="divide-y divide-hairline">
                  {g.carreras.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => elegir(c)}
                        aria-pressed={c.id === carreraId}
                        className={`w-full text-left px-4 py-3 min-h-[44px] transition-colors ${
                          c.id === carreraId
                            ? "bg-primary-100 ring-2 ring-inset ring-primary/50"
                            : "hover:bg-crema"
                        }`}
                      >
                        <span className="block text-16-medium text-tinta">
                          <NombreResaltado nombre={c.nombre} resaltada={c.resaltada} />
                        </span>
                        <DatosCarrera carrera={c} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {seleccionada && (
            <button
              type="button"
              onClick={() => {
                setEligiendo(false);
                setConsulta("");
              }}
              className="mt-3 min-h-[44px] px-3.5 rounded-xl border border-hairline text-14-normal font-semibold !text-tinta hover:border-primary/40 transition-colors"
            >
              Cancelar y dejar la que tengo
            </button>
          )}
        </>
      )}
    </div>
  );
}

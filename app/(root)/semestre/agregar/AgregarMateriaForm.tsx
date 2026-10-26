"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import SelectorProfesor from "@/components/SelectorProfesor";
import type { ProfesorOpcion } from "@/lib/catalogoProfesores";
import { esCalificable, nombrePeriodo, validarSecciones, type TipoPeriodo } from "@/lib/calculos";
import { crearCurso, type EstadoCrearCurso } from "../actions";
import { nombreTipoPeriodo } from "../periodo";
import {
  CLAVE_MATERIA_PUBLICA,
  borradorAEval,
  esGrupo,
  seccionesUIaBorrador,
  type BorradorSeccion,
  type SeccionUI,
} from "@/components/calculadora/tipos";
import EditorSecciones from "@/components/calculadora/EditorSecciones";
import {
  adjuntarNotas,
  contarNotasEscritas,
  materiaDelBorrador,
  nombreDelBorrador,
  notasDelBorrador,
  type NotaInicial,
} from "@/lib/borradorPublico";
import SelectorMateria from "./SelectorMateria";

export type MateriaOpcion = {
  id: string; // MateriaPlan.id
  codigo: string;
  nombre: string;
  creditos: number;
  fundamental: boolean;
  anioSugerido: number | null;
  periodoSugerido: string | null;
  estado: "aprobada" | "en_curso" | "pendiente";
  faltanPrereqs: string[]; // códigos de prerequisitos no aprobados
};

// Plantilla inicial sugerida (árbol de secciones para el editor).
const PLANTILLA: BorradorSeccion[] = [
  { id: "s1", nombre: "Parciales", porcentaje: 40, cantidad: 2 },
  { id: "s2", nombre: "Talleres", porcentaje: 30, cantidad: 3 },
  { id: "s3", nombre: "Examen final", porcentaje: 30, cantidad: 1 },
];


export default function AgregarMateriaForm({
  materias,
  profesores,
  anio,
  tipo,
  bloqueSugerido = null,
  recuperar = false,
}: {
  materias: MateriaOpcion[];
  profesores: ProfesorOpcion[];
  anio: number;
  tipo: TipoPeriodo;
  bloqueSugerido?: string | null;
  recuperar?: boolean;
}) {
  const [estado, formAction, pendiente] = useActionState<EstadoCrearCurso, FormData>(
    crearCurso,
    {},
  );

  const [materiaPlanId, setMateriaPlanId] = useState("");
  const [secciones, setSecciones] = useState<BorradorSeccion[]>(PLANTILLA);
  // Lo recuperado de la calculadora pública: las notas por sección (el editor
  // solo maneja la estructura) y cómo llamó el visitante a la materia.
  const [recuperado, setRecuperado] = useState<{
    notas: Record<string, NotaInicial[]>;
    materia: string;
    encontrada: boolean;
  } | null>(null);

  // Recuperación: precarga lo que el visitante armó sin cuenta (guardado en
  // localStorage por la calculadora pública): el esquema con su laboratorio, las
  // notas que ya escribió y la materia, preseleccionada si está en el plan.
  // El borrador NO se borra aquí: lo borra /semestre cuando crearCurso salió
  // bien (?recuperado=1). Si el guardado falla, sigue disponible.
  // Una sola vez: si el servidor re-renderiza con otra lista de materias, no se
  // pisa lo que el estudiante ya cambió en el editor.
  const leido = useRef(false);
  useEffect(() => {
    const descartarBorrador = () => {
      try {
        window.localStorage.removeItem(CLAVE_MATERIA_PUBLICA);
      } catch {
        /* localStorage no disponible */
      }
    };
    if (!recuperar || leido.current) return;
    leido.current = true;
    try {
      const raw = window.localStorage.getItem(CLAVE_MATERIA_PUBLICA);
      if (!raw) return;
      let g: { contexto?: { materia?: unknown }; secciones?: SeccionUI[] };
      try {
        g = JSON.parse(raw);
      } catch {
        descartarBorrador();
        return;
      }
      // Un borrador ilegible o sin secciones no se puede recuperar nunca: se
      // borra, o el aviso de /semestre ofrecería "Recuperarla" para siempre.
      if (!g || !Array.isArray(g.secciones) || g.secciones.length === 0) {
        descartarBorrador();
        return;
      }
      setSecciones(seccionesUIaBorrador(g.secciones));
      const texto = typeof g.contexto?.materia === "string" ? g.contexto.materia : "";
      const id = materiaDelBorrador(texto, materias);
      if (id) setMateriaPlanId(id);
      setRecuperado({ notas: notasDelBorrador(g.secciones), materia: nombreDelBorrador(texto), encontrada: !!id });
    } catch {
      /* localStorage no disponible o borrador ilegible: se arranca de cero */
    }
  }, [recuperar, materias]);

  const notasEscritas = recuperado ? contarNotasEscritas(recuperado.notas) : 0;

  const materia = materias.find((m) => m.id === materiaPlanId);
  const calificable = materia ? esCalificable(materia.creditos) : false;

  // Posición curricular dentro del plan (no una fecha del calendario):
  // combina el año y el periodo sugeridos del plan → "Año 2 · 1er semestre".
  const posicionCurricular = materia
    ? [
        materia.anioSugerido ? `Año ${materia.anioSugerido}` : null,
        materia.periodoSugerido ? nombreTipoPeriodo(materia.periodoSugerido as TipoPeriodo) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  const validacion = validarSecciones(borradorAEval(secciones));
  const estructuraOk =
    secciones.length > 0 &&
    secciones.every((s) =>
      s.nombre.trim() && s.porcentaje > 0 &&
      (esGrupo(s)
        ? (s.subsecciones ?? []).every((x) => x.nombre.trim() && x.porcentaje > 0 && x.cantidad >= 1)
        : Number.isInteger(s.cantidad) && s.cantidad >= 1),
    );
  const bloquearEnvio =
    !materia || pendiente || (calificable && (!validacion.valido || !estructuraOk));

  return (
    <form
      action={formAction}
      className="max-w-2xl mx-auto tarjeta p-6 sm:p-8 space-y-6"
    >
      {/* Periodo destino (fijado desde /semestre) */}
      <input type="hidden" name="anio" value={anio} />
      <input type="hidden" name="tipo" value={tipo} />
      {recuperado && <input type="hidden" name="recuperado" value="1" />}
      <p className="text-16-medium !text-black-300">
        Agregando a <span className="font-semibold text-tinta">{nombrePeriodo(anio, tipo)}</span>{" "}
        <Link
          href={`/semestre?anio=${anio}&tipo=${tipo}`}
          className="!text-primary-ink underline font-semibold"
        >
          cambiar
        </Link>
      </p>

      {recuperado && (
        <div className="bg-crema border border-hairline rounded-xl p-4" role="status">
          <p className="text-16-medium text-tinta">
            Recuperamos la materia que calculaste
            {recuperado.materia ? (
              <>
                {" "}
                (<span className="font-semibold">{recuperado.materia}</span>)
              </>
            ) : null}
            {notasEscritas > 0
              ? `, con ${notasEscritas} ${notasEscritas === 1 ? "nota" : "notas"} que ya escribiste.`
              : "."}
          </p>
          {!recuperado.encontrada && (
            <p className="text-14-normal !text-black-300 mt-1">
              No la encontramos sola en tu plan: elígela de la lista.
            </p>
          )}
        </div>
      )}

      {/* Materia */}
      <div>
        <label className="block text-16-medium font-semibold mb-2">Materia</label>
        {materias.length === 0 ? (
          <p className="text-16-medium text-black-300">
            No quedan materias del plan por agregar en este periodo.
          </p>
        ) : (
          <>
            <SelectorMateria
              materias={materias}
              bloqueSugerido={bloqueSugerido}
              value={materiaPlanId}
              onChange={setMateriaPlanId}
            />
            {/* Valor real para el Server Action */}
            <input type="hidden" name="materiaPlanId" value={materiaPlanId} />
          </>
        )}
      </div>

      {/* Ficha de la materia elegida */}
      {materia && (
        <div className="bg-primary-100 rounded-xl p-4">
          <p className="text-16-medium text-tinta">
            <span className="font-semibold">{materia.codigo}</span> · {materia.nombre}
          </p>
          <p className="text-14-normal !text-black-300 mt-0.5">
            {materia.creditos} créditos
            {posicionCurricular ? ` · ${posicionCurricular}` : ""}
            {materia.fundamental ? " · Fundamental" : ""}
          </p>
        </div>
      )}

      {/* Profesor: se ELIGE del catálogo verificado. Antes era un <input> con
          <datalist>, que solo sugiere y no restringe: se podía escribir
          cualquier cosa y quedaba en un catálogo compartido. */}
      <SelectorProfesor profesores={profesores} />

      {/* Esquema de evaluación: sólo si la materia tiene créditos */}
      {materia && !calificable && (
        <div className="bg-crema border border-hairline rounded-xl p-4">
          <p className="text-16-medium text-tinta">
            Esta materia no tiene créditos (es un requisito). Se registrará como{" "}
            <span className="font-semibold">APROBADA</span>, sin notas.
          </p>
        </div>
      )}

      {materia && calificable && (
        <div>
          <label className="block text-16-medium font-semibold mb-3">Esquema de evaluación</label>
          <EditorSecciones secciones={secciones} onChange={setSecciones} profesores={profesores} />
          {/* Árbol de secciones serializado para el Server Action */}
          <input
            type="hidden"
            name="secciones"
            value={JSON.stringify(recuperado ? adjuntarNotas(secciones, recuperado.notas) : secciones)}
            readOnly
          />
        </div>
      )}

      {estado?.error && (
        <p className="!text-rojo-fuerte text-16-medium font-semibold" role="alert">
          {estado.error}
        </p>
      )}

      <Button type="submit" className="calcular_btn w-full" disabled={bloquearEnvio}>
        {pendiente ? "Guardando…" : "Agregar materia"}
      </Button>
    </form>
  );
}

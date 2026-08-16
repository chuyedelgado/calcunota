"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { etiquetaVersionPlan, ordenarPlanes, textoOpcionPlan, type PlanOpcion } from "@/lib/planes";
import SelectorCarrera from "@/components/SelectorCarrera";
import { crearPerfil, type EstadoOnboarding } from "./actions";

// Árbol que llega desde el Server Component en una sola consulta.
export type FacultadArbol = {
  id: string;
  nombre: string;
  carreras: {
    id: string;
    nombre: string;
    grado: string;
    planes: PlanOpcion[];
  }[];
};

// Ayuda que resuelve la confusión de fondo: el plan lo fija el año de INGRESO.
function AyudaPlan() {
  return (
    <p className="text-14-normal !text-black-300 mt-2">
      Elige el plan del año en que <strong>entraste</strong> a la carrera, no el del año actual. Si
      no lo recuerdas, reconócelo por sus créditos y número de materias.
    </p>
  );
}

const campo =
  "w-full border border-borde rounded-lg px-4 py-3 bg-superficie text-tinta " +
  "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 " +
  "disabled:opacity-50 disabled:cursor-not-allowed";

export default function OnboardingForm({
  facultades,
  anioActual,
}: {
  facultades: FacultadArbol[];
  anioActual: number;
}) {
  const [estado, formAction, pendiente] = useActionState<EstadoOnboarding, FormData>(
    crearPerfil,
    {},
  );

  const [carreraId, setCarreraId] = useState("");
  const [planId, setPlanId] = useState("");

  // Todo el filtrado ocurre en memoria sobre el árbol recibido. La carrera se
  // localiza en el catálogo entero: el selector ya no obliga a acertar primero
  // la facultad (ver components/SelectorCarrera.tsx).
  const carrera = facultades.flatMap((f) => f.carreras).find((c) => c.id === carreraId);
  const planes = carrera?.planes ?? [];
  const planUnico = planes.length === 1 ? planes[0] : null;

  function onCarrera(id: string) {
    setCarreraId(id);
    const ps = facultades.flatMap((f) => f.carreras).find((c) => c.id === id)?.planes ?? [];
    // Si la carrera tiene un solo plan, se selecciona solo.
    setPlanId(ps.length === 1 ? ps[0].id : "");
  }

  return (
    <form action={formAction} className="max-w-2xl mx-auto tarjeta shadow-hero p-6 sm:p-10 space-y-6">
      {/* Carrera y facultad en un solo paso: buscador + lista agrupada. Pone
          `carreraId` y `facultadId` en el formulario. */}
      <SelectorCarrera facultades={facultades} onCambio={onCarrera} />

      {/* Plan de estudio: oculto si la carrera tiene un solo plan */}
      {carrera && (
        <div>
          <label htmlFor="planId" className="block text-16-medium font-semibold mb-2">
            Plan de estudio
          </label>
          {planUnico ? (
            <>
              <input type="hidden" name="planId" value={planUnico.id} />
              <p className={`${campo} !bg-crema`}>
                {etiquetaVersionPlan(planUnico.version)} · {planUnico.totalCreditos} créditos ·{" "}
                {planUnico.materias} materias{" "}
                <span className="!text-black-300">(único plan)</span>
              </p>
            </>
          ) : (
            <>
              <select
                id="planId"
                name="planId"
                className={campo}
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                required
              >
                <option value="">Selecciona tu plan…</option>
                {ordenarPlanes(planes).map((p) => (
                  <option key={p.id} value={p.id}>
                    {textoOpcionPlan(p, planes)}
                  </option>
                ))}
              </select>
              <AyudaPlan />
            </>
          )}
        </div>
      )}

      {/* Año de ingreso */}
      <div>
        <label htmlFor="anioIngreso" className="block text-16-medium font-semibold mb-2">
          Año de ingreso
        </label>
        <input
          id="anioIngreso"
          name="anioIngreso"
          type="number"
          className={campo}
          defaultValue={anioActual}
          min={1980}
          max={anioActual + 1}
          required
        />
      </div>

      {/* Índice objetivo (opcional) */}
      <div>
        <label htmlFor="indiceObjetivo" className="block text-16-medium font-semibold mb-2">
          Índice objetivo <span className="text-black-300 font-normal">(sugerido, editable)</span>
        </label>
        <input
          id="indiceObjetivo"
          name="indiceObjetivo"
          type="number"
          className={campo}
          min={0}
          max={3}
          step={0.1}
          defaultValue={2}
          placeholder="Entre 0 y 3.0"
        />
      </div>

      {estado?.error && (
        <p className="!text-rojo-fuerte text-16-medium font-semibold" role="alert">
          {estado.error}
        </p>
      )}

      <Button type="submit" className="calcular_btn w-full" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Guardar perfil"}
      </Button>

      <p className="text-14-normal !text-black-300 text-center">
        Al guardar tu perfil aceptas los{" "}
        <Link href="/terminos" className="font-semibold !text-primary-ink underline underline-offset-2">
          Términos
        </Link>{" "}
        y la{" "}
        <Link href="/privacidad" className="font-semibold !text-primary-ink underline underline-offset-2">
          Política de privacidad
        </Link>
        .
      </p>
    </form>
  );
}

"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { reabrirCurso } from "./actions";

// "Reabrir para corregir" con confirmación. Reabrir borra la nota final, la
// letra y los puntos del curso (las notas parciales se quedan), así que no puede
// ser un toque suelto al pasar por la ficha.
export default function ReabrirCurso({
  cursoId,
  retirado,
  resultado,
}: {
  cursoId: string;
  retirado: boolean;
  /** Lo que se perdería, ya formateado ("87.5 · B"); null si no hay. */
  resultado: string | null;
}) {
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        className="w-full border-2 border-borde bg-white !text-tinta rounded-2xl py-3 text-16-medium font-semibold shadow-suave hover:border-primary/40 transition-colors"
      >
        Reabrir para corregir
      </button>
    );
  }

  return (
    <form action={reabrirCurso.bind(null, cursoId)} className="border-2 border-borde rounded-2xl p-4">
      <p className="text-16-medium font-semibold text-tinta">
        {retirado
          ? "La materia deja de estar retirada y vuelve a En curso."
          : `Se borrará la nota final${resultado ? ` (${resultado})` : ""} y la materia vuelve a En curso.`}
      </p>
      <p className="text-14-normal !text-black-300 mt-1">
        Tus notas parciales se conservan. Al terminar de corregir, ciérrala otra vez.
      </p>
      <div className="flex gap-3 mt-4">
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          className="flex-1 min-h-[44px] border-2 border-borde !text-tinta bg-superficie rounded-xl py-3 text-16-medium font-semibold hover:border-primary/40 transition-colors"
        >
          Cancelar
        </button>
        <BotonConfirmar />
      </div>
    </form>
  );
}

function BotonConfirmar() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="calcular_btn flex-1 !text-[18px] !p-3">
      {pending ? "Reabriendo…" : "Sí, reabrir"}
    </Button>
  );
}

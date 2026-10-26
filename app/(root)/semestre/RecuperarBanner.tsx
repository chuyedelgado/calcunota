"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CLAVE_MATERIA_PUBLICA } from "@/components/calculadora/tipos";

// Muestra el aviso solo si el visitante calculó una materia sin cuenta y ese
// borrador sigue en este dispositivo.
//
// `recuperado` llega cuando crearCurso acaba de guardar esa materia
// (?recuperado=1): es el único punto donde se sabe que el guardado salió bien,
// así que aquí, y no al abrir el formulario, se borra el borrador.
export default function RecuperarBanner({ query, recuperado = false }: { query: string; recuperado?: boolean }) {
  const [hay, setHay] = useState(false);
  useEffect(() => {
    try {
      if (recuperado) {
        window.localStorage.removeItem(CLAVE_MATERIA_PUBLICA);
        setHay(false);
        return;
      }
      setHay(!!window.localStorage.getItem(CLAVE_MATERIA_PUBLICA));
    } catch {
      /* localStorage no disponible */
    }
  }, [recuperado]);

  if (!hay) return null;

  return (
    <div className="max-w-3xl mx-auto mb-8 border border-verde-fuerte/30 bg-verde-suave rounded-2xl p-4 shadow-suave flex flex-col sm:flex-row items-center justify-between gap-3">
      <p className="text-16-medium">Tienes una materia que calculaste antes de crear tu cuenta.</p>
      <Button asChild className="calcular_btn !text-[16px] !p-3 shrink-0">
        <Link href={`/semestre/agregar?${query}&recuperar=1`}>Recuperarla</Link>
      </Button>
    </div>
  );
}

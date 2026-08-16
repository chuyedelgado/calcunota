import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import type { DesajustePlan } from "@/lib/expediente";

/**
 * Aviso persistente de "puede que tu plan esté equivocado".
 *
 * Existe porque la salvaguarda que ya había vivía SOLO en la pantalla de
 * revisión del importador, antes de confirmar. El primer usuario de prueba pasó
 * de tener el índice mal a no tener ninguna señal de ello: guardó, y la app no
 * volvió a mencionarlo nunca. Un aviso que solo aparece antes de equivocarse no
 * sirve para quien ya se equivocó.
 *
 * Va en /carrera y en /perfil, que son las dos pantallas donde el estudiante
 * mira sus números y podría notar que no cuadran.
 *
 * NO es un error: un desajuste pequeño es normal (convalidaciones, nivelaciones
 * fuera del pénsum, materias de un plan anterior). Por eso el tono es ámbar y no
 * rojo, y por eso quien decide si se enseña es `planProbablementeEquivocado()`,
 * que mira la proporción y no el número suelto.
 */
export default function AvisoDesajustePlan({
  desajuste,
  carrera,
}: {
  desajuste: DesajustePlan;
  /** Nombre de la carrera del plan actual, para que pueda contrastarlo. */
  carrera: string;
}) {
  const { fueraDelPlan, conNota, creditosFuera } = desajuste;
  const porcentaje = Math.round(desajuste.proporcion * 100);

  return (
    <div
      className="rounded-2xl bg-ambar-suave border border-ambar-fuerte/30 p-4 sm:p-5"
      role="status"
    >
      <div className="flex gap-3">
        <span className="!text-ambar-fuerte shrink-0 mt-0.5" aria-hidden>
          <TriangleAlert size={20} strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <p className="text-16-medium font-bold !text-ambar-fuerte">
            Revisa que tu plan sea el correcto
          </p>
          <p className="text-14-normal text-tinta mt-2 leading-relaxed">
            <strong className="font-semibold">
              {fueraDelPlan} de tus {conNota} materias
            </strong>{" "}
            ({porcentaje}%) no existen en el plan de{" "}
            <strong className="font-semibold">{carrera}</strong> que tienes elegido. Suelen ser unas
            pocas —convalidaciones o materias de nivelación—, pero {porcentaje}% es mucho.
          </p>
          <p className="text-14-normal text-tinta mt-2 leading-relaxed">
            Esas materias suman <strong className="font-semibold">{creditosFuera} créditos</strong>{" "}
            a tu índice y <strong className="font-semibold">ninguno</strong> a tu avance. Si elegiste
            la carrera equivocada al registrarte, tu índice está saliendo mal.
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            <Link
              href="/perfil"
              className="inline-flex items-center min-h-[44px] px-3.5 rounded-xl bg-superficie border border-ambar-fuerte/40 text-14-normal font-semibold text-tinta hover:border-ambar-fuerte transition-colors"
            >
              Revisar mi carrera y plan
            </Link>
            <Link
              href="/historial/importar"
              className="inline-flex items-center min-h-[44px] px-3.5 rounded-xl bg-primary-100 text-14-normal font-semibold !text-primary-ink hover:bg-primary/15 transition-colors"
            >
              Reimportar reemplazando
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { Mail } from "lucide-react";

export type SeccionLegal = {
  /** Ancla de la URL. Sirve para enlazar un apartado concreto desde fuera. */
  id: string;
  titulo: string;
  contenido: React.ReactNode;
};

/**
 * Armazón de /privacidad y /terminos.
 *
 * Los dos documentos comparten componente para que no se separen con el tiempo:
 * lo que se ajuste aquí (numeración, índice, pie) cambia en ambos a la vez.
 *
 * Las secciones llegan como DATOS, no como marcado suelto, y de ahí salen tres
 * cosas que antes no había: la numeración, el índice de arriba y el ancla de
 * cada apartado. Un documento legal se consulta —se busca "cómo borro mis
 * datos"—, no se lee de corrido, y sin índice ni anclas no hay por dónde entrar.
 *
 * El texto NO se toca: esto es presentación. Cambiar la redacción de un
 * documento legal es otra tarea, con otra fecha de "última actualización".
 */
export default function PaginaLegal({
  etiqueta,
  titulo,
  actualizado,
  entradilla,
  secciones,
  otroDocumento,
}: {
  etiqueta: string;
  titulo: string;
  actualizado: string;
  /** Párrafo de entrada, destacado. Resume el documento en lenguaje llano. */
  entradilla: React.ReactNode;
  secciones: SeccionLegal[];
  otroDocumento: { href: string; texto: string };
}) {
  return (
    <div className="bg-superficie">
      {/* Cabecera del documento, sobre el tinte ciruela: lo separa de una
          pantalla más de la app y le da el aire de documento. */}
      <div className="bg-primary-100 border-b border-primary/20">
        <div className="max-w-3xl mx-auto px-5 py-12 sm:py-16">
          <p className="text-[12px] uppercase tracking-[0.14em] font-bold !text-primary-ink">
            {etiqueta}
          </p>
          <h1 className="text-[32px] sm:text-[44px] font-extrabold text-tinta tracking-tight leading-[1.05] mt-3 text-balance">
            {titulo}
          </h1>
          <p className="text-14-normal !text-black-300 mt-4">
            Última actualización: <span className="font-semibold text-tinta">{actualizado}</span>
          </p>
          <div className="text-[17px] sm:text-[19px] text-tinta leading-relaxed mt-6 max-w-2xl">
            {entradilla}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-5 py-12 sm:py-16">
        {/* Índice: en un documento que se consulta, es la entrada principal. */}
        <nav aria-label="Contenido del documento" className="tarjeta p-5 sm:p-6">
          <p className="text-[12px] uppercase tracking-[0.14em] font-bold !text-primary-ink">
            En esta página
          </p>
          <ol className="mt-4 space-y-2 list-none p-0">
            {secciones.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="group flex gap-3 text-16-medium text-tinta rounded-lg -mx-2 px-2 py-1 hover:bg-primary-100 transition-colors"
                >
                  <span className="tabular-nums font-bold !text-primary-ink shrink-0">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="group-hover:!text-primary-ink transition-colors">{s.titulo}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-12 sm:mt-16 space-y-12 sm:space-y-14">
          {secciones.map((s, i) => (
            // `scroll-mt` compensa el encabezado fijo: sin él, al saltar desde
            // el índice el título queda debajo de la barra.
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <div className="flex items-baseline gap-3">
                <span
                  className="text-[15px] font-extrabold tabular-nums !text-primary-ink shrink-0"
                  aria-hidden
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h2 className="text-[22px] sm:text-[26px] font-bold text-tinta tracking-tight">
                  {s.titulo}
                </h2>
              </div>
              <div className="mt-4 sm:pl-9 space-y-4 text-[17px] text-tinta leading-[1.7]">
                {s.contenido}
              </div>
            </section>
          ))}
        </div>

        {/* Pie del documento: a quién se le escribe y dónde está el otro. */}
        <div className="mt-14 sm:mt-20 grid gap-4 sm:grid-cols-2">
          <a
            href="mailto:car1234da@gmail.com"
            className="tarjeta p-5 flex items-start gap-3 hover:border-primary/40 transition-colors"
          >
            <span
              className="inline-flex w-10 h-10 rounded-xl bg-primary-100 !text-primary-ink items-center justify-center shrink-0"
              aria-hidden
            >
              <Mail size={19} strokeWidth={1.75} />
            </span>
            <span>
              <span className="block text-16-medium font-bold text-tinta">¿Alguna duda?</span>
              <span className="block text-14-normal !text-black-300 mt-0.5 break-all">
                car1234da@gmail.com
              </span>
            </span>
          </a>
          <Link
            href={otroDocumento.href}
            className="tarjeta p-5 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
          >
            <span>
              <span className="block text-16-medium font-bold text-tinta">
                {otroDocumento.texto}
              </span>
              <span className="block text-14-normal !text-black-300 mt-0.5">El otro documento</span>
            </span>
            <span className="!text-primary-ink font-bold text-[20px]" aria-hidden>
              →
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

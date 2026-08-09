import Link from "next/link";
import { redirect } from "next/navigation";
import { Target, RefreshCw, ShieldAlert } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { iniciarSesion } from "./nav-actions";
import Aparece from "./Aparece";
import {
  MuestraFundamental,
  MuestraProyeccion,
  MuestraRepeticiones,
} from "./MuestrasLanding";

// ESCALA TIPOGRÁFICA de la landing. Los saltos son grandes a propósito: con
// tamaños parecidos el ojo no encuentra dónde detenerse y todo se lee como una
// lista plana.
//
//   h1 ............ 46 / 72   extrabold   (el nombre)
//   promesa ....... 20 / 26   bold
//   título sección  28 / 34   bold        (claramente menor que el h1)
//   frase gancho .. 24 / 30   extrabold, en ciruela
//   cuerpo ........ 16        normal
//   apoyo ......... 14        atenuado
//
// La ciruela de las frases gancho es TEXTO DE PORTADA, no un dato del
// estudiante: los números de las muestras de interfaz siguen en casi-negro,
// como manda el sistema.

const EJEMPLOS = [
  {
    id: "proyeccion",
    icono: Target,
    titulo: "Cuánto necesitas exactamente",
    frase: "Necesitas 78 en el final para asegurar la B.",
    texto:
      "Pones las notas que ya tienes y te dice qué te falta sacar en lo que queda. Sin regla de tres a mano, sin quedarte con la duda.",
    muestra: <MuestraProyeccion />,
    pieDeFoto: "La calculadora, con el objetivo puesto en B.",
  },
  {
    id: "repetir",
    icono: RefreshCw,
    titulo: "Qué te conviene repetir",
    frase: "Repetir Cálculo I te sube el índice 0.12.",
    texto:
      "No todas las repeticiones rinden igual. Repetir una D borra la nota anterior del cálculo; repetir una F la mantiene, así que sube mucho menos. Te lo dice antes de que gastes un semestre.",
    muestra: <MuestraRepeticiones />,
    pieDeFoto: "El optimizador de repeticiones.",
  },
  {
    id: "fundamental",
    icono: ShieldAlert,
    titulo: "Lo que nadie te avisa a tiempo",
    frase: "Con D en una fundamental avanzas, pero no te gradúas.",
    texto:
      "En las materias fundamentales, aprobar con D te deja cursar las que dependen de ella, pero no te deja graduarte. Mucha gente se entera al final. La app te lo dice el día que metes la nota.",
    muestra: <MuestraFundamental />,
    pieDeFoto: "El aviso, en la ficha de la materia.",
  },
];

const PASOS = [
  {
    n: "1",
    titulo: "Subes el PDF de tu historial",
    texto: "El mismo que descargas del portal. No hay que escribir nada a mano.",
  },
  {
    n: "2",
    titulo: "La app calcula tu índice",
    texto: "Con los créditos de tu propio plan, periodo por periodo, incluidas las que repetiste.",
  },
  {
    n: "3",
    titulo: "Ves qué necesitas",
    texto: "Qué te falta este semestre, qué te conviene repetir y qué te está bloqueando.",
  },
];

/** Etiqueta pequeña sobre cada título: ancla la sección de un vistazo. */
function Etiqueta({ children, claro = false }: { children: React.ReactNode; claro?: boolean }) {
  return (
    <p
      className={`text-[12px] uppercase tracking-[0.14em] font-bold ${
        claro ? "!text-white/85" : "!text-primary-ink"
      }`}
    >
      {children}
    </p>
  );
}

export default async function Home() {
  const session = await auth();
  if (session?.user) {
    redirect("/semestre");
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-sm border-b border-hairline">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-tinta tracking-tight">
            <span className="w-6 h-6 rounded-lg bg-primary shadow-hero" aria-hidden />
            CalcuNota
          </Link>
          <form action={iniciarSesion}>
            <button
              type="submit"
              className="text-16-medium font-semibold !text-primary-ink border border-hairline rounded-full px-4 py-1.5 bg-white hover:border-primary/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              Iniciar sesión
            </button>
          </form>
        </div>
      </header>

      <main>
        {/* ── 1 · ENCABEZADO ─ fondo PAPEL ────────────────────────────────
            El <h1> con "CalcuNota" y el párrafo de propósito son lo que aprobó
            la verificación de marca de Google. NO SE TOCAN.

            En móvil el botón tiene que verse sin desplazarse: por eso el aire
            superior es corto (pt-7) y solo crece en pantallas grandes. */}
        <section className="bg-superficie">
          <div className="max-w-2xl mx-auto px-5 text-center pt-7 pb-14 sm:pt-16 sm:pb-24">
            <Aparece>
              <Etiqueta>Gratis · sin registrarte</Etiqueta>
              <h1 className="mt-3 text-balance">
                <span className="block text-[46px] sm:text-[72px] font-extrabold leading-[0.98] tracking-[-0.02em] text-tinta">
                  CalcuNota
                </span>
                <span className="block text-[20px] sm:text-[26px] font-bold leading-tight tracking-tight text-tinta mt-2">
                  ¿Vas a pasar la materia?
                </span>
              </h1>
              <p className="text-16-medium !text-black-300 mt-4 max-w-xl mx-auto leading-relaxed">
                CalcuNota es una herramienta gratuita para{" "}
                <strong className="font-semibold text-tinta">estudiantes universitarios de Panamá</strong>.
                Calcula tu índice académico, proyecta qué notas necesitas para alcanzar tu objetivo y
                lleva el seguimiento de tu avance de carrera.
              </p>
              <div className="mt-7">
                <Button asChild className="calcular_btn !text-[22px] !p-5 sm:!text-[26px] sm:!p-6 w-full sm:w-auto">
                  <Link href="/calcular">Calcular mi materia</Link>
                </Button>
              </div>
              <p className="text-14-normal !text-black-300 mt-3">
                No pide cuenta para calcular una materia.
              </p>
            </Aparece>
          </div>
        </section>

        {/* ── 2 · POR QUÉ EXISTE ─ fondo CIRUELA MUY TENUE ─────────────────
            Corta visualmente con el papel de arriba y de abajo. La cita va
            ALINEADA A LA IZQUIERDA y en grande: rompe la columna centrada que
            hacía que todo se leyera igual. */}
        <section className="bg-primary-100/60 border-y border-primary/15">
          <div className="max-w-2xl mx-auto px-5 py-14 sm:py-24">
            <Aparece>
              <Etiqueta>El problema</Etiqueta>
              <blockquote className="mt-4 text-[24px] sm:text-[32px] font-bold text-tinta leading-[1.25] tracking-tight text-balance">
                Vi a compañeros retirar materias que podían aprobar, y aprobar con D materias que
                después les bloquearon la graduación.
                <span className="block mt-4 !text-primary-ink">Nadie les había hecho la cuenta.</span>
              </blockquote>
              <p className="text-16-medium !text-black-300 mt-6 leading-relaxed max-w-lg">
                La información existía —estaba en el reglamento y en su historial—, pero repartida y en
                un formato que nadie se pone a descifrar en semana de parciales. CalcuNota hace esa
                cuenta por ti, con tus números.
              </p>
              <p className="text-14-normal !text-black-300 mt-5 font-semibold">
                — Jesús, estudiante y autor de la app
              </p>
            </Aparece>
          </div>
        </section>

        {/* ── 3 · QUÉ HACE ─ fondo PAPEL ──────────────────────────────────
            Texto y muestra LADO A LADO en escritorio, alternando el lado en
            cada uno; apilados en móvil. Aire generoso ENTRE ejemplos y poco
            DENTRO de cada uno: eso es lo que los agrupa. */}
        <section className="bg-superficie">
          <div className="max-w-5xl mx-auto px-5 py-14 sm:py-24">
            <Aparece className="text-center">
              <Etiqueta>Qué hace</Etiqueta>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-tinta tracking-tight mt-3">
                Lo que vas a saber
              </h2>
              <p className="text-16-medium !text-black-300 mt-3 max-w-md mx-auto">
                Tres cosas que cambian decisiones, con tus notas reales.
              </p>
            </Aparece>

            <div className="mt-12 sm:mt-20 space-y-14 sm:space-y-28">
              {EJEMPLOS.map((e, i) => {
                const Icono = e.icono;
                const invertido = i % 2 === 1;
                return (
                  <Aparece key={e.id}>
                    <div className="grid gap-6 sm:grid-cols-2 sm:items-center sm:gap-12">
                      <div className={invertido ? "sm:order-2" : undefined}>
                        <span
                          className="inline-flex w-10 h-10 rounded-xl bg-primary-100 !text-primary-ink items-center justify-center"
                          aria-hidden
                        >
                          <Icono size={20} strokeWidth={1.75} />
                        </span>
                        {/* Frase gancho primero y en ciruela: es lo que convence.
                            El título de apoyo va debajo, pequeño y atenuado. */}
                        <p className="text-[24px] sm:text-[30px] font-extrabold !text-primary-ink leading-[1.15] tracking-tight mt-4 text-balance">
                          {e.frase}
                        </p>
                        <p className="text-14-normal !text-black-300 font-semibold uppercase tracking-wide mt-3">
                          {e.titulo}
                        </p>
                        <p className="text-16-medium text-tinta mt-3 leading-relaxed">{e.texto}</p>
                      </div>
                      <figure className={`m-0 ${invertido ? "sm:order-1" : ""}`}>
                        {e.muestra}
                        <figcaption className="text-14-normal !text-black-300 mt-3 text-center">
                          {e.pieDeFoto} Datos de ejemplo.
                        </figcaption>
                      </figure>
                    </div>
                  </Aparece>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 4 · CÓMO EMPEZAR ─ fondo CREMA ──────────────────────────────
            Tres pasos EN FILA, cada uno con su número grande y tenue detrás del
            título como ancla visual. */}
        <section className="bg-crema border-y border-hairline">
          <div className="max-w-4xl mx-auto px-5 py-14 sm:py-24">
            <Aparece className="text-center">
              <Etiqueta>Cómo empezar</Etiqueta>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-tinta tracking-tight mt-3">
                Empezar toma dos minutos
              </h2>
              <p className="text-16-medium !text-black-300 mt-3">
                Lo que más tarda es encontrar el PDF en el portal.
              </p>
            </Aparece>

            <ol className="mt-10 sm:mt-14 grid gap-4 sm:grid-cols-3 sm:gap-6 list-none p-0">
              {PASOS.map((p, i) => (
                <li key={p.n}>
                  <Aparece retrasoMs={i * 80}>
                    <div className="tarjeta p-6 h-full relative overflow-hidden">
                      {/* Número grande y tenue: ancla la tarjeta sin competir
                          con el texto. Decorativo, fuera del árbol accesible. */}
                      <span
                        className="absolute -top-2 right-2 text-[76px] font-extrabold leading-none text-tinta/[0.06] select-none tabular-nums"
                        aria-hidden
                      >
                        {p.n}
                      </span>
                      <p className="relative text-16-medium font-bold text-tinta">{p.titulo}</p>
                      <p className="relative text-14-normal !text-black-300 mt-2 leading-relaxed">
                        {p.texto}
                      </p>
                    </div>
                  </Aparece>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── 5 · PRIVACIDAD ─ tarjeta con borde propio, MÁS ESTRECHA ──────
            Va a confiarnos su expediente: no puede quedar en letra pequeña del
            pie. El ancho menor la separa del ritmo de las demás. */}
        <section className="bg-superficie">
          <div className="max-w-xl mx-auto px-5 py-14 sm:py-20">
            <Aparece>
              <div className="rounded-2xl border-2 border-borde bg-superficie p-6 sm:p-8 shadow-suave">
                <Etiqueta>Privacidad</Etiqueta>
                <h2 className="text-[22px] sm:text-[26px] font-bold text-tinta tracking-tight mt-3">
                  Tus notas son tuyas
                </h2>
                <ul className="mt-5 space-y-3 list-none p-0">
                  {[
                    "No compartimos tu expediente con nadie, ni con tu universidad ni con terceros.",
                    "No vendemos datos ni ponemos publicidad.",
                    "Puedes borrar tu cuenta cuando quieras, y se va todo tu expediente con ella.",
                  ].map((linea) => (
                    <li key={linea} className="flex gap-3 text-16-medium text-tinta leading-relaxed">
                      <span className="!text-verde-fuerte font-bold shrink-0" aria-hidden>
                        ✓
                      </span>
                      {linea}
                    </li>
                  ))}
                </ul>
                <p className="text-14-normal !text-black-300 mt-6">
                  Está todo escrito, sin letra chica, en la{" "}
                  <Link
                    href="/privacidad"
                    className="font-semibold !text-primary-ink underline underline-offset-2"
                  >
                    política de privacidad
                  </Link>
                  .
                </p>
              </div>
            </Aparece>
          </div>
        </section>

        {/* ── 6 · CIERRE ─ CIRUELA SÓLIDO ─────────────────────────────────
            El ÚNICO bloque de color pleno de la página: si hubiera otro,
            perdería fuerza. Cambia el tono del final y deja el botón como lo
            último que se ve.

            El botón se invierte —papel con texto ciruela— porque el primario es
            ciruela sobre ciruela y desaparecería. Mismo tamaño y misma etiqueta
            que el de arriba. */}
        <section className="bg-primary">
          <div className="max-w-2xl mx-auto px-5 py-16 sm:py-24 text-center">
            <Aparece>
              <Etiqueta claro>Empieza aquí</Etiqueta>
              <h2 className="text-[28px] sm:text-[38px] font-extrabold !text-white tracking-tight mt-3 text-balance">
                Haz la cuenta antes de decidir
              </h2>
              <p className="text-16-medium !text-white/80 mt-4 max-w-md mx-auto leading-relaxed">
                Empieza por una materia. Si te sirve, sube tu historial y ve tu carrera completa.
              </p>
              <div className="mt-8">
                <Button
                  asChild
                  className="rounded-2xl bg-superficie !text-primary-ink font-work-sans font-semibold text-[22px] sm:text-[26px] p-5 sm:p-6 shadow-hero text-center transition-transform duration-200 hover:-translate-y-0.5 w-full sm:w-auto"
                >
                  <Link href="/calcular">Calcular mi materia</Link>
                </Button>
              </div>
              <p className="text-14-normal !text-white/85 mt-4">Gratis y sin cuenta.</p>
            </Aparece>
          </div>
        </section>
      </main>
    </div>
  );
}

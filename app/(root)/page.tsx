import Link from "next/link";
import {
  Calculator,
  Crosshair,
  RefreshCw,
  ShieldAlert,
  Target,
  TrendingUp,
} from "lucide-react";
import { redirect } from "next/navigation";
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
//   h1 ............ 54 / 88   extrabold   (el nombre, a dos tonos)
//   promesa ....... 28 / 42   extrabold   (el gancho real, no un subtítulo)
//   cita .......... 26 / 36   bold        ("el problema")
//   título sección  28 / 34   bold        (claramente menor que el h1)
//   frase gancho .. 20 / 24   extrabold, en ciruela (o en rosa si va en oscuro)
//   cuerpo ........ 16        normal
//   apoyo ......... 14        atenuado
//
// La ciruela de las frases gancho es TEXTO DE PORTADA, no un dato del
// estudiante: los números de las muestras de interfaz siguen en casi-negro,
// como manda el sistema.
//
// SECUENCIA DE FONDOS. Tres bloques oscuros repartidos dan el ritmo; entre
// ellos, claros que se distinguen por tono y por borde (papel y crema se
// diferencian poco, y a 375px el corte no se nota sin ayuda).
//
//   1 encabezado ... OSCURO   luz arriba-izquierda
//   2 qué es ....... papel
//   3 el problema .. OSCURO   luz arriba-derecha, base más cerrada
//   4 qué hace ..... papel
//   5 cómo empezar . crema + borde
//   6 privacidad ... papel (tarjeta con borde propio)
//   7 cierre ....... OSCURO   luz desde abajo, detrás del botón
//
// Ver `.fondo-profundo` en globals.css para los tonos y los contrastes medidos.
//
// LAS MUESTRAS DE INTERFAZ VAN REPARTIDAS, UNA POR SECCIÓN. Antes estaban las
// tres agrupadas en "qué hace" y el resto de la página era texto suelto. Cada
// una aparece UNA sola vez: repetir la misma tarjeta a dos pantallas de
// distancia se lee como un error, no como refuerzo.
//
//   qué es ....... la calculadora (el "78")        ← ilustra los tres puntos
//   el problema .. el aviso de fundamental con D   ← ilustra la cita
//   qué hace ..... el optimizador de repeticiones
//
// El ENCABEZADO no lleva ninguna: titular, promesa y botón, y nada más
// compitiendo por la atención.
//
// Y van en zigzag —muestra a la izquierda, a la derecha, a la izquierda— para
// que tres secciones seguidas con la misma estructura no se lean como una sola.

/** Los tres puntos del párrafo de propósito, para poder escanearlo. */
const QUE_ES = [
  {
    icono: Calculator,
    titulo: "Calcula tu índice",
    texto: "Con los créditos de tu propio plan, y contando bien las que repetiste.",
  },
  {
    icono: Crosshair,
    titulo: "Proyecta lo que falta",
    texto: "Qué notas necesitas en lo que queda para alcanzar el objetivo que te pongas.",
  },
  {
    icono: TrendingUp,
    titulo: "Sigue tu carrera",
    texto: "Cuánto llevas del plan, qué te falta y qué te está bloqueando.",
  },
];

/** Lo que cambia decisiones. La muestra que acompaña es la de repeticiones. */
const CAPACIDADES = [
  {
    icono: Target,
    frase: "Necesitas 78 en el final para asegurar la B.",
    texto: "Pones las notas que ya tienes y te dice qué te falta sacar. Sin regla de tres a mano.",
  },
  {
    icono: RefreshCw,
    frase: "Repetir Cálculo I te sube el índice 0.12.",
    texto:
      "No todas las repeticiones rinden igual: repetir una D borra la nota anterior, repetir una F la mantiene.",
  },
  {
    icono: ShieldAlert,
    frase: "Con D en una fundamental avanzas, pero no te gradúas.",
    texto: "Te lo dice el día que metes la nota, no al final de la carrera.",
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
        {/* ── 1 · ENCABEZADO ─ OSCURO ─────────────────────────────────────
            El <h1> dice "CalcuNota": es lo que aprobó la verificación de marca
            de Google y no se toca. El párrafo de propósito TAMPOCO se elimina
            —también lo aprobaron— pero baja a la sección 2, entero, debajo de
            los tres puntos que lo resumen.

            Orden deliberado: etiqueta → nombre → promesa → BOTÓN. El botón va
            pegado al titular porque es la única acción de este bloque.

            El envoltorio en papel es necesario: al redondear las esquinas de
            abajo se ve el fondo de DETRÁS, y tiene que ser el mismo blanco de la
            sección siguiente, no el crema del <body>. */}
        <div className="bg-superficie">
          <section className="fondo-profundo fondo-profundo--encabezado rounded-b-[40px] sm:rounded-b-[72px] shadow-[0_30px_60px_-40px_rgba(51,25,42,0.75)]">
            <div className="max-w-3xl mx-auto px-5 text-center pt-10 pb-20 sm:pt-20 sm:pb-28">
              <Aparece>
                <Etiqueta claro>Gratis · sin registrarte</Etiqueta>
                {/* Dos tonos siguiendo la división del logotipo (logo.png parte
                    "Calcu" de "Nota"). Allí es azul y negro, de antes del
                    sistema ciruela; aquí la división se conserva con los colores
                    que sí son del sistema. */}
                <h1 className="mt-4 text-balance">
                  <span className="block text-[54px] sm:text-[88px] font-extrabold leading-[0.95] tracking-[-0.03em] !text-white">
                    Calcu<span className="text-[#F5D8E5]">Nota</span>
                  </span>
                  {/* La pregunta es el gancho real, no un subtítulo: sube a
                      extrabold y a un tamaño que aguanta la mirada. */}
                  <span className="block text-[28px] sm:text-[42px] font-extrabold leading-[1.1] tracking-tight !text-white mt-4">
                    ¿Vas a pasar la materia?
                  </span>
                </h1>
                <div className="mt-9">
                  {/* Crema, no blanco puro: el blanco sobre ciruela se recorta
                      como un parche pegado. La sombra es ancha y difusa para que
                      flote en vez de estar encajado. Texto ciruela oscura sobre
                      crema: 9.34:1.

                      `!h-auto` no es adorno: el Button de shadcn trae `h-9`
                      (36 px fijos) y con `box-sizing: border-box` esa altura es
                      menor que el relleno, así que la caja de contenido se queda
                      en cero y el texto se desborda del botón. */}
                  <Button
                    asChild
                    className="!h-auto rounded-2xl bg-crema !text-primary-ink font-work-sans font-semibold text-[24px] sm:text-[30px] px-8 py-5 sm:px-12 sm:py-6 shadow-[0_22px_45px_-14px_rgba(28,12,22,0.6)] text-center transition-transform duration-200 hover:-translate-y-0.5 w-full sm:w-auto"
                  >
                    <Link href="/calcular">Calcular mi materia</Link>
                  </Button>
                </div>
                <p className="text-16-medium !text-white/85 mt-4">
                  No pide cuenta para calcular una materia.
                </p>
              </Aparece>
            </div>
          </section>

        </div>

        {/* ── 2 · QUÉ ES ─ PAPEL ──────────────────────────────────────────
            Tres puntos con ícono para escanear en tres segundos, la calculadora
            al lado ilustrando justo eso, y DEBAJO el párrafo de propósito entero
            y literal: es el texto que aprobó la verificación de marca de Google.
            Los puntos lo reorganizan, no lo sustituyen. NO CAMBIARLO NI
            QUITARLO. */}
        <section className="bg-superficie">
          <div className="max-w-5xl mx-auto px-5 py-14 sm:py-24">
            <Aparece className="text-center">
              <Etiqueta>Qué es</Etiqueta>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-tinta tracking-tight mt-3 text-balance">
                Tu expediente, en números que se entienden
              </h2>
            </Aparece>

            {/* La muestra va a la IZQUIERDA en escritorio (sm:order-1) para
                arrancar el zigzag; en móvil se apila detrás de los puntos, que
                es el orden en que conviene leerlos. */}
            <div className="mt-10 sm:mt-16 grid gap-10 sm:grid-cols-2 sm:gap-14 sm:items-center">
              <ul className="space-y-8 list-none p-0 sm:order-2">
                {QUE_ES.map((p, i) => {
                  const Icono = p.icono;
                  return (
                    <li key={p.titulo}>
                      <Aparece retrasoMs={i * 80}>
                        <div className="flex gap-4">
                          <span
                            className="inline-flex w-11 h-11 rounded-xl bg-primary-100 !text-primary-ink items-center justify-center shrink-0"
                            aria-hidden
                          >
                            <Icono size={21} strokeWidth={1.75} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[20px] font-extrabold text-tinta tracking-tight">
                              {p.titulo}
                            </p>
                            <p className="text-16-medium !text-black-300 mt-2 leading-relaxed">
                              {p.texto}
                            </p>
                          </div>
                        </div>
                      </Aparece>
                    </li>
                  );
                })}
              </ul>

              <Aparece retrasoMs={120} className="sm:order-1">
                <figure className="m-0">
                  <MuestraProyeccion />
                  <figcaption className="text-14-normal !text-black-300 mt-3 text-center">
                    La calculadora, con el objetivo puesto en B. Datos de ejemplo.
                  </figcaption>
                </figure>
              </Aparece>
            </div>

            <Aparece>
              <p className="text-14-normal !text-black-300 mt-12 sm:mt-16 max-w-2xl mx-auto text-center leading-relaxed border-t border-hairline pt-6">
                CalcuNota es una herramienta gratuita para{" "}
                <strong className="font-semibold">estudiantes universitarios de Panamá</strong>.
                Calcula tu índice académico, proyecta qué notas necesitas para alcanzar tu objetivo y
                lleva el seguimiento de tu avance de carrera.
              </p>
            </Aparece>
          </div>
        </section>

        {/* ── 3 · POR QUÉ EXISTE ─ OSCURO ─────────────────────────────────
            El fondo ya le da todo el peso; encima, la cita a la izquierda con
            comillas enormes y muy tenues detrás. Al lado, en escritorio, el
            aviso de fundamental aprobada con D: es EXACTAMENTE el caso del que
            habla la cita, no una ilustración genérica. */}
        <section className="fondo-profundo fondo-profundo--problema">
          <div className="max-w-5xl mx-auto px-5 py-16 sm:py-28">
            <div className="grid gap-10 sm:grid-cols-[1.15fr_1fr] sm:gap-14 sm:items-center">
              <Aparece>
                <Etiqueta claro>El problema</Etiqueta>
                <figure className="relative m-0 mt-10">
                  {/* Comillas decorativas: enormes, casi invisibles, detrás del
                      texto. Fuera del árbol accesible; la cita ya es un
                      <blockquote>.

                      Van en SERIE, no en Work Sans: a este tamaño la comilla de
                      la fuente de la app es un bloque macizo y se lee como un
                      glifo que no cargó. El desplazamiento negativo se queda
                      dentro del px-5 del contenedor a propósito: si se saliera,
                      abriría barra de desplazamiento horizontal en móvil. */}
                  <span
                    className="absolute -top-12 -left-2 font-serif text-[160px] leading-none !text-white/[0.09] select-none pointer-events-none"
                    aria-hidden
                  >
                    &ldquo;
                  </span>
                  <blockquote className="relative text-[26px] sm:text-[36px] font-bold !text-white leading-[1.2] tracking-tight text-balance">
                    Vi a compañeros retirar materias que podían aprobar, y aprobar con D materias que
                    después les bloquearon la graduación.
                  </blockquote>
                  {/* La frase que remata va suelta y en el rosa del titular: es
                      la conclusión, no una línea más de la cita. */}
                  <p className="relative text-[24px] sm:text-[32px] font-extrabold text-[#F5D8E5] leading-tight tracking-tight mt-5">
                    Nadie les había hecho la cuenta.
                  </p>
                  <figcaption className="relative mt-8 flex items-center gap-3">
                    <span
                      className="w-11 h-11 rounded-full bg-white/10 border border-white/25 flex items-center justify-center text-[18px] font-extrabold !text-white shrink-0"
                      aria-hidden
                    >
                      J
                    </span>
                    <span>
                      <span className="block text-16-medium font-semibold !text-white">Jesús</span>
                      <span className="block text-14-normal !text-white/85">
                        estudiante y autor de la app
                      </span>
                    </span>
                  </figcaption>
                </figure>
                <p className="text-16-medium !text-white/85 mt-8 leading-relaxed max-w-lg">
                  La información existía —estaba en el reglamento y en su historial—, pero repartida y
                  en un formato que nadie se pone a descifrar en semana de parciales. CalcuNota hace
                  esa cuenta por ti, con tus números.
                </p>
              </Aparece>

              <Aparece retrasoMs={120}>
                <figure className="m-0">
                  <MuestraFundamental />
                  <figcaption className="text-14-normal !text-white/85 mt-3 text-center">
                    El aviso que nadie recibió a tiempo. Datos de ejemplo.
                  </figcaption>
                </figure>
              </Aparece>
            </div>
          </div>
        </section>

        {/* ── 4 · QUÉ HACE ─ PAPEL ────────────────────────────────────────
            Las tres frases gancho en columna, y al lado la muestra del
            optimizador. La muestra vuelve a la izquierda para cerrar el zigzag
            (qué es → izquierda, el problema → derecha, aquí → izquierda). */}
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

            <div className="mt-10 sm:mt-16 grid gap-10 sm:grid-cols-2 sm:gap-14 sm:items-center">
              <ul className="space-y-8 list-none p-0 sm:order-2">
                {CAPACIDADES.map((c, i) => {
                  const Icono = c.icono;
                  return (
                    <li key={c.frase}>
                      <Aparece retrasoMs={i * 80}>
                        <div className="flex gap-4">
                          <span
                            className="inline-flex w-11 h-11 rounded-xl bg-primary-100 !text-primary-ink items-center justify-center shrink-0"
                            aria-hidden
                          >
                            <Icono size={21} strokeWidth={1.75} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[20px] sm:text-[24px] font-extrabold !text-primary-ink leading-[1.2] tracking-tight text-balance">
                              {c.frase}
                            </p>
                            <p className="text-16-medium !text-black-300 mt-2 leading-relaxed">
                              {c.texto}
                            </p>
                          </div>
                        </div>
                      </Aparece>
                    </li>
                  );
                })}
              </ul>

              <Aparece retrasoMs={120} className="sm:order-1">
                <figure className="m-0">
                  <MuestraRepeticiones />
                  <figcaption className="text-14-normal !text-black-300 mt-3 text-center">
                    El optimizador de repeticiones. Datos de ejemplo.
                  </figcaption>
                </figure>
              </Aparece>
            </div>
          </div>
        </section>

        {/* ── 5 · CÓMO EMPEZAR ─ CREMA ────────────────────────────────────
            Tres pasos EN FILA, cada uno con su número grande y tenue detrás del
            título como ancla visual. El borde es `borde`, no `hairline`: crema
            sobre papel es un salto pequeño y sin él el corte se pierde. */}
        <section className="bg-crema border-y border-borde">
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

        {/* ── 6 · PRIVACIDAD ─ tarjeta con borde propio, MÁS ESTRECHA ──────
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

        {/* ── 7 · CIERRE ─ OSCURO ─────────────────────────────────────────
            El tercer bloque oscuro. Su luz sube desde abajo, justo detrás del
            botón, que es lo último que se ve. El botón se invierte a crema por
            la misma razón que el del encabezado. */}
        <section className="fondo-profundo fondo-profundo--cierre">
          <div className="max-w-2xl mx-auto px-5 py-16 sm:py-28 text-center">
            <Aparece>
              <Etiqueta claro>Empieza aquí</Etiqueta>
              <h2 className="text-[28px] sm:text-[38px] font-extrabold !text-white tracking-tight mt-3 text-balance">
                Haz la cuenta antes de decidir
              </h2>
              <p className="text-16-medium !text-white/85 mt-4 max-w-md mx-auto leading-relaxed">
                Empieza por una materia. Si te sirve, sube tu historial y ve tu carrera completa.
              </p>
              <div className="mt-8">
                <Button
                  asChild
                  className="!h-auto rounded-2xl bg-crema !text-primary-ink font-work-sans font-semibold text-[24px] sm:text-[30px] px-8 py-5 sm:px-12 sm:py-6 shadow-[0_22px_45px_-14px_rgba(28,12,22,0.6)] text-center transition-transform duration-200 hover:-translate-y-0.5 w-full sm:w-auto"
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

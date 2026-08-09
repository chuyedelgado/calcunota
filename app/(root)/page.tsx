import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Button } from "@/components/ui/button";
import { iniciarSesion } from "./nav-actions";
import {
  MuestraFundamental,
  MuestraProyeccion,
  MuestraRepeticiones,
} from "./MuestrasLanding";

// Los tres ejemplos son CONCRETOS y numéricos a propósito: "necesitas 78 en el
// final" comunica lo que hace la app mucho mejor que "proyección de notas". Cada
// uno va con el panel real de la pantalla donde aparece, con datos de ejemplo.
const EJEMPLOS = [
  {
    id: "proyeccion",
    titulo: "Cuánto necesitas exactamente",
    texto:
      "Pones las notas que ya tienes y te dice qué te falta sacar en lo que queda. Sin regla de tres a mano, sin quedarte con la duda.",
    frase: "Necesitas 78 en el final para asegurar la B.",
    muestra: <MuestraProyeccion />,
    pieDeFoto: "La calculadora, con el objetivo puesto en B.",
  },
  {
    id: "repetir",
    titulo: "Qué te conviene repetir",
    texto:
      "No todas las repeticiones rinden igual. Repetir una D borra la nota anterior del cálculo; repetir una F la mantiene, así que sube mucho menos. La app te dice cuánto sube cada una antes de que gastes un semestre.",
    frase: "Repetir Cálculo I te sube el índice 0.12.",
    muestra: <MuestraRepeticiones />,
    pieDeFoto: "El optimizador de repeticiones.",
  },
  {
    id: "fundamental",
    titulo: "Lo que nadie te avisa a tiempo",
    texto:
      "En las materias fundamentales, aprobar con D te deja avanzar a las que dependen de ella, pero no te deja graduarte. Mucha gente se entera al final. La app te lo dice el día que metes la nota.",
    frase: "Aprobaste con D una fundamental: avanzas, pero no te gradúas.",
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

export default async function Home() {
  const session = await auth();
  if (session?.user) {
    redirect("/semestre");
  }

  const cta = (
    <Button asChild className="calcular_btn !text-[22px] !p-5 sm:!text-[26px] sm:!p-6 w-full sm:w-auto">
      <Link href="/calcular">Calcular mi materia</Link>
    </Button>
  );

  return (
    <div className="min-h-screen">
      {/* Header propio de la landing */}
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
        {/* 1 · ENCABEZADO.
            El <h1> lleva el NOMBRE y la promesa, y debajo va el párrafo de
            propósito. Los dos los aprobó la verificación de marca de Google y NO
            se tocan: cambiarlos arriesga tener que pasarla otra vez.

            En móvil el botón tiene que verse sin desplazarse, así que el espacio
            superior es corto (pt-8) y crece en pantallas grandes. */}
        <section className="max-w-2xl mx-auto px-5 text-center pt-8 sm:pt-14 pb-12">
          <p className="text-[12px] uppercase tracking-[0.12em] font-bold !text-primary-ink">
            Gratis · sin registrarte
          </p>
          <h1 className="mt-3 text-balance">
            <span className="block text-[38px] sm:text-[52px] font-extrabold leading-[1.05] tracking-tight text-tinta">
              CalcuNota
            </span>
            <span className="block text-[22px] sm:text-[28px] font-bold leading-tight tracking-tight text-tinta mt-2">
              ¿Vas a pasar la materia?
            </span>
          </h1>
          <p className="text-16-medium !text-black-300 mt-4 max-w-xl mx-auto leading-relaxed">
            CalcuNota es una herramienta gratuita para{" "}
            <strong className="font-semibold text-tinta">estudiantes universitarios de Panamá</strong>. Calcula tu
            índice académico, proyecta qué notas necesitas para alcanzar tu objetivo y lleva el
            seguimiento de tu avance de carrera.
          </p>
          <div className="mt-7">{cta}</div>
          <p className="text-14-normal !text-black-300 mt-3">
            No pide cuenta para calcular una materia.
          </p>
        </section>

        {/* 2 · POR QUÉ EXISTE. En primera persona, breve, sin adornos. Es la
            sección que da cercanía: explica que esto salió de ver a gente real
            tomar malas decisiones, no de una idea de producto. */}
        <section className="bg-crema border-y border-hairline">
          <div className="max-w-2xl mx-auto px-5 py-12 sm:py-14">
            <p className="text-[12px] uppercase tracking-[0.12em] font-bold !text-primary-ink mb-3">
              Por qué existe
            </p>
            <blockquote className="text-20-medium sm:text-[22px] text-tinta leading-relaxed font-medium">
              Vi a compañeros retirar materias que podían aprobar, y aprobar con D materias que
              después les bloquearon la graduación.
              <span className="block mt-3">Nadie les había hecho la cuenta.</span>
            </blockquote>
            <p className="text-16-medium !text-black-300 mt-5 leading-relaxed">
              La información existía —estaba en el reglamento y en su historial—, pero repartida y en
              un formato que nadie se pone a descifrar en semana de parciales. CalcuNota hace esa
              cuenta por ti, con tus números.
            </p>
            <p className="text-14-normal !text-black-300 mt-4">— Jesús, estudiante y autor de la app</p>
          </div>
        </section>

        {/* 3 · QUÉ HACE, con ejemplos concretos y el panel real al lado. */}
        <section className="max-w-5xl mx-auto px-5 py-12 sm:py-16">
          <h2 className="text-30-bold text-tinta text-center mb-3">Lo que vas a saber</h2>
          <p className="text-16-medium !text-black-300 text-center max-w-xl mx-auto mb-10">
            Tres cosas que cambian decisiones, con tus notas reales.
          </p>

          <div className="space-y-12 sm:space-y-16">
            {EJEMPLOS.map((e, i) => (
              <div key={e.id} className="grid gap-6 sm:grid-cols-2 sm:items-center sm:gap-10">
                {/* En pantallas grandes se alternan lado y lado para que la
                    lectura no caiga siempre en la misma columna. */}
                <div className={i % 2 === 1 ? "sm:order-2" : undefined}>
                  <p className="text-20-medium font-bold text-tinta">{e.titulo}</p>
                  <p className="text-[19px] sm:text-20-medium font-semibold text-tinta mt-3 leading-snug">
                    “{e.frase}”
                  </p>
                  <p className="text-16-medium !text-black-300 mt-3 leading-relaxed">{e.texto}</p>
                </div>
                <figure className={i % 2 === 1 ? "sm:order-1 m-0" : "m-0"}>
                  {e.muestra}
                  <figcaption className="text-14-normal !text-black-300 mt-2 text-center">
                    {e.pieDeFoto} Datos de ejemplo.
                  </figcaption>
                </figure>
              </div>
            ))}
          </div>
        </section>

        {/* 4 · CÓMO EMPEZAR. Tres pasos y el tiempo real que toma. */}
        <section className="bg-crema border-y border-hairline">
          <div className="max-w-3xl mx-auto px-5 py-12 sm:py-16">
            <h2 className="text-30-bold text-tinta text-center mb-2">Empezar toma dos minutos</h2>
            <p className="text-16-medium !text-black-300 text-center mb-10">
              Lo que más tarda es encontrar el PDF en el portal.
            </p>
            <ol className="grid gap-4 sm:grid-cols-3 list-none p-0">
              {PASOS.map((p) => (
                <li key={p.n} className="tarjeta p-5">
                  <span
                    className="inline-flex w-8 h-8 rounded-full bg-primary-100 !text-primary-ink font-bold items-center justify-center text-16-medium"
                    aria-hidden
                  >
                    {p.n}
                  </span>
                  <p className="text-16-medium font-bold text-tinta mt-3">{p.titulo}</p>
                  <p className="text-14-normal !text-black-300 mt-1 leading-relaxed">{p.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 5 · PRIVACIDAD. Van a subir su expediente: esto no puede estar solo en
            el pie en letra pequeña. */}
        <section className="max-w-2xl mx-auto px-5 py-12 sm:py-16">
          <div className="tarjeta p-6 sm:p-7">
            <h2 className="text-20-medium font-bold text-tinta">Tus notas son tuyas</h2>
            <ul className="mt-4 space-y-3 list-none p-0">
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
            <p className="text-14-normal !text-black-300 mt-5">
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
        </section>

        {/* 6 · CIERRE, con el mismo botón del inicio. */}
        <section className="max-w-2xl mx-auto px-5 pb-16 sm:pb-20 text-center">
          <h2 className="text-30-bold text-tinta mb-3">Haz la cuenta antes de decidir</h2>
          <p className="text-16-medium !text-black-300 mb-7 max-w-lg mx-auto">
            Empieza por una materia. Si te sirve, sube tu historial y ve tu carrera completa.
          </p>
          {cta}
        </section>
      </main>
    </div>
  );
}

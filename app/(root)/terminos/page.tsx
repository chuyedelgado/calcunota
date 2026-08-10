import Link from "next/link";
import type { Metadata } from "next";
import PaginaLegal, { type SeccionLegal } from "@/components/PaginaLegal";

export const metadata: Metadata = {
  title: "Términos de uso · CalcuNota",
  description: "Las condiciones para usar CalcuNota, en lenguaje claro.",
};

const CORREO = "car1234da@gmail.com";
const enlace = "font-semibold !text-primary-ink underline underline-offset-2";

// Mismo texto que ya estaba publicado; aquí solo cambia la presentación.
const SECCIONES: SeccionLegal[] = [
  {
    id: "que-es",
    titulo: "Qué es y qué no es",
    contenido: (
      <p>
        Es una herramienta de apoyo para llevar tus notas y proyectar tu índice. Seguimos las reglas
        de calificación de tu universidad lo más fielmente posible, pero{" "}
        <strong className="font-semibold">la fuente oficial de tu expediente es la universidad</strong>
        . Usa CalcuNota para planear; confirma siempre con tu historial oficial antes de tomar una
        decisión importante.
      </p>
    ),
  },
  {
    id: "cuenta",
    titulo: "Tu cuenta y tus datos",
    contenido: (
      <p>
        Entras con tu cuenta de Google. Los datos que cargas (materias, notas, profesores) son tuyos y
        bajo tu responsabilidad: entre más cuidadoso seas al ingresarlos, más útiles serán los
        cálculos. Puedes{" "}
        <Link href="/perfil" className={enlace}>
          eliminar tu cuenta
        </Link>{" "}
        y todos tus datos cuando quieras. Cómo tratamos tu información está en la{" "}
        <Link href="/privacidad" className={enlace}>
          Política de privacidad
        </Link>
        .
      </p>
    ),
  },
  {
    id: "garantias",
    titulo: "Sin garantías absolutas",
    contenido: (
      <p>
        Ponemos cuidado en que los cálculos sean correctos, pero CalcuNota se ofrece “tal cual”, y
        puede tener errores o interrupciones. No nos hacemos responsables de decisiones tomadas solo
        con base en la app: la última palabra la tiene tu expediente oficial.
      </p>
    ),
  },
  {
    id: "uso-justo",
    titulo: "Uso justo",
    contenido: (
      <p>
        Usa la app para lo que es: llevar tu propio expediente. No intentes dañar el servicio, acceder
        a datos de otros ni usarla para fines distintos.
      </p>
    ),
  },
  {
    id: "cambios",
    titulo: "Cambios",
    contenido: (
      <p>
        Si cambiamos estos términos, actualizaremos la fecha de arriba. Si el cambio es importante, te
        avisaremos dentro de la app.
      </p>
    ),
  },
  {
    id: "contacto",
    titulo: "Contacto",
    contenido: (
      <p>
        ¿Un problema o una duda? Escríbenos a{" "}
        <a href={`mailto:${CORREO}`} className={enlace}>
          {CORREO}
        </a>
        . Leemos todo.
      </p>
    ),
  },
];

export default function TerminosPage() {
  return (
    <PaginaLegal
      etiqueta="Documento legal"
      titulo="Términos de uso"
      actualizado="3 de agosto de 2026"
      entradilla={
        <p>
          CalcuNota es una herramienta gratuita para estudiantes universitarios de Panamá. Es un
          proyecto personal e independiente, sin afiliación ni respaldo de ninguna universidad. Al
          usarla, aceptas estos términos.{" "}
          <strong className="font-semibold">Son cortos y en español claro a propósito.</strong>
        </p>
      }
      secciones={SECCIONES}
      otroDocumento={{ href: "/privacidad", texto: "Política de privacidad" }}
    />
  );
}

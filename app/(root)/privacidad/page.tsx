import Link from "next/link";
import type { Metadata } from "next";
import PaginaLegal, { type SeccionLegal } from "@/components/PaginaLegal";

export const metadata: Metadata = {
  title: "Política de privacidad · CalcuNota",
  description: "Qué datos guarda CalcuNota, para qué, y cómo eliminarlos.",
};

const CORREO = "car1234da@gmail.com";
const enlace = "font-semibold !text-primary-ink underline underline-offset-2";

// El TEXTO es el mismo que ya estaba publicado: aquí solo cambia la
// presentación. Cambiar la redacción de un documento legal exige mover también
// la fecha de "última actualización", y eso es otra tarea.
const SECCIONES: SeccionLegal[] = [
  {
    id: "quien",
    titulo: "Quién está detrás",
    contenido: (
      <p>
        CalcuNota es un proyecto personal e independiente, operado por{" "}
        <strong className="font-semibold">Jesús Delgado</strong>, estudiante universitario en Panamá.
        No está afiliado a ninguna universidad ni respaldado por ellas. Para cualquier consulta sobre
        tus datos:{" "}
        <a href={`mailto:${CORREO}`} className={enlace}>
          {CORREO}
        </a>
        .
      </p>
    ),
  },
  {
    id: "que-guardamos",
    titulo: "Qué datos guardamos",
    contenido: (
      <ul className="space-y-3 list-disc pl-5">
        <li>
          <strong className="font-semibold">Tu correo y tu nombre</strong>, de tu cuenta de Google,
          para identificar tu perfil. No pedimos contraseña: entras con Google.
        </li>
        <li>
          <strong className="font-semibold">Tu perfil académico</strong>: universidad, facultad,
          carrera, plan de estudio y año de ingreso.
        </li>
        <li>
          <strong className="font-semibold">Tu expediente</strong>: las materias que cargas o
          importas, sus notas, los periodos y los profesores que anotes.
        </li>
      </ul>
    ),
  },
  {
    id: "para-que",
    titulo: "Para qué los usamos",
    contenido: (
      <p>
        Solo para lo que ves en la app: calcular tu índice acumulado, proyectar qué necesitas para tu
        objetivo y darte recomendaciones sobre tus propias materias. Nada más. No te mandamos
        publicidad ni correos que no pediste.
      </p>
    ),
  },
  {
    id: "con-quien",
    titulo: "Con quién los compartimos",
    contenido: (
      <p>
        Con nadie.{" "}
        <strong className="font-semibold">
          No compartimos tus datos con terceros y no los vendemos
        </strong>
        , nunca. Se guardan en nuestra base de datos (alojada en Neon) y en el servicio de
        autenticación de Google, que confirma que la cuenta es tuya. Neon y Google son proveedores de
        infraestructura; sus servidores están fuera de Panamá.
      </p>
    ),
  },
  {
    id: "cuanto-tiempo",
    titulo: "Cuánto los conservamos",
    contenido: (
      <>
        <p>
          Mientras tengas tu cuenta. Cuando la eliminas, tu perfil y tu expediente se borran de
          inmediato de nuestra base de datos. Los respaldos automáticos de seguridad pueden conservar
          una copia unos días más antes de rotarse; no se consultan salvo para recuperar el servicio
          ante una falla.
        </p>
        <p>
          Los nombres de profesores que hayas agregado quedan en el catálogo compartido de la app, sin
          ninguna relación contigo.
        </p>
      </>
    ),
  },
  {
    id: "como-eliminas",
    titulo: "Cómo eliminas tus datos",
    contenido: (
      <p>
        Tú mandas. Desde{" "}
        <Link href="/perfil" className={enlace}>
          tu perfil
        </Link>{" "}
        puedes eliminar tu cuenta cuando quieras. Al eliminarla se borran tu perfil, tu expediente
        completo, tus notas y tu vínculo con Google. No hay que pedírnoslo ni esperar.
      </p>
    ),
  },
  {
    id: "estadisticas",
    titulo: "Estadísticas anónimas (a futuro)",
    contenido: (
      <p>
        Más adelante queremos mostrar estadísticas útiles —por ejemplo, cómo suele ir una materia con
        cierto profesor— usando datos{" "}
        <strong className="font-semibold">agregados y anonimizados</strong>: números juntando a muchos
        estudiantes, sin tu nombre, tu correo ni nada que te identifique. Nunca se mostrará tu
        expediente individual. Te lo decimos desde ahora para que quede claro.
      </p>
    ),
  },
  {
    id: "contacto",
    titulo: "Contacto",
    contenido: (
      <p>
        Para eliminar tus datos no necesitas escribirnos: lo haces tú mismo desde{" "}
        <Link href="/perfil" className={enlace}>
          tu perfil
        </Link>
        . Para cualquier otra duda sobre tu información, escríbenos a{" "}
        <a href={`mailto:${CORREO}`} className={enlace}>
          {CORREO}
        </a>
        .
      </p>
    ),
  },
];

export default function PrivacidadPage() {
  return (
    <PaginaLegal
      etiqueta="Documento legal"
      titulo="Política de privacidad"
      actualizado="3 de agosto de 2026"
      entradilla={
        <p>
          CalcuNota es una herramienta para estudiantes universitarios de Panamá que calcula tu índice
          y te dice qué notas necesitas. Para eso guardamos algunos datos tuyos. Aquí te decimos
          exactamente cuáles, para qué, y cómo borrarlos.{" "}
          <strong className="font-semibold">Sin letra chica.</strong>
        </p>
      }
      secciones={SECCIONES}
      otroDocumento={{ href: "/terminos", texto: "Términos de uso" }}
    />
  );
}

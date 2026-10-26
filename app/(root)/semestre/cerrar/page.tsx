import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { nombrePeriodo, periodoDeFecha } from "@/lib/calculos";
import { propuestaDeCierre } from "@/lib/resultadoCurso";
import { parseAnioPeriodo, parseTipoPeriodo } from "../periodo";
import CerrarSemestreForm, { type CursoAcerrar } from "./CerrarSemestreForm";

export default async function CerrarSemestrePage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string; tipo?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/");
  }
  const perfil = await prisma.perfilEstudiante.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!perfil) {
    redirect("/onboarding");
  }

  const actual = periodoDeFecha();
  const sp = await searchParams;
  const anio = sp.anio != null ? parseAnioPeriodo(sp.anio, actual.anio) : actual.anio;
  const tipo = sp.tipo != null ? parseTipoPeriodo(sp.tipo) : actual.tipo;

  const cursos = await prisma.curso.findMany({
    where: { perfilId: perfil.id, estado: "EN_CURSO", periodo: { anio, tipo } },
    select: {
      id: true,
      creditos: true,
      fundamental: true,
      materia: { select: { codigo: true, nombre: true } },
      // Raíces con sus subsecciones, como en semestre/page.tsx. Sin el filtro,
      // un laboratorio llegaba plano: el grupo sin notas impedía proponer nota y
      // sus subsecciones se sumaban con su porcentaje relativo como si fuera total.
      secciones: {
        where: { seccionPadreId: null },
        select: {
          nombre: true,
          porcentaje: true,
          cantidad: true,
          notas: { select: { puntaje: true, puntajeMax: true } },
          subsecciones: {
            select: {
              nombre: true,
              porcentaje: true,
              cantidad: true,
              notas: { select: { puntaje: true, puntajeMax: true } },
            },
          },
        },
      },
    },
    orderBy: { materia: { codigo: "asc" } },
  });

  const items: CursoAcerrar[] = cursos.map((c) => {
    const { propuesta, notaActual, algunaNota } = propuestaDeCierre(c.secciones);
    return {
      id: c.id,
      codigo: c.materia.codigo,
      nombre: c.materia.nombre,
      creditos: c.creditos,
      fundamental: c.fundamental,
      propuesta,
      // Lo asegurado hasta ahora, para orientar cuando faltan notas. Solo si ya
      // hay algo anotado: un "vas en 0" de un esquema vacío no dice nada.
      vasEn: propuesta === null && algunaNota ? notaActual : null,
    };
  });

  return (
    <section className="section_container max-w-2xl">
      <Link
        href={`/semestre?anio=${anio}&tipo=${tipo}`}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-primary-100 text-14-normal font-semibold !text-primary-ink hover:bg-primary/15 transition-colors"
      >
        <span aria-hidden="true">←</span> Volver a mi semestre
      </Link>
      <h1 className="text-30-bold mt-4 mb-1 text-tinta">Cerrar semestre</h1>
      <p className="text-16-medium text-black-300 mb-8">{nombrePeriodo(anio, tipo)}</p>

      {items.length === 0 ? (
        <div className="tarjeta p-8 text-center">
          <p className="text-20-medium">No hay materias en curso en este periodo.</p>
        </div>
      ) : (
        <CerrarSemestreForm cursos={items} anio={anio} tipo={tipo} />
      )}
    </section>
  );
}

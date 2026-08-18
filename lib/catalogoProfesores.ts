import { prisma } from "@/lib/prisma";

/**
 * El catálogo de profesores, de solo lectura para el estudiante.
 *
 * QUÉ PASÓ. `Profesor` es el único sitio de la app donde un usuario escribe un
 * dato que OTROS ven: el nombre acaba en el desplegable de todos los estudiantes
 * de la universidad y en la calculadora pública, que ni siquiera pide sesión. Un
 * usuario metió nombres ficticios y obscenos, y desde la app no había forma de
 * deshacerlo. `validarNombreProfesor()` comprobaba la FORMA del nombre (letras,
 * longitud), y eso no atrapa un insulto bien escrito: el problema no era el
 * formato, era que cualquiera pudiera dar de alta una fila en un catálogo
 * compartido.
 *
 * CÓMO SE CIERRA. El estudiante ya no aporta un NOMBRE, sino que elige un ID de
 * la lista. El servidor solo acepta identificadores que ya existan, sean de su
 * universidad y estén marcados como `verificado`. Nada de lo que mande crea
 * filas. Los seis `upsert` que había repartidos por las acciones se sustituyen
 * por `resolverProfesor()`.
 *
 * POR QUÉ `verificado` Y NO BORRAR SIN MÁS. El campo ya existía en el esquema
 * (`schema.prisma:265`), así que no hizo falta migración. Y filtrar por él es
 * reversible: los nombres inventados desaparecen de TODAS las listas en cuanto
 * se despliega, sin haber borrado todavía nada. El borrado va aparte, y es
 * seguro porque `Curso.profesorId` es opcional y sin cascada: al borrar un
 * profesor el campo queda en `null` y no se pierde ningún curso ni ninguna nota.
 *
 * ESTE MÓDULO ES DE SERVIDOR: importa Prisma. La validación pura de nombres
 * sigue en `lib/profesor.ts`, que no toca la base y la usa el cargador del
 * listado oficial.
 */

export type ProfesorOpcion = { id: string; nombre: string };

/** Los profesores que un estudiante puede elegir. Solo los verificados. */
export async function profesoresElegibles(universidadId: string): Promise<ProfesorOpcion[]> {
  return prisma.profesor.findMany({
    where: { universidadId, verificado: true },
    select: { id: true, nombre: true },
    orderBy: { nombre: "asc" },
  });
}

export type ProfesorResuelto = { ok: true; id: string | null } | { ok: false; error: string };

/**
 * Traduce lo que manda el cliente a un id de profesor utilizable.
 *
 * Vacío devuelve `null` y es correcto: el profesor es opcional en todos los
 * flujos, y con la lista aún corta lo normal es que muchas materias se guarden
 * sin él. Bloquear por eso sería peor que el problema original.
 *
 * Un id que NO resuelve es un error explícito, no un `null` silencioso. Solo
 * puede pasar por dos motivos —la página quedó abierta y el profesor ya no está,
 * o alguien llama a la acción a mano— y en ambos conviene decirlo en vez de
 * guardar la materia sin profesor como si nada.
 */
export async function resolverProfesor(
  universidadId: string,
  profesorId: string | null | undefined,
): Promise<ProfesorResuelto> {
  const id = String(profesorId ?? "").trim();
  if (!id) return { ok: true, id: null };

  const prof = await prisma.profesor.findFirst({
    where: { id, universidadId, verificado: true },
    select: { id: true },
  });
  if (!prof) {
    return {
      ok: false,
      error: "Ese profesor ya no está disponible. Vuelve a elegirlo de la lista.",
    };
  }
  return { ok: true, id: prof.id };
}

/**
 * Igual que `resolverProfesor` pero para varios de golpe, que es lo que hace
 * falta al armar un semestre o al guardar las secciones de laboratorio. Resuelve
 * TODOS antes de escribir nada: así un id malo no deja el semestre a medio armar.
 */
export async function resolverProfesores(
  universidadId: string,
  ids: (string | null | undefined)[],
): Promise<{ ok: true; porId: Map<string, string> } | { ok: false; error: string }> {
  const pedidos = [...new Set(ids.map((x) => String(x ?? "").trim()).filter(Boolean))];
  if (pedidos.length === 0) return { ok: true, porId: new Map() };

  const encontrados = await prisma.profesor.findMany({
    where: { id: { in: pedidos }, universidadId, verificado: true },
    select: { id: true },
  });
  if (encontrados.length !== pedidos.length) {
    return {
      ok: false,
      error: "Alguno de los profesores elegidos ya no está disponible. Vuelve a elegirlo.",
    };
  }
  return { ok: true, porId: new Map(encontrados.map((p) => [p.id, p.id])) };
}

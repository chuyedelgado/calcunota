"use server";

import { buscar, normalizar } from "@/lib/texto";
import { materiasConPlanPorNombreUniversidad, profesoresDeUniversidadPorNombre } from "@/lib/catalogo";
import { deduplicarOfrecidas, nombresAmbiguos } from "@/lib/materiasOfrecidas";
import { aliasDeMateria } from "@/lib/alias";
import { consumirLimite, ipDeLaPeticion } from "@/lib/limite";

// Búsquedas públicas del catálogo (solo lectura, sin sesión). Para los combobox
// "elegir o escribir" del asistente anónimo.
//
// El filtrado se hace en memoria con lib/texto para tolerar tildes, mayúsculas,
// puntuación, orden libre de términos y equivalencia de romanos ("fisica 2"
// encuentra "Física II"), cosa que el `contains` de Postgres no resuelve.
//
// La universidad se elige primero: las materias y los profesores dependen de
// ella. Se recibe por NOMBRE (así llegan al asistente) y acota la consulta.

// Estas dos son PÚBLICAS y sin sesión: el catálogo se lee de la caché de
// lib/catalogo.ts, no de la base en cada llamada. La consulta se acota también
// por longitud para no gastar trabajo en cadenas absurdas.
const MAX_CONSULTA = 80;
const MAX_SUGERENCIAS = 8;

export async function buscarMateriasPublico(
  query: string,
  universidad?: string,
  incluirAnteriores = false,
): Promise<string[]> {
  const q = query.trim().slice(0, MAX_CONSULTA);
  const uni = universidad?.trim().slice(0, MAX_CONSULTA);
  // Sin universidad no se puede filtrar el catálogo: el asistente deshabilita el
  // campo, pero por si acaso aquí tampoco se ofrece nada que confunda.
  if (q.length < 2 || !uni) return [];
  // Sin sesión, la clave es la IP: antiabuso oportunista (ver lib/limite.ts).
  // La lista vacía es la degradación natural de un combobox de sugerencias.
  const { permitido } = await consumirLimite("busquedaPublica", await ipDeLaPeticion());
  if (!permitido) return [];

  const todas = await materiasConPlanPorNombreUniversidad(uni);
  // Por defecto solo planes vigentes: es el pénsum del 95% de los estudiantes y
  // sin esto la misma materia sale repetida una vez por plan.
  const ofrecidas = deduplicarOfrecidas(incluirAnteriores ? todas : todas.filter((m) => m.vigente));
  const ambiguos = nombresAmbiguos(ofrecidas);

  const encontradas = buscar(
    ofrecidas,
    q,
    // SOLO el nombre: si se le cuela el código, siglas() calcula la sigla de
    // "0709 Ecuaciones…" en vez de la de "Ecuaciones…", y "EDO" deja de
    // encontrarla. El código sigue buscándose, por la vía de los alias.
    (m) => m.nombre,
    (m) => `${m.codigo} ${aliasDeMateria(m.nombre)}`,
  ).slice(0, MAX_SUGERENCIAS);

  // Los créditos solo se muestran cuando son lo que distingue dos entradas del
  // mismo nombre. Enseñarlos siempre sería ruido en el caso normal.
  return encontradas.map((m) =>
    ambiguos.has(normalizar(m.nombre))
      ? `${m.codigo} · ${m.nombre} · ${m.creditos} cr`
      : `${m.codigo} · ${m.nombre}`,
  );
}

export async function buscarProfesoresPublico(query: string, universidad?: string): Promise<string[]> {
  const q = query.trim().slice(0, MAX_CONSULTA);
  const uni = universidad?.trim().slice(0, MAX_CONSULTA);
  if (q.length < 2 || !uni) return [];
  const { permitido } = await consumirLimite("busquedaPublica", await ipDeLaPeticion());
  if (!permitido) return [];
  const profes = await profesoresDeUniversidadPorNombre(uni);
  return buscar(profes, q, (n) => n).slice(0, MAX_SUGERENCIAS);
}

// Lo que hace con el expediente "Guardar" en /historial/importar, en memoria.
//
// La acción real (guardarHistorialImportado) escribe en la base dentro de una
// transacción. Aquí se reproduce su efecto sobre una lista de cursos, usando las
// MISMAS piezas que la acción le pasa a Prisma:
//
//  - el filtro de borrado de "reemplazar" (CURSOS_IMPORTADOS de lib/expediente)
//    se evalúa aquí tal cual: es un objeto `where` de Prisma, y este módulo
//    interpreta exactamente las dos formas que admite (`secciones: { none: {} }`
//    y la ausencia de condición);
//  - qué se escribe y qué se conserva lo decide planificarFusion, el código real
//    de lib/fusionHistorial.ts;
//  - la escritura es un upsert por (materia, periodo), la clave única del Curso.
//
// Así los casos de CU-04 prueban la regla de borrado y la de escritura sin base
// de datos (RNF-03).

import { secuenciaDePeriodo } from "../lib/calculos";
import type { CursoDelExpediente } from "./expedienteReal";
import type { ModoImportacion } from "../lib/modoImportacion";
import type { PlanFusion, ItemPorEscribir } from "../lib/fusionHistorial";

type FiltroCurso = { secciones?: { none?: object; some?: object } };

/** ¿El curso cumple el `where` de Prisma con el que se borra? */
export function cumpleFiltro(c: CursoDelExpediente, filtro: FiltroCurso): boolean {
  const s = filtro.secciones;
  if (!s) return true; // sin condición: el deleteMany se lleva todo el perfil
  if (s.none !== undefined) return c.secciones === 0;
  if (s.some !== undefined) return c.secciones > 0;
  throw new Error(`Forma de filtro no prevista: ${JSON.stringify(filtro)}`);
}

const clave = (c: { materiaId: string; periodo: { anio: number; tipo: CursoDelExpediente["periodo"]["tipo"] } }) =>
  `${c.materiaId}|${c.periodo.anio}-${c.periodo.tipo}`;

type Planificador = <T extends ItemPorEscribir>(
  items: T[],
  existentes: { materiaId: string; periodoId: string; secuencia: number; tieneSecciones: boolean }[],
) => PlanFusion<T>;

export type ResultadoImportacion = {
  expediente: CursoDelExpediente[];
  borrados: CursoDelExpediente[];
  conservados: number;
};

export function guardarImportacion(
  existentes: CursoDelExpediente[],
  nuevos: CursoDelExpediente[],
  modo: ModoImportacion,
  filtroDeReemplazo: FiltroCurso,
  planificar: Planificador,
): ResultadoImportacion {
  const borrados = modo === "reemplazar" ? existentes.filter((c) => cumpleFiltro(c, filtroDeReemplazo)) : [];
  const quedan = existentes.filter((c) => !borrados.includes(c));

  const items = nuevos.map((c) => ({
    curso: c,
    materiaId: c.materiaId,
    periodoId: `${c.periodo.anio}-${c.periodo.tipo}`,
    secuencia: secuenciaDePeriodo(c.periodo.anio, c.periodo.tipo),
  }));
  const plan = planificar(
    items,
    quedan.map((c) => ({
      materiaId: c.materiaId,
      periodoId: `${c.periodo.anio}-${c.periodo.tipo}`,
      secuencia: secuenciaDePeriodo(c.periodo.anio, c.periodo.tipo),
      tieneSecciones: c.secciones > 0,
    })),
  );

  // Upsert por (materia, periodo): lo escrito pisa al existente con su clave.
  const escritos = plan.escribir.map((i) => i.curso);
  const pisadas = new Set(escritos.map(clave));
  const expediente = [...quedan.filter((c) => !pisadas.has(clave(c))), ...escritos];
  return { expediente, borrados, conservados: plan.conservados.length };
}

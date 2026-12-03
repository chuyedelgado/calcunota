// El EXPEDIENTE REAL de CU-04 y CU-13, armado igual que lo arma la aplicación
// pero sin base de datos.
//
// Tres fuentes, las tres versionadas en el repositorio y sin datos personales:
//
//  - lib/__fixtures__/historial-real.txt: el texto que unpdf extrae del
//    "Historial de Notas" real de un integrante (34 materias en 7 periodos,
//    índice oficial 3.00 = 360/120). Solo la tabla de notas; las cabeceras con
//    el nombre del estudiante se quitaron (ver lib/__fixtures__/README.md).
//  - scraping_materias/planes_matricula.json: el plan Lic. en Ingeniería de
//    Software M-2024 tal como lo publica el portal de matrícula (203 créditos).
//  - scraping_materias/planes.json + planes_matricula.json: el catálogo de la
//    universidad, del que salen las materias que el estudiante cursó fuera de su
//    plan (las convalidadas).
//
// Las referencias se construyen con las MISMAS reglas que refsDelPlan y
// emparejarContraPlan en app/(root)/historial/importar/actions.ts: sin
// marcadores de electiva, créditos del plan para las del plan y, para el resto,
// los créditos más frecuentes de esa materia en todos los planes. La identidad
// de una materia es su código (en la base, @@unique[universidadId, codigo]).

import { readFileSync } from "node:fs";
import path from "node:path";
import { esMarcadorDeElectiva, type Letra } from "../lib/calculos";
import type { MateriaRef, Emparejamiento } from "../lib/emparejarHistorial";
import type { MateriaPlanAvance } from "../lib/avance";
import type { CursoParaIndice } from "../lib/indice";

// Desde la raíz del repositorio: ejecutar.mjs y Playwright siempre corren ahí.
const leer = (ruta: string) => readFileSync(path.resolve(process.cwd(), ruta), "utf8");

type MateriaJson = { codigo: string; nombre: string; creditos: number; fundamental: boolean };
type PlanJson = { archivo: string; materias: MateriaJson[] };

const PLAN_ARCHIVO = "utp-fisc-ing-software-m2024.pdf";

let cache: { plan: MateriaRef[]; catalogo: MateriaRef[] } | null = null;

function cargar() {
  if (cache) return cache;
  const matricula: PlanJson[] = JSON.parse(leer("scraping_materias/planes_matricula.json"));
  const anteriores: PlanJson[] = JSON.parse(leer("scraping_materias/planes.json"));

  const fuente = matricula.find((p) => p.archivo === PLAN_ARCHIVO);
  if (!fuente) throw new Error(`No está el plan ${PLAN_ARCHIVO} en planes_matricula.json`);

  const plan: MateriaRef[] = fuente.materias
    .filter((m) => !esMarcadorDeElectiva(m.codigo))
    .map((m) => ({
      materiaId: m.codigo,
      codigo: m.codigo,
      nombre: m.nombre,
      creditos: m.creditos,
      fundamental: m.fundamental,
      fuente: "plan" as const,
    }));

  // Créditos más frecuentes de cada código en todos los planes (creditosFrecuentes).
  const frecuencias = new Map<string, Map<number, number>>();
  const nombres = new Map<string, string>();
  for (const p of [...anteriores, ...matricula]) {
    for (const m of p.materias) {
      if (!nombres.has(m.codigo)) nombres.set(m.codigo, m.nombre);
      const f = frecuencias.get(m.codigo) ?? new Map<number, number>();
      f.set(m.creditos, (f.get(m.creditos) ?? 0) + 1);
      frecuencias.set(m.codigo, f);
    }
  }
  const enPlan = new Set(plan.map((m) => m.codigo));
  const catalogo: MateriaRef[] = [...frecuencias.entries()]
    .filter(([codigo]) => !enPlan.has(codigo) && !esMarcadorDeElectiva(codigo))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([codigo, f]) => ({
      materiaId: codigo,
      codigo,
      nombre: nombres.get(codigo)!,
      // Empate: gana el crédito MAYOR, igual que creditosFrecuentes() en
      // lib/catalogo.ts, para que el resultado no dependa del orden.
      creditos: [...f.entries()].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0][0],
      fundamental: false,
      fuente: "catalogo" as const,
    }));

  cache = { plan, catalogo };
  return cache;
}

/** Texto del historial real tal como lo extrae unpdf del PDF del portal. */
export const textoHistorialReal = () => leer("lib/__fixtures__/historial-real.txt");

/** Materias del plan M-2024 del estudiante (fuente "plan"). */
export const planDelEstudianteM2024 = () => cargar().plan;

/** Catálogo de la universidad, sin las del plan (fuente "catalogo"). */
export const catalogoUniversidad = () => cargar().catalogo;

/** El plan como lo usa el avance: materia y créditos DEL PLAN. */
export const planParaAvance = (): MateriaPlanAvance[] =>
  cargar().plan.map((m) => ({ materiaId: m.materiaId, creditos: m.creditos }));

/** Créditos totales del plan M-2024 (lo que la pantalla muestra como "de 203"). */
export const creditosDelPlan = () => cargar().plan.reduce((a, m) => a + m.creditos, 0);

/**
 * Curso del expediente a partir de una fila emparejada, con las mismas reglas
 * que resolverEstado en la acción de guardado: A-F cuentan con su letra; P y W
 * son APROBADO sin letra (no entran al índice); R e I son RETIRADO.
 */
export type CursoDelExpediente = CursoParaIndice & { estado: string; secciones: number; notasCapturadas: number };

export function cursoDesdeEmparejamiento(e: Emparejamiento): CursoDelExpediente {
  const letra = ["A", "B", "C", "D", "F"].includes(e.codigoNota) ? (e.codigoNota as Letra) : null;
  const estado =
    e.codigoNota === "R" || e.codigoNota === "I"
      ? "RETIRADO"
      : letra === "F"
        ? "REPROBADO"
        : "APROBADO";
  return {
    id: `hist-${e.indice}`,
    materiaId: e.materiaId!,
    creditos: e.creditos!,
    notaFinal: null,
    letra,
    periodo: e.periodo,
    estado,
    // El importador guarda el resultado ya cerrado: un curso importado NUNCA
    // tiene secciones ni notas capturadas (lib/expediente.ts).
    secciones: 0,
    notasCapturadas: 0,
  };
}

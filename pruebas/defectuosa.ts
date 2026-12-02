// VERSIÓN DEFECTUOSA del sistema bajo prueba.
//
// Cada función afectada PARTE DE LA VIGENTE y cambia solo lo que el defecto
// describe. Con su interruptor apagado delega en la corregida, así que un caso
// que corre sin defecto ejercita el código real.
//
// Procedencia: D-03, D-07 y D-08 tienen su corrección en el historial de Git
// (commits 3760f8f y 946898e). D-01, D-02 y D-06 se corrigieron antes de
// integrarse al repositorio y se reconstruyen a partir del registro de la
// Práctica 1; cada uno dice abajo de qué supuesto equivocado nació.

import * as corregida from "./sistema";
import {
  ESCALA_UTP,
  aplanarSecciones,
  calcularIndice,
  type CursoIndice,
  type EstadoMateria,
  type Letra,
  type NotaEvaluacion,
  type SeccionEvaluacion,
  type TipoPeriodo,
} from "../lib/calculos";
import { LIMITES_ESQUEMA } from "../lib/esquema";
import { emparejarHistorial as emparejarVigente } from "../lib/emparejarHistorial";
import type { CursoParaIndice } from "../lib/indice";
import type { Emparejamiento, MateriaRef } from "../lib/emparejarHistorial";
import type { FilaHistorial } from "../lib/importarHistorial";

/** Qué defectos están encendidos ahora mismo. Lo fija defectos.setup.ts. */
function activo(id: string): boolean {
  const lista = (globalThis as { __DEFECTOS_ACTIVOS?: string[] }).__DEFECTOS_ACTIVOS;
  return Array.isArray(lista) && lista.includes(id);
}

// ── Pasan tal cual: ningún defecto los toca ──────────────────────────────────
export const validarSecciones = corregida.validarSecciones;
export const proyectarEscala = corregida.proyectarEscala;
export const seccionesMuyPesadas = corregida.seccionesMuyPesadas;

// ═════════════════════════════════════════════════════════════════════════════
// D-07 y D-08 · CU-07 · validación del esquema en el servidor
//
// Los dos se corrigieron en el MISMO commit (946898e). Reinyectar el validador
// antiguo entero haría fallar CP-08 y CP-09 por cualquiera de los dos, y
// entonces el fallo de un caso dejaría de tener una causa única (ADE-06).
//
// Por eso cada defecto se reproduce NEUTRALIZANDO, sobre la validación vigente,
// solo el control que ese defecto no tenía. Si al quitar ese control el esquema
// pasa, es que el control era lo único que lo rechazaba: eso es exactamente lo
// que hacía el código antiguo.
// ═════════════════════════════════════════════════════════════════════════════

type Crudo = Record<string, unknown>;

/** D-07: solo exigía una cantidad entera ≥ 1, SIN TOPE. */
function sinTopeDeCantidad(secciones: unknown): unknown {
  if (!Array.isArray(secciones)) return secciones;
  const acotar = (s: Crudo): Crudo => {
    const c = s.cantidad;
    // Solo se baja lo que supera el tope. Un 0 o un -5 siguen fallando, porque
    // el mínimo de 1 SÍ existía antes del arreglo.
    const cantidad = typeof c === "number" && Number.isInteger(c) && c > LIMITES_ESQUEMA.CANTIDAD_MAX
      ? LIMITES_ESQUEMA.CANTIDAD_MAX
      : c;
    const subs = Array.isArray(s.subsecciones) ? s.subsecciones.map((x) => acotar(x as Crudo)) : s.subsecciones;
    return { ...s, cantidad, subsecciones: subs };
  };
  return secciones.map((s) => acotar(s as Crudo));
}

/** D-08: el nombre no se validaba en longitud ni en caracteres. */
function sinValidarNombre(secciones: unknown): unknown {
  if (!Array.isArray(secciones)) return secciones;
  const limpiar = (s: Crudo): Crudo => {
    // Solo se sustituye lo que ERA un nombre no vacío: esa era la única
    // comprobación que sobrevivía al defecto.
    const n = s.nombre;
    const nombre = typeof n === "string" && n.trim().length > 0 ? "Seccion" : n;
    const subs = Array.isArray(s.subsecciones) ? s.subsecciones.map((x) => limpiar(x as Crudo)) : s.subsecciones;
    return { ...s, nombre, subsecciones: subs };
  };
  return secciones.map((s) => limpiar(s as Crudo));
}

export function validarEstructuraEsquema(secciones: unknown): string | null {
  let entrada = secciones;
  if (activo("D-07")) entrada = sinTopeDeCantidad(entrada);
  if (activo("D-08")) entrada = sinValidarNombre(entrada);
  return corregida.validarEstructuraEsquema(entrada);
}

// ═════════════════════════════════════════════════════════════════════════════
// D-01 · CU-08 · doble escalado de las evaluaciones que no son sobre 100
//
// Error: suponer que la función recibía la calificación como proporción 0-1,
// cuando ya venía sobre 100. Vigente: (puntaje / puntajeMax) × 100.
// Defecto: las notas cuyo máximo NO es 100 se multiplican por 100 otra vez.
// Un 43/50 aporta 1003.33 en lugar de 10.03.
// ═════════════════════════════════════════════════════════════════════════════

function normalizarDefectuoso(nota: NotaEvaluacion): number {
  if (nota.puntajeMax <= 0) return 0;
  const sobre100 = (nota.puntaje! / nota.puntajeMax) * 100;
  return nota.puntajeMax === 100 ? sobre100 : sobre100 * 100; // ← el escalado de más
}

function calcularEstadoMateriaDefectuoso(seccionesEntrada: SeccionEvaluacion[]): EstadoMateria {
  const secciones = aplanarSecciones(seccionesEntrada);
  let notaActual = 0;
  let porcentajeRestante = 0;
  let sumaPonderada = 0;
  let pesoEvaluado = 0;

  for (const s of secciones) {
    if (s.cantidad <= 0) continue;
    const realizadas = s.notas.filter((n) => n.puntaje !== null);
    const pesoPorNota = s.porcentaje / s.cantidad;
    const suma = realizadas.reduce((acc, n) => acc + normalizarDefectuoso(n), 0);

    notaActual += (suma / s.cantidad) * (s.porcentaje / 100);
    porcentajeRestante += pesoPorNota * (s.cantidad - realizadas.length);

    if (realizadas.length > 0) {
      sumaPonderada += (suma / realizadas.length) * (pesoPorNota * realizadas.length);
      pesoEvaluado += pesoPorNota * realizadas.length;
    }
  }

  return {
    notaActual,
    porcentajeRestante,
    notaMaxima: notaActual + porcentajeRestante,
    promedioParcial: pesoEvaluado > 0 ? sumaPonderada / pesoEvaluado : null,
  };
}

export function calcularEstadoMateria(secciones: SeccionEvaluacion[]): EstadoMateria {
  return activo("D-01")
    ? calcularEstadoMateriaDefectuoso(secciones)
    : corregida.calcularEstadoMateria(secciones);
}

// ═════════════════════════════════════════════════════════════════════════════
// D-03 · CU-08 · truncamiento sin épsilon
//
// Vigente (commit 3760f8f): Math.floor(valor + 1e-9)
// Defecto (commit 0b74138): Math.floor(valor) → 90.99999999999999 se lee 90
// ═════════════════════════════════════════════════════════════════════════════

const truncarDefectuoso = (valor: number) => Math.floor(valor); // ← sin absorber el ruido

function rangoDefectuoso(nota: number) {
  const truncada = Math.min(100, Math.max(0, truncarDefectuoso(nota)));
  const rango = ESCALA_UTP.find((r) => truncada >= r.desde && truncada <= r.hasta);
  if (!rango) throw new Error(`Nota fuera de escala: ${nota}`);
  return rango;
}

export function notaALetra(nota: number): string {
  return activo("D-03") ? rangoDefectuoso(nota).letra : corregida.notaALetra(nota);
}

export function notaAPuntos(nota: number): number {
  return activo("D-03") ? rangoDefectuoso(nota).puntos : corregida.notaAPuntos(nota);
}

export function formatearNota(nota: number): string {
  return activo("D-03")
    ? String(Math.min(100, Math.max(0, truncarDefectuoso(nota))))
    : corregida.formatearNota(nota);
}

// ═════════════════════════════════════════════════════════════════════════════
// D-02 · CU-11 · el verano ordenado al final del año
//
// Error: suponer que el orden de declaración del enum PeriodoPlan de Prisma
// (primer semestre, segundo, verano) es el orden del calendario. Con el verano
// al final, una D cursada en verano parece el intento MÁS RECIENTE y no se
// elimina al repetir.
// ═════════════════════════════════════════════════════════════════════════════

const ORDEN_ENUM: Record<TipoPeriodo, number> = {
  PRIMER_SEMESTRE: 0,
  SEGUNDO_SEMESTRE: 1,
  VERANO: 2, // ← el calendario lo pone primero, no último
};

function calcularIndiceDesdeCursosDefectuoso(cursos: CursoParaIndice[]) {
  const items: CursoIndice[] = cursos
    .filter((c) => c.notaFinal !== null || c.letra != null)
    .map((c) => ({
      id: c.id,
      materiaId: c.materiaId,
      creditos: c.creditos,
      notaFinal: c.notaFinal,
      letra: c.notaFinal === null ? ((c.letra ?? null) as Letra | null) : null,
      secuencia: c.periodo.anio * 3 + ORDEN_ENUM[c.periodo.tipo],
    }));
  return calcularIndice(items);
}

export function calcularIndiceDesdeCursos(cursos: CursoParaIndice[]) {
  return activo("D-02")
    ? calcularIndiceDesdeCursosDefectuoso(cursos)
    : corregida.calcularIndiceDesdeCursos(cursos);
}

// ═════════════════════════════════════════════════════════════════════════════
// D-06 · CU-11 · el catálogo general antes que el plan del estudiante
//
// Error: suponer que los créditos son una propiedad de la materia y no del
// plan. Se reproduce intercambiando los dos argumentos: el emparejador mira
// primero la lista que recibe como "plan", así que el catálogo gana. Cada
// MateriaRef lleva su propia `fuente`, de modo que `fueraDelPlan` sigue
// diciendo la verdad: lo único que cambia es a QUIÉN se resuelve.
// ═════════════════════════════════════════════════════════════════════════════

export function emparejarHistorial(
  filas: FilaHistorial[],
  plan: MateriaRef[],
  catalogo: MateriaRef[],
): Emparejamiento[] {
  return activo("D-06")
    ? emparejarVigente(filas, catalogo, plan) // ← invertidos
    : emparejarVigente(filas, plan, catalogo);
}

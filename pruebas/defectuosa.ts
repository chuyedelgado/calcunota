// VERSIÓN DEFECTUOSA del sistema bajo prueba.
//
// Cada función afectada PARTE DE LA VIGENTE y cambia solo lo que el defecto
// describe. Con su interruptor apagado delega en la corregida, así que un caso
// que corre sin defecto ejercita el código real.
//
// Procedencia de cada defecto (detalle en la sección 26 del documento):
//
//   D-03, D-04, D-05, D-07, D-08, D-12, D-13 · el código anterior a la
//     corrección está en el historial de Git (commits 3760f8f, 179e4ab,
//     02140b8, 946898e y e210aef). Lo que se reinyecta es ESE código.
//   D-11, D-14 · corregidos en la rama mejoras-nocturnas-2026-10 (ítems COR-4 y
//     COR-5 de docs/pipeline-mejoras.md); el código anterior es el de main.
//   D-01, D-02, D-06 · se corrigieron antes de integrarse al repositorio y se
//     reconstruyen a partir del registro de la Práctica 1 y de la Asignación 2;
//     cada uno dice abajo de qué supuesto equivocado nació.

import * as corregida from "./sistema";
import {
  ESCALA_UTP,
  aplanarSecciones,
  calcularIndice,
  calcularEstadoMateria as estadoVigente,
  letraHabilitaGraduacion,
  nombreEvaluacion,
  techo,
  type Exigencia,
  type MetaEvaluacion,
  type PlanObjetivo,
  type CursoIndice,
  type EstadoMateria,
  type Letra,
  type NotaEvaluacion,
  type SeccionEvaluacion,
  type TipoPeriodo,
} from "../lib/calculos";
import { LIMITES_ESQUEMA, validarNombreSeccion } from "../lib/esquema";
import { emparejarHistorial as emparejarVigente } from "../lib/emparejarHistorial";
import type { CursoParaIndice } from "../lib/indice";
import type { Emparejamiento, MateriaRef } from "../lib/emparejarHistorial";
import type { FilaHistorial } from "../lib/importarHistorial";
import type { CursoAvance, MateriaPlanAvance, ResultadoAvance } from "../lib/avance";
import type { ModoImportacion } from "../lib/modoImportacion";
import type { NotaInicial } from "../lib/borradorPublico";
import { letraEfectiva, type IntentoCurso } from "../lib/resultadoCurso";

/** Qué defectos están encendidos ahora mismo. Lo fija defectos.setup.ts. */
function activo(id: string): boolean {
  const lista = (globalThis as { __DEFECTOS_ACTIVOS?: string[] }).__DEFECTOS_ACTIVOS;
  return Array.isArray(lista) && lista.includes(id);
}

// ── Pasan tal cual: ningún defecto los toca ──────────────────────────────────
export const validarSecciones = corregida.validarSecciones;
export const proyectarEscala = corregida.proyectarEscala;
export const seccionesMuyPesadas = corregida.seccionesMuyPesadas;
export const parsearHistorial = corregida.parsearHistorial;
export const planificarFusion = corregida.planificarFusion;
export const adjuntarNotas = corregida.adjuntarNotas;
export const contarNotasEscritas = corregida.contarNotasEscritas;
export const notasParaCrear = corregida.notasParaCrear;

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
    // Solo se sustituye un nombre no vacío QUE LA VALIDACIÓN VIGENTE RECHAZA:
    // la comprobación de "no vacío" sí existía antes del arreglo, y un nombre
    // válido tiene que llegar intacto para que el resto de mensajes (por
    // ejemplo, el de CP-08, que nombra "Talleres") no cambie (ADE-08).
    const n = s.nombre;
    const nombre = typeof n === "string" && n.trim().length > 0 && validarNombreSeccion(n) !== null ? "Seccion" : n;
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
// D-01 · CU-08 · doble escalado de la calificación
//
// Error: suponer que la función recibía la calificación como proporción 0-1,
// cuando ya venía sobre 100. Vigente: (puntaje / puntajeMax) × 100.
// Defecto: el resultado se multiplica por 100 OTRA VEZ, en todas las notas.
//
// Así lo registran la Asignación 2 (31.00 se mostraba como 3100.00, con notas
// sobre 100) y la Práctica 1 (27.63 se mostraba con cuatro cifras): el escalado
// de más no dependía del puntaje máximo de la evaluación.
// ═════════════════════════════════════════════════════════════════════════════

function normalizarDefectuoso(nota: NotaEvaluacion): number {
  if (nota.puntajeMax <= 0) return 0;
  const sobre100 = (nota.puntaje! / nota.puntajeMax) * 100;
  return sobre100 * 100; // ← el escalado de más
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

// ═════════════════════════════════════════════════════════════════════════════
// D-04 · CU-01 · metas propuestas con decimales
//
// Vigente (commit 179e4ab): el reparto proporcional se convierte a ENTEROS por
// mayor residuo, sobre el puntaje real de cada evaluación, garantizando que
// cumplirlas alcanza el objetivo.
// Defecto (179e4ab^): el mismo reparto proporcional, redondeado hacia arriba a
// un decimal con techo(). Error: tratar la calificación como una magnitud
// continua, cuando el estudiante solo puede sacar números enteros.
//
// El cuerpo es el de 179e4ab^ (sin metas fijadas: el caso no usa ninguna).
// ═════════════════════════════════════════════════════════════════════════════

function clasificar(meta: number, referencia: number): Exigencia {
  const d = meta - referencia;
  if (d <= -5) return "holgado";
  if (d <= 5) return "en linea";
  if (d <= 15) return "exigente";
  return "muy exigente";
}

function distribuirObjetivoDefectuoso(seccionesEntrada: SeccionEvaluacion[], objetivo: number): PlanObjetivo {
  const secciones = aplanarSecciones(seccionesEntrada);
  const estado = estadoVigente(secciones);
  const faltante = objetivo - estado.notaActual;
  const global = estado.promedioParcial;

  type Pendiente = Omit<MetaEvaluacion, "meta" | "metaEnPuntaje" | "exigencia"> & { meta: number; topada?: boolean };
  const pendientes: Pendiente[] = [];
  secciones.forEach((seccion, si) => {
    if (seccion.cantidad <= 0) return;
    const pesoPorNota = seccion.porcentaje / seccion.cantidad;
    const realizadas = seccion.notas.filter((n) => n.puntaje !== null);
    const promedioSeccion = realizadas.length
      ? realizadas.reduce((a, n) => a + (n.puntaje! / n.puntajeMax) * 100, 0) / realizadas.length
      : null;
    const referencia = promedioSeccion ?? global ?? objetivo;
    for (let i = 0; i < seccion.cantidad; i++) {
      const nota = seccion.notas[i];
      if (nota && nota.puntaje !== null) continue;
      pendientes.push({
        fijada: false,
        seccionIndice: si,
        seccionNombre: seccion.nombre,
        orden: i + 1,
        etiqueta: nombreEvaluacion(seccion.nombre, i + 1, seccion.cantidad),
        peso: pesoPorNota,
        puntajeMax: nota?.puntajeMax ?? 100,
        referencia: Math.max(1, Math.min(100, referencia)),
        meta: 0,
      });
    }
  });

  let porRepartir = faltante;
  let libres = [...pendientes];
  for (let vuelta = 0; vuelta < 20 && libres.length > 0; vuelta++) {
    const base = libres.reduce((a, p) => a + (p.peso * p.referencia) / 100, 0);
    if (base <= 0) break;
    const k = porRepartir / base;
    let seFijoAlguna = false;
    for (const p of libres) {
      const propuesta = p.referencia * k;
      if (propuesta > 100) {
        p.meta = 100;
        p.topada = true;
        porRepartir -= p.peso;
        seFijoAlguna = true;
      } else {
        p.meta = Math.max(0, propuesta);
      }
    }
    if (!seFijoAlguna) break;
    libres = libres.filter((p) => !p.topada);
  }

  const metas: MetaEvaluacion[] = pendientes.map((p) => ({
    fijada: p.fijada,
    seccionIndice: p.seccionIndice,
    seccionNombre: p.seccionNombre,
    orden: p.orden,
    etiqueta: p.etiqueta,
    peso: p.peso,
    puntajeMax: p.puntajeMax,
    meta: techo(Math.min(100, p.meta)), // ← un decimal, no un entero
    metaEnPuntaje: techo((Math.min(100, p.meta) / 100) * p.puntajeMax),
    referencia: Math.round(p.referencia * 10) / 10,
    exigencia: clasificar(p.meta, p.referencia),
  }));

  return {
    objetivo,
    alcanzable: true,
    yaAlcanzado: false,
    techoAlcanzable: estado.notaMaxima,
    promedioNecesario: null,
    metas,
    mensaje: "Repartido según tu desempeño en cada sección.",
  };
}

export function distribuirObjetivo(secciones: SeccionEvaluacion[], objetivo: number): PlanObjetivo {
  return activo("D-04")
    ? distribuirObjetivoDefectuoso(secciones, objetivo)
    : corregida.distribuirObjetivo(secciones, objetivo);
}

// ═════════════════════════════════════════════════════════════════════════════
// D-11 · CU-01 · la materia recuperada llega sin sus notas (RF-08)
//
// Vigente (COR-4): al agregar a su semestre la materia que calculó sin cuenta,
// viajan el esquema Y las notas ya escritas (notasDelBorrador).
// Defecto (código de main): solo viajaba el ESQUEMA. Las notas que el visitante
// había escrito en /calcular se descartaban y la materia llegaba vacía.
// Error: suponer que lo que se recupera es la estructura del cálculo, cuando lo
// que el estudiante quiere recuperar es su cálculo.
// ═════════════════════════════════════════════════════════════════════════════

export function notasDelBorrador(
  secciones: Parameters<typeof corregida.notasDelBorrador>[0],
): Record<string, NotaInicial[]> {
  return activo("D-11") ? {} : corregida.notasDelBorrador(secciones); // ← sin notas
}

// ═════════════════════════════════════════════════════════════════════════════
// D-12 · CU-04 · el modo de importación venía preseleccionado
//
// Vigente (commit e210aef): con cursos ya cargados no se preselecciona nada.
// Defecto (e210aef^, ImportarHistorial.tsx): exactamente esta expresión.
// ═════════════════════════════════════════════════════════════════════════════

export function modoInicialImportacion(cursosExistentes: number): ModoImportacion | null {
  return activo("D-12")
    ? cursosExistentes > 0 ? "fusionar" : "reemplazar" // ← el código anterior
    : corregida.modoInicialImportacion(cursosExistentes);
}

// ═════════════════════════════════════════════════════════════════════════════
// D-13 · CU-04 · "reemplazar" borraba también el trabajo manual
//
// Vigente (commit e210aef): deleteMany({ where: { perfilId, ...CURSOS_IMPORTADOS } }),
// con CURSOS_IMPORTADOS = { secciones: { none: {} } }.
// Defecto (e210aef^, actions.ts): deleteMany({ where: { perfilId } }) a secas,
// es decir, un filtro SIN condición sobre el curso.
//
// Es un objeto, no una función: se exporta como un Proxy que lee el filtro
// vigente o el vacío según el interruptor EN EL MOMENTO de usarlo.
// ═════════════════════════════════════════════════════════════════════════════

const SIN_CONDICION = {} as Record<string, unknown>;
export const CURSOS_IMPORTADOS = new Proxy(corregida.CURSOS_IMPORTADOS as Record<string, unknown>, {
  get: (vigente, prop) => (activo("D-13") ? SIN_CONDICION : vigente)[prop as string], // ← sin filtro
  has: (vigente, prop) => prop in (activo("D-13") ? SIN_CONDICION : vigente),
  ownKeys: (vigente) => Reflect.ownKeys(activo("D-13") ? SIN_CONDICION : vigente),
}) as typeof corregida.CURSOS_IMPORTADOS;

// ═════════════════════════════════════════════════════════════════════════════
// D-05 · CU-13 · el avance contaba cursos, no requisitos del plan
//
// Vigente (commit 02140b8, lib/avance.ts): créditos DEL PLAN de las materias
// del plan satisfechas.
// Defecto (02140b8^, carrera/page.tsx): recorría los CURSOS aprobados, una vez
// por materia, y sumaba sus créditos. Una convalidación deja dos cursos
// aprobados —la materia original, fuera del plan, y la fila W del plan— y los
// dos sumaban.
// ═════════════════════════════════════════════════════════════════════════════

function calcularAvanceDefectuoso(
  plan: MateriaPlanAvance[],
  cursos: (CursoAvance & { creditos?: number })[],
): ResultadoAvance {
  const aprobadas = new Map<string, number>();
  for (const c of cursos) if (c.estado === "APROBADO") aprobadas.set(c.materiaId, c.creditos ?? 0);
  const creditos = [...aprobadas.values()].reduce((a, cr) => a + cr, 0); // ← cursos, no plan
  const materias = plan.filter((mp) => aprobadas.has(mp.materiaId)).length;
  return { creditos, materias, pendientes: plan.length - materias };
}

export function calcularAvance(
  plan: MateriaPlanAvance[],
  cursos: (CursoAvance & { creditos?: number })[],
): ResultadoAvance {
  return activo("D-05") ? calcularAvanceDefectuoso(plan, cursos) : corregida.calcularAvance(plan, cursos);
}

// ═════════════════════════════════════════════════════════════════════════════
// D-14 · CU-13 · una fundamental con D seguía bloqueando aunque se repitiera
//
// Vigente (COR-5, lib/resultadoCurso.ts): solo bloquea la fundamental cuyo
// ÚLTIMO intento es D.
// Defecto (código de main, carrera/page.tsx): filtraba TODOS los intentos
// aprobados con una letra que no habilita la graduación. La D de un intento
// anterior seguía apareciendo como bloqueo aunque se hubiera repetido con C.
// ═════════════════════════════════════════════════════════════════════════════

export function fundamentalesConDVigente<T extends IntentoCurso & { fundamental: boolean; estado?: string }>(
  cursos: T[],
): T[] {
  if (!activo("D-14")) return corregida.fundamentalesConDVigente(cursos);
  return cursos.filter((c) => {
    const l = letraEfectiva(c);
    return c.fundamental && c.estado === "APROBADO" && l !== null && !letraHabilitaGraduacion(l, true); // ← todos los intentos
  });
}

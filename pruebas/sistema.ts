// VERSIÓN CORREGIDA del sistema bajo prueba.
//
// No reimplementa nada: reexporta el código real de lib/. Lo que los casos
// prueban aquí es exactamente lo que corre en producción.
//
// Los casos importan SIEMPRE de "../sistema". La ejecución con defectos
// redirige ese import a defectuosa.ts mediante un alias de Vite, así que la
// suite no cambia ni una línea entre una ejecución y otra.

// CU-01, CU-07, CU-08 y CU-11 · motor de cálculo
export {
  calcularEstadoMateria,
  validarSecciones,
  proyectarEscala,
  distribuirObjetivo,
  formatearNota,
  notaALetra,
  notaAPuntos,
} from "../lib/calculos";

// CU-01 · recuperar la materia calculada sin cuenta (RF-08)
export {
  notasDelBorrador,
  adjuntarNotas,
  contarNotasEscritas,
  notasParaCrear,
} from "../lib/borradorPublico";

// CU-07 · validación del esquema en el servidor
export { validarEstructuraEsquema, seccionesMuyPesadas } from "../lib/esquema";

// CU-04 · importar el historial
export { parsearHistorial } from "../lib/importarHistorial";
export { emparejarHistorial } from "../lib/emparejarHistorial";
export { modoInicialImportacion } from "../lib/modoImportacion";
export { CURSOS_IMPORTADOS } from "../lib/expediente";
export { planificarFusion } from "../lib/fusionHistorial";

// CU-11 y CU-13 · índice, avance y alertas de graduación
export { calcularIndiceDesdeCursos } from "../lib/indice";
export { calcularAvance } from "../lib/avance";
export { fundamentalesConDVigente } from "../lib/resultadoCurso";

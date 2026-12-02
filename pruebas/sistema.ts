// VERSIÓN CORREGIDA del sistema bajo prueba.
//
// No reimplementa nada: reexporta el código real de lib/. Lo que los casos
// prueban aquí es exactamente lo que corre en producción.
//
// Los casos importan SIEMPRE de "../sistema". La ejecución con defectos
// redirige ese import a defectuosa.ts mediante un alias de Vite, así que la
// suite no cambia ni una línea entre una ejecución y otra.

export {
  calcularEstadoMateria,
  validarSecciones,
  proyectarEscala,
  formatearNota,
  notaALetra,
  notaAPuntos,
} from "../lib/calculos";

export { validarEstructuraEsquema, seccionesMuyPesadas } from "../lib/esquema";
export { calcularIndiceDesdeCursos } from "../lib/indice";
export { emparejarHistorial } from "../lib/emparejarHistorial";

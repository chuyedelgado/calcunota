// UN SOLO DEFECTO ENCENDIDO POR CASO.
//
// La primera versión del arnés encendía todos a la vez y un caso EXITOSO también
// falló: D-01 corrompe cualquier nota calculada, así que tumbaba además el
// cierre de Programación II. Un caso que falla solo demuestra algo si su fallo
// tiene una causa única y conocida (ADE-05, RNF-08).
//
// Ese resultado no se tiró: se conserva como análisis de impacto y se puede
// reproducir con `node pruebas/ejecutar.mjs --defecto=D-01`.

import { beforeEach } from "vitest";

export const DEFECTO_POR_CASO: Record<string, string> = {
  "CP-02": "D-04", "CP-03": "D-11", // CU-01 · calculadora pública
  "CP-05": "D-12", "CP-06": "D-13", // CU-04 · importar historial
  "CP-08": "D-07", "CP-09": "D-08", // CU-07 · esquema de evaluación
  "CP-11": "D-01", "CP-12": "D-03", // CU-08 · registrar calificaciones
  "CP-14": "D-02", "CP-15": "D-06", // CU-11 · cerrar una asignatura
  "CP-17": "D-05", "CP-18": "D-14", // CU-13 · índice y avance
};

beforeEach((contexto: { task?: { name?: string } }) => {
  // CALCUNOTA_DEFECTO fuerza un defecto en TODOS los casos (análisis de impacto).
  const forzado = process.env.CALCUNOTA_DEFECTO;
  const caso = /^CP-\d+/.exec(contexto.task?.name ?? "")?.[0];
  const activos = forzado
    ? [forzado]
    : caso && DEFECTO_POR_CASO[caso]
      ? [DEFECTO_POR_CASO[caso]]
      : [];
  (globalThis as { __DEFECTOS_ACTIVOS?: string[] }).__DEFECTOS_ACTIVOS = activos;
});

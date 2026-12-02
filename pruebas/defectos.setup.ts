// UN SOLO DEFECTO ENCENDIDO POR CASO.
//
// La primera versión del arnés encendía los seis a la vez y CP-04, un caso
// EXITOSO, también falló: D-01 afecta a cualquier evaluación que no sea sobre
// 100, y Programación II tiene laboratorios sobre 50. Un caso que falla solo
// demuestra algo si su fallo tiene una causa única y conocida (ADE-05, RNF-08).
//
// Ese resultado no se tiró: se conserva como análisis de impacto y se puede
// reproducir con `node pruebas/ejecutar.mjs --defecto=D-01`.

import { beforeEach } from "vitest";

export const DEFECTO_POR_CASO: Record<string, string> = {
  "CP-08": "D-07", "CP-09": "D-08", // CU-07
  "CP-02": "D-01", "CP-03": "D-03", // CU-08
  "CP-05": "D-02", "CP-06": "D-06", // CU-11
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

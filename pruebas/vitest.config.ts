import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Los 9 casos contra la VERSIÓN CORREGIDA: "../sistema" resuelve a sistema.ts,
// que reexporta lib/. Es la ejecución de confirmación y de regresión.
const RAIZ = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  root: RAIZ,
  test: { include: ["pruebas/casos/**/*.test.ts"] },
  resolve: { alias: { "@": RAIZ } },
});

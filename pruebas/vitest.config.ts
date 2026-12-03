import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import PorCasoDeUso from "./secuenciador";

// Los 18 casos contra la VERSIÓN CORREGIDA: "../sistema" resuelve a sistema.ts,
// que reexporta lib/. Es la ejecución de confirmación y de regresión.
const RAIZ = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  root: RAIZ,
  test: {
    include: ["pruebas/casos/**/*.test.ts"],
    // Un archivo tras otro, en orden de caso de uso: la salida se lee igual en
    // cada ejecución, que es lo que se proyecta en la sustentación.
    fileParallelism: false,
    // Cada caso con su ✓ o su ×: es la evidencia que se lee en voz alta.
    reporters: ["verbose"],
    sequence: { sequencer: PorCasoDeUso },
  },
  resolve: { alias: { "@": RAIZ } },
});

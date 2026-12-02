import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// El motor (lib/calculos.ts) y el parser (lib/importarHistorial.ts) son lógica
// pura; corren en el entorno Node por defecto, sin jsdom. También se recogen
// las pruebas de los helpers puros que viven junto a sus rutas en app/.
export default defineConfig({
  test: {
    include: ["lib/**/*.test.ts", "app/**/*.test.ts", "pruebas/casos/**/*.test.ts"],
  },
  // Mismo alias que tsconfig: sin esto, un módulo de lib/ que importe con "@/"
  // no se puede probar y hay que reescribir sus imports para poder testearlo.
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
});

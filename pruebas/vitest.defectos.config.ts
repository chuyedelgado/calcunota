import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import PorCasoDeUso from "./secuenciador";

// Los MISMOS 18 casos contra la VERSIÓN DEFECTUOSA. Lo único que cambia entre
// una ejecución y otra es a dónde apunta el import "../sistema": aquí se
// redirige a defectuosa.ts. La suite no se toca.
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
    setupFiles: [fileURLToPath(new URL("./defectos.setup.ts", import.meta.url))],
  },
  resolve: {
    alias: [
      {
        find: /^\.\.\/sistema$/,
        replacement: fileURLToPath(new URL("./defectuosa.ts", import.meta.url)),
      },
      { find: "@", replacement: RAIZ },
    ],
  },
});

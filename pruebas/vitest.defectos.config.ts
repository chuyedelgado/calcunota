import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Los MISMOS 9 casos contra la VERSIÓN DEFECTUOSA. Lo único que cambia entre
// una ejecución y otra es a dónde apunta el import "../sistema": aquí se
// redirige a defectuosa.ts. La suite no se toca.
const RAIZ = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  root: RAIZ,
  test: {
    include: ["pruebas/casos/**/*.test.ts"],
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

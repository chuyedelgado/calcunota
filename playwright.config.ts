import { defineConfig, devices } from "@playwright/test";

// Pruebas de interfaz de punta a punta sobre el ASISTENTE PÚBLICO (/calcular).
//
// Por qué solo el asistente: es la única parte de CalcuNota que se usa sin
// iniciar sesión, y el login es con Google, que no se automatiza. Así estas
// pruebas no necesitan cuenta, ni cookie, ni escribir en la base.
//
// Aun así hace falta una base de datos: /calcular es un Server Component que
// consulta las universidades antes de pintar nada. Se usa una base LOCAL
// (calcunota_e2e), nunca la de desarrollo ni la de producción.

const BASE_LOCAL =
  process.env.E2E_DATABASE_URL ??
  `postgresql://${process.env.USER}@localhost:5432/calcunota_e2e`;

export default defineConfig({
  testDir: "./pruebas/e2e",
  // La app es MÓVIL PRIMERO: las pruebas corren a 375 px, que es donde la usa
  // un estudiante de verdad.
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 375, height: 812 },
    trace: "retain-on-failure",
  },
  projects: [{ name: "movil-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 } } }],
  reporter: [["list"]],
  // Un reintento: el arranque en frío de Next puede pasarse del tiempo la
  // primera vez. Más de uno escondería intermitencias de verdad.
  retries: 1,
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/calcular",
    reuseExistingServer: true,
    timeout: 180_000,
    env: { DATABASE_URL: BASE_LOCAL, DIRECT_DATABASE_URL: BASE_LOCAL },
  },
});

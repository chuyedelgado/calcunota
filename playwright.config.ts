import { defineConfig, devices } from "@playwright/test";
import { BASE_E2E, PUERTO_E2E, SECRETO_E2E } from "./pruebas/e2e/entorno";

// Pruebas de interfaz de punta a punta: los SEIS casos de uso en un navegador real.
//
//  - CU-01, CU-07 y CU-08 sobre el asistente público /calcular, sin sesión.
//  - CU-04, CU-11 y CU-13 con sesión: el login es con Google y no se automatiza,
//    así que pruebas/e2e/preparar.ts siembra los estudiantes y firma su cookie
//    de sesión con un secreto de pruebas (ver ese archivo).
//
// Siempre contra una base LOCAL (calcunota_e2e), nunca la de desarrollo ni la de
// producción. Montarla está en pruebas/README.md.

export default defineConfig({
  testDir: "./pruebas/e2e",
  globalSetup: "./pruebas/e2e/preparar.ts",
  // Un caso tras otro: comparten la base local, y así la salida se lee en orden.
  workers: 1,
  use: {
    baseURL: `http://localhost:${PUERTO_E2E}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "es-PA",
    timezoneId: "America/Panama",
  },
  projects: [
    // CalcuNota es MÓVIL PRIMERO: la anchura de un teléfono es la de referencia.
    {
      name: "movil-375",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 375, height: 812 },
        // En un entorno sin la versión exacta de Chromium de Playwright se puede
        // indicar otro ejecutable. En una computadora normal no hace falta.
        launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
      },
    },
    // Safari en iPhone: el motor (WebKit) por el que se eligió Playwright. Se
    // activa con E2E_WEBKIT=1 tras `npx playwright install webkit`.
    ...(process.env.E2E_WEBKIT ? [{ name: "iphone-webkit", use: { ...devices["iPhone 13"] } }] : []),
  ],
  reporter: [["list"]],
  // Un reintento: el arranque en frío de Next puede pasarse del tiempo la
  // primera vez. Más de uno escondería intermitencias de verdad.
  retries: 1,
  timeout: 60_000,
  webServer: {
    command: `npx next dev -p ${PUERTO_E2E}`,
    url: `http://localhost:${PUERTO_E2E}/calcular`,
    reuseExistingServer: true,
    timeout: 180_000,
    env: {
      DATABASE_URL: BASE_E2E,
      DIRECT_DATABASE_URL: BASE_E2E,
      AUTH_SECRET: SECRETO_E2E,
      AUTH_TRUST_HOST: "true",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});

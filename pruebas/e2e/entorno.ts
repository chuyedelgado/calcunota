// Entorno de las pruebas de interfaz. Lo comparten playwright.config.ts (que
// levanta la app con él) y preparar.ts (que siembra la base y firma las
// cookies de sesión con el MISMO secreto).

import path from "node:path";

/**
 * Base LOCAL de pruebas. Nunca la de desarrollo ni la de producción: preparar.ts
 * se niega a correr si la cadena no nombra una base "e2e".
 */
export const BASE_E2E =
  process.env.E2E_DATABASE_URL ?? `postgresql://${process.env.USER}@localhost:5432/calcunota_e2e`;

/**
 * Secreto de la sesión SOLO para las pruebas. La app que se levanta para ellas
 * firma y valida con este, así que una cookie de estas no sirve en desarrollo
 * ni en producción, que tienen el suyo en .env.
 */
export const SECRETO_E2E = "calcunota-e2e-secreto-de-prueba-no-usar-fuera-de-aqui";

/** Puerto propio, para no reutilizar por error un `npm run dev` con otro secreto. */
export const PUERTO_E2E = 3100;

// Rutas desde la raíz del repositorio: los comandos npm siempre se ejecutan ahí.
export const CARPETA_AUTH = path.resolve(process.cwd(), "pruebas/e2e/.auth");
export const PDF_HISTORIAL = path.resolve(process.cwd(), "pruebas/e2e/historial-real.pdf");
export const sesionDe = (rol: "importar" | "cierre" | "carrera") => path.join(CARPETA_AUTH, `${rol}.json`);
export const DATOS_SEMBRADOS = path.join(CARPETA_AUTH, "datos.json");

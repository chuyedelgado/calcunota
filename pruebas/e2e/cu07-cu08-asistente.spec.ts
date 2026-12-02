// CU-07 y CU-08 en un NAVEGADOR REAL, sobre el asistente público /calcular.
//
// QUÉ AÑADEN sobre los nueve casos de Vitest. Aquellos llaman a las funciones
// del motor directamente; estos comprueban que la PANTALLA está conectada a
// ese motor: que lo que el estudiante teclea llega a la función y que lo que
// la función devuelve se pinta donde debe. Es el hueco que la sección 31 del
// plan señalaba como pendiente.
//
// POR QUÉ SOLO EL ASISTENTE PÚBLICO. Es la única parte de CalcuNota que se usa
// sin iniciar sesión, y el login es con Google, que no se automatiza. CU-11
// (cerrar una asignatura) vive detrás de la sesión y queda fuera.
//
// Corren a 375 px: CalcuNota es móvil primero.

import { test, expect, type Page } from "@playwright/test";

/** Paso 1 → paso 2. El asistente llega con un esquema por defecto de tres
 *  secciones: Parciales 40 % (2 notas), Talleres 30 % (3) y Examen final 30 % (1). */
async function irAlEsquema(page: Page) {
  await page.goto("/calcular");
  await expect(page.getByRole("heading", { name: "Tu materia" })).toBeVisible();
  await page.locator("#uni").fill("Universidad Tecnológica de Panamá");
  await page.locator("#materia").fill("Programación II");
  await page.getByRole("button", { name: /Siguiente/ }).click();
  await expect(page.getByRole("heading", { name: "Secciones y pesos" })).toBeVisible();
}

const pesos = (page: Page) => page.locator('input[id^="pct-"]');

test.describe("CU-07 · Definir el esquema de evaluación", () => {
  test("CP-E01 · Los pesos siguen sumando 100 al cambiar uno, y deja avanzar", async ({ page }) => {
    await irAlEsquema(page);

    const leer = async () =>
      (await pesos(page).all()).reduce(async (acc, p) => (await acc) + Number(await p.inputValue()), Promise.resolve(0));

    expect(await leer(), "El esquema por defecto suma 100").toBe(100);

    // El asistente REPARTE al mover un peso, en vez de dejar un esquema roto.
    // Ese es el invariante que protege toda la proyección: no hay forma de
    // llegar al paso siguiente con una suma distinta de 100.
    await page.locator("#pct-0").fill("50");
    await expect(page.getByText(/siempre suma 100/)).toBeVisible();
    expect(await leer(), "Tras mover un peso, la suma se mantiene en 100").toBe(100);

    await expect(
      page.getByRole("button", { name: /Siguiente/ }),
      "Con un esquema válido se puede avanzar",
    ).toBeEnabled();
  });

  test("CP-E02 · Un nombre de sección inválido bloquea el avance con el motivo", async ({ page }) => {
    await irAlEsquema(page);
    await page.getByLabel("Nombre de la sección 2").fill("");

    // El mensaje es, palabra por palabra, el que devuelve validarNombreSeccion
    // en lib/esquema.ts: la pantalla no inventa su propia validación, enseña
    // la del servidor. Es la misma función que CP-09 prueba en Vitest.
    await expect(
      page.getByText("El nombre de la sección 2 es muy corto: mínimo 2 caracteres."),
      "La pantalla debe decir qué está mal y cuál es el límite",
    ).toBeVisible();

    await expect(
      page.getByRole("button", { name: /Siguiente/ }),
      "No se puede avanzar con un esquema inválido",
    ).toBeDisabled();
  });
});

test.describe("CU-08 · Registrar calificaciones de evaluación", () => {
  test("CP-E03 · Registrar 88 en el Parcial #1 actualiza la pantalla de resultados", async ({ page }) => {
    await irAlEsquema(page);
    await page.getByRole("button", { name: /Siguiente/ }).click();

    // Paso 3: una sección por pantalla. Parciales pesa 40 % con 2 notas, así
    // que cada parcial vale 20 %: (88/100) × 20 = 17.6 asegurados, 80 % en
    // juego y 97.6 de máxima. Son los mismos números que CP-01 comprueba en
    // Vitest llamando al motor.
    await expect(page.getByRole("heading", { name: /Tus notas de Parciales/ })).toBeVisible();
    await page.getByLabel("Nota de Parcial #1").fill("88");

    // Talleres → Examen final → resultados.
    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: /Siguiente|Ver resultados/ }).click();
    }

    // Y aquí está lo que estas pruebas añaden: la pantalla no muestra 17.6,
    // muestra 17. La UTP TRUNCA, y el asistente pinta formatearNota() del
    // motor, no el número crudo. Una prueba unitaria sobre calcularEstadoMateria
    // nunca vería esa diferencia; el estudiante solo ve esta.
    await expect(page.getByText("NOTA ACTUAL")).toBeVisible();
    await expect(
      page.getByText("17 / 100"),
      "Nota actual truncada: 17.6 se muestra como 17",
    ).toBeVisible();
    await expect(page.getByText("Asegurado 17"), "Asegurado").toBeVisible();
    await expect(page.getByText("En juego 80"), "Porcentaje en juego").toBeVisible();

    // 97.6 de máxima → 97 en pantalla; 88.00 de promedio evaluado → 88.
    await expect(page.getByText("97"), "Nota máxima alcanzable truncada").toBeVisible();
    await expect(
      page.getByText("88").first(),
      "Promedio de lo evaluado, distinto de la nota actual",
    ).toBeVisible();
  });
});

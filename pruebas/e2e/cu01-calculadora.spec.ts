// CU-01 · Calcular proyección de una asignatura sin registro, en el navegador.
//
// Es el recorrido completo del caso de uso en /calcular, sin sesión: asignatura,
// esquema, notas, resultados y metas para la B. Los números son los de CP-01 en
// Vitest; aquí se comprueba que la PANTALLA los muestra, ya truncados como los
// ve el estudiante.

import { test, expect } from "@playwright/test";

test.describe("CU-01 · Calcular proyección de una asignatura sin registro", () => {
  test("CP-E01 · Calcula Cálculo II sin cuenta y propone las metas para la B", async ({ page }) => {
    await page.goto("/calcular");
    await expect(page.getByRole("heading", { name: "Tu materia" })).toBeVisible();
    await page.locator("#uni").fill("Universidad Tecnológica de Panamá");
    await page.locator("#materia").fill("Cálculo II");
    await page.getByRole("button", { name: /Siguiente/ }).click();

    // Paso 2: el esquema por defecto es Parciales 40 % · Talleres 30 % · Final
    // 30 %. Cálculo II tiene tres parciales: se sube la cantidad de 2 a 3.
    await expect(page.getByRole("heading", { name: "Secciones y pesos" })).toBeVisible();
    await page.getByLabel("Cantidad de evaluaciones en Parciales").fill("3");
    await page.getByRole("button", { name: /Siguiente/ }).click();

    // Paso 3: una sección por pantalla; lo pendiente se deja vacío.
    await page.getByLabel("Nota de Parcial #1").fill("68");
    await page.getByLabel("Nota de Parcial #2").fill("71");
    await page.getByRole("button", { name: /Siguiente/ }).click();
    await page.getByLabel("Nota de Taller #1").fill("85");
    await page.getByRole("button", { name: /Siguiente/ }).click();
    await page.getByRole("button", { name: /Ver resultados|Siguiente/ }).click();

    // Paso 4: el motor calcula 27.03 asegurados y 63.33 % en juego; la pantalla
    // los muestra truncados, como la UTP.
    await expect(page.getByText("27 / 100"), "Nota actual (27.03 truncada)").toBeVisible();
    await expect(page.getByText("En juego 63"), "Porcentaje en juego").toBeVisible();

    // Objetivo B: las metas, enteras, en cada evaluación pendiente.
    await page.getByRole("button", { name: "B", exact: true }).click();
    const meta = (etiqueta: string) => page.getByLabel(`Tu nota proyectada en ${etiqueta}, sobre 100`);
    await expect(meta("Parcial #3"), "Meta del Parcial #3").toHaveValue("78");
    await expect(meta("Taller #2"), "Meta del Taller #2").toHaveValue("95");
    await expect(meta("Taller #3"), "Meta del Taller #3").toHaveValue("95");
    await expect(meta("Examen final"), "Meta del Examen final").toHaveValue("82");
  });
});

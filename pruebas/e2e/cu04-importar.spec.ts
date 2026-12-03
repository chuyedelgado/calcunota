// CU-04 · Importar historial académico desde documento, en el navegador.
//
// Entra con sesión (cookie firmada por preparar.ts) un estudiante que ya tiene
// SEIS asignaturas del semestre en curso armadas a mano, con 16 notas. Sube el
// PDF del historial y comprueba, en la pantalla, lo que CP-04, CP-05 y CP-06
// comprueban en Vitest:
//
//  - el índice que reconstruye es el oficial (3.00, 360 puntos / 120 créditos);
//  - con materias ya cargadas NO viene preseleccionado ningún modo, y no se
//    puede guardar sin elegir (la regresión de D-12, en la interfaz);
//  - "reemplazar" anuncia que conserva las 6 materias con notas (D-13).
//
// El PDF (historial-real.pdf) se generó a partir del texto censurado de
// lib/__fixtures__/historial-real.txt: sin datos personales.

import { test, expect } from "@playwright/test";
import { PDF_HISTORIAL, sesionDe } from "./entorno";

test.use({ storageState: sesionDe("importar") });

test.describe("CU-04 · Importar historial académico desde documento", () => {
  test("CP-E02 · Importa el historial real: índice 3.00 y ningún modo preseleccionado", async ({ page }) => {
    await page.goto("/historial/importar");
    await page.locator('input[type="file"]').setInputFiles(PDF_HISTORIAL);
    await page.getByRole("button", { name: "Procesar historial" }).click();

    // Pantalla de revisión: el índice que reconstruye es el oficial.
    await expect(page.getByText("120 créditos calificables · 360 puntos"), "Créditos y puntos").toBeVisible({
      timeout: 30_000,
    });
    await page.getByLabel("Verificación: tu índice oficial del portal").fill("3.00");
    await expect(page.getByText("✓ Coincide"), "Coincide con el índice oficial").toBeVisible();

    // Con materias ya cargadas, ninguna opción viene marcada y no se puede guardar.
    const radios = page.locator('input[type="radio"][name="modo"]');
    await expect(radios, "Las dos opciones de guardado").toHaveCount(2);
    await expect(radios.nth(0), "«Reemplazar» no viene marcado").not.toBeChecked();
    await expect(radios.nth(1), "«Añadir» no viene marcado").not.toBeChecked();
    await expect(page.getByRole("status"), "Se explica por qué no se puede guardar todavía").toContainText(
      "Elige arriba qué hacer con las 6 materias",
    );
    await expect(page.getByRole("button", { name: /^Guardar \d+ materias$/ }), "Guardar bloqueado").toBeDisabled();

    // Reemplazar anuncia que respeta las 6 materias con notas capturadas.
    await page.getByText("Reemplazar lo que tengo cargado").click();
    await expect(page.getByText("6 materias con notas capturadas"), "Se conservan las 6 materias con notas").toBeVisible();
    await expect(page.getByRole("button", { name: /^Guardar \d+ materias$/ }), "Ya se puede guardar").toBeEnabled();
  });
});

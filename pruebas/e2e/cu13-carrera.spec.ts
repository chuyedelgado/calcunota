// CU-13 · Consultar índice académico y avance de carrera, en el navegador.
//
// El estudiante sembrado tiene el expediente real importado. La pantalla de
// carrera tiene que mostrar las DOS cuentas, y distintas: índice 3.00 (cursos
// con nota, 120 créditos) y avance 119 de 203 (requisitos del plan). Son los
// números de CP-16 y CP-17 en Vitest, ahora en la pantalla.

import { test, expect } from "@playwright/test";
import { sesionDe } from "./entorno";

test.use({ storageState: sesionDe("carrera") });

test.describe("CU-13 · Consultar índice académico y avance de carrera", () => {
  test("CP-E07 · Muestra índice 3.00 y avance 119 de 203 créditos", async ({ page }) => {
    await page.goto("/carrera");
    await expect(page.getByText("Índice acumulado", { exact: true }), "Tarjeta del índice").toBeVisible();
    await expect(page.getByText("3.00", { exact: true }).first(), "Índice acumulado mostrado").toBeVisible();
    await expect(page.getByRole("heading", { name: "Avance de carrera" })).toBeVisible();
    await expect(page.getByText("119/203 cr"), "Avance: créditos del plan satisfechos").toBeVisible();
  });
});

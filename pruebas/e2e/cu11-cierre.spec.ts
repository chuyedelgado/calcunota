// CU-11 · Cerrar una asignatura, en el navegador.
//
// Un estudiante con su historial importado (por letra, índice 3.00) cierra una
// materia de 4 créditos con todas sus evaluaciones: Parciales 88 y 92 ·
// Laboratorios 43, 47 y 45 sobre 50 · Examen final 79 → 87.25, que el sistema
// propone ya truncado: 87.
//
// Además de lo que verifica CP-13 en Vitest, este caso protege la corrección de
// D-10: la vista previa "índice antes → después" tiene que partir del índice
// real (3.00), que incluye el historial importado por letra. Con el defecto
// partía de 0.00.

import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { DATOS_SEMBRADOS, sesionDe } from "./entorno";

test.use({ storageState: sesionDe("cierre") });

test.describe("CU-11 · Cerrar una asignatura", () => {
  test("CP-E06 · Propone 87 (B), parte del índice real con el historial y lo recalcula al cerrar", async ({ page }) => {
    const { cursoCierreId } = JSON.parse(readFileSync(DATOS_SEMBRADOS, "utf8")) as { cursoCierreId: string };
    await page.goto(`/semestre/${cursoCierreId}`);
    await page.getByRole("button", { name: "Cerrar materia" }).click();

    // La nota calculada (87.25) se propone ya truncada, como la UTP.
    await expect(page.getByRole("spinbutton").last(), "Nota oficial propuesta").toHaveValue("87");
    await expect(page.getByText("87 → B · 2 puntos · APROBADO"), "Letra, puntos y estado").toBeVisible();

    // (360 + 2 × 4) / (120 + 4) = 368 / 124 = 2.9677 → 2.97. El "antes" es 3.00
    // porque incluye el historial importado por letra (con D-10 salía 0.00).
    await expect(page.getByText("Tu índice: 3.00 → 2.97"), "Índice antes (con el historial) → después").toBeVisible();

    // Postcondición: el curso queda cerrado y la carrera muestra el índice nuevo.
    await page.getByRole("button", { name: "Confirmar cierre" }).click();
    await page.waitForURL((url) => !url.pathname.endsWith(cursoCierreId), { timeout: 30_000 });
    await page.goto("/carrera");
    await expect(page.getByText("2.97", { exact: true }).first(), "Índice acumulado tras cerrar").toBeVisible();
  });
});

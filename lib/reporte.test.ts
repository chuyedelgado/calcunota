import { describe, it, expect } from "vitest";
import { urlReporte } from "./reporte";

/** Mensaje decodificado del enlace wa.me. */
function mensaje(url: string): string {
  return new URL(url).searchParams.get("text") ?? "";
}

describe("urlReporte", () => {
  it("apunta a wa.me con el mensaje prellenado", () => {
    const url = new URL(urlReporte());
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toMatch(/^\/\d+$/);
    expect(mensaje(url.href)).toBe("Hola, reporto un problema en CalcuNota.\nQué pasó: ");
  });

  it("incluye la ruta y el error cuando se pasan", () => {
    const texto = mensaje(urlReporte({ ruta: "/semestre", detalle: "digest 123" }));
    expect(texto).toContain("Pantalla: /semestre");
    expect(texto).toContain("Error: digest 123");
  });

  it("omite las líneas vacías", () => {
    const texto = mensaje(urlReporte({ ruta: "" }));
    expect(texto).not.toContain("Pantalla:");
    expect(texto).not.toContain("Error:");
  });

  it("codifica los caracteres especiales sin romper el enlace", () => {
    const url = urlReporte({ ruta: "/semestre?anio=2026&tipo=VERANO", detalle: "a#b ñ" });
    // Un & o # sin codificar partiría el parámetro text
    expect(new URL(url).searchParams.size).toBe(1);
    expect(mensaje(url)).toContain("Pantalla: /semestre?anio=2026&tipo=VERANO");
    expect(mensaje(url)).toContain("Error: a#b ñ");
  });

  it("NUNCA incluye datos personales: solo acepta ruta y detalle", () => {
    // Aunque un llamador pase de más (p.ej. el objeto de sesión entero), el
    // mensaje solo lleva la ruta y el error.
    const sesion = {
      ruta: "/perfil",
      email: "estudiante@utp.ac.pa",
      name: "Ana Pérez",
      nota: 95,
    };
    const url = urlReporte(sesion as { ruta: string });
    const texto = mensaje(url);
    expect(texto).not.toContain("estudiante@utp.ac.pa");
    expect(texto).not.toContain("Ana");
    expect(texto).not.toContain("95");
    expect(url).not.toMatch(/email|name|@utp/i);
  });
});

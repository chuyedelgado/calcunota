import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// El limitador habla con Postgres a través de Prisma y lee cabeceras de Next.
// Se sustituyen los dos para probar la lógica sin base ni servidor.
const { upsert, deleteMany, cabeceras } = vi.hoisted(() => ({
  upsert: vi.fn(),
  deleteMany: vi.fn(),
  cabeceras: { valor: new Headers() },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { limitePeticiones: { upsert, deleteMany } },
}));

vi.mock("next/headers", () => ({
  headers: async () => cabeceras.valor,
}));

import { LIMITES, consumirLimite, ipDeLaPeticion, mensajeLimite } from "./limite";

// 10:00:30 UTC: a mitad de un minuto, y a 30 s del final de su ventana de minuto
const AHORA = Date.UTC(2026, 9, 26, 10, 0, 30);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(AHORA);
  upsert.mockReset();
  deleteMany.mockReset().mockResolvedValue({ count: 0 });
  // Sin limpieza oportunista salvo que la prueba la pida
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("consumirLimite", () => {
  it("permite mientras el conteo no pasa del máximo", async () => {
    upsert.mockResolvedValue({ conteo: LIMITES.busquedaPublica.max });
    expect(await consumirLimite("busquedaPublica", "1.2.3.4")).toEqual({
      permitido: true,
      esperaSegundos: 0,
    });
  });

  it("deniega por encima del máximo e informa la espera hasta la siguiente ventana", async () => {
    upsert.mockResolvedValue({ conteo: LIMITES.busquedaPublica.max + 1 });
    expect(await consumirLimite("busquedaPublica", "1.2.3.4")).toEqual({
      permitido: false,
      esperaSegundos: 30,
    });
  });

  it("la clave única incluye el inicio de la ventana, alineado a su tamaño", async () => {
    upsert.mockResolvedValue({ conteo: 1 });
    await consumirLimite("importarPdf", "usuario-1");
    const arg = upsert.mock.calls[0][0];
    expect(arg.where.clave_accion_ventana).toEqual({
      clave: "usuario-1",
      accion: "importarPdf",
      ventana: new Date(Date.UTC(2026, 9, 26, 10, 0, 0)),
    });
    expect(arg.create.conteo).toBe(1);
    expect(arg.update).toEqual({ conteo: { increment: 1 } });
  });

  it("sin clave deja pasar sin tocar la base", async () => {
    expect((await consumirLimite("escrituraAutenticada", "")).permitido).toBe(true);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("FALLA ABIERTO: si la base falla, deja pasar y registra el error", async () => {
    upsert.mockRejectedValue(new Error("ECONNREFUSED"));
    expect(await consumirLimite("escrituraAutenticada", "usuario-1")).toEqual({
      permitido: true,
      esperaSegundos: 0,
    });
    expect(console.error).toHaveBeenCalled();
  });

  it("la limpieza oportunista solo corre a veces y su fallo no afecta la petición", async () => {
    upsert.mockResolvedValue({ conteo: 1 });
    deleteMany.mockRejectedValue(new Error("se cayó"));
    vi.mocked(Math.random).mockReturnValue(0);
    const r = await consumirLimite("busquedaPublica", "1.2.3.4");
    expect(r.permitido).toBe(true);
    expect(deleteMany).toHaveBeenCalledWith({
      where: { ventana: { lt: new Date(AHORA - 60 * 60_000) } },
    });
  });

  it("sin sorteo favorable no limpia", async () => {
    upsert.mockResolvedValue({ conteo: 1 });
    await consumirLimite("busquedaPublica", "1.2.3.4");
    expect(deleteMany).not.toHaveBeenCalled();
  });
});

describe("ipDeLaPeticion", () => {
  it("toma la PRIMERA entrada de X-Forwarded-For", async () => {
    cabeceras.valor = new Headers({ "x-forwarded-for": " 1.1.1.1 , 10.0.0.1" });
    expect(await ipDeLaPeticion()).toBe("1.1.1.1");
  });

  it("cae en X-Real-IP y luego en 'desconocida'", async () => {
    cabeceras.valor = new Headers({ "x-real-ip": "2.2.2.2" });
    expect(await ipDeLaPeticion()).toBe("2.2.2.2");
    cabeceras.valor = new Headers();
    expect(await ipDeLaPeticion()).toBe("desconocida");
  });

  it("recorta a 64 caracteres", async () => {
    cabeceras.valor = new Headers({ "x-forwarded-for": "x".repeat(200) });
    expect(await ipDeLaPeticion()).toHaveLength(64);
  });
});

describe("mensajeLimite", () => {
  it("en segundos por debajo del minuto", () => {
    expect(mensajeLimite(30)).toBe(
      "Has hecho esto demasiadas veces. Vuelve a intentarlo en 30 segundos."
    );
  });

  it("en minutos redondeando hacia arriba, con singular", () => {
    expect(mensajeLimite(60)).toContain("en 1 minuto.");
    expect(mensajeLimite(61)).toContain("en 2 minutos.");
  });
});

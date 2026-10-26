import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearAutoguardado } from "./autoguardado";

// Promesa que se resuelve a mano: simula un guardado en vuelo.
function diferida() {
  let resolver!: () => void;
  const promesa = new Promise<void>((r) => (resolver = r));
  return { promesa, resolver };
}

describe("crearAutoguardado", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("agrupa las teclas de una misma nota en un solo guardado", async () => {
    const guardar = vi.fn(async () => {});
    const ag = crearAutoguardado(guardar, 600);
    ag.programar("n1");
    await vi.advanceTimersByTimeAsync(300);
    ag.programar("n1");
    await vi.advanceTimersByTimeAsync(300);
    expect(guardar).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(guardar).toHaveBeenCalledWith("n1");
    expect(ag.hayPendientes()).toBe(false);
  });

  it("ahora() guarda sin esperar y cancela el timer de esa nota", async () => {
    const guardar = vi.fn(async () => {});
    const ag = crearAutoguardado(guardar, 600);
    ag.programar("n1");
    await ag.ahora("n1");
    expect(guardar).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  it("vaciar() adelanta lo programado en vez de descartarlo (salir en menos de 600 ms)", async () => {
    const guardados: string[] = [];
    const guardar = vi.fn(async (id: string) => {
      guardados.push(id);
    });
    const ag = crearAutoguardado(guardar, 600);
    ag.programar("n1");
    ag.programar("n2");
    await vi.advanceTimersByTimeAsync(100);
    await ag.vaciar();
    expect(guardados.sort()).toEqual(["n1", "n2"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(ag.hayPendientes()).toBe(false);
  });

  it("vaciar() espera también lo que ya estaba en vuelo", async () => {
    const d = diferida();
    const guardar = vi.fn(() => d.promesa);
    const ag = crearAutoguardado(guardar, 600);
    void ag.ahora("n1");
    expect(ag.hayPendientes()).toBe(true);
    let vaciado = false;
    const v = ag.vaciar().then(() => (vaciado = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(vaciado).toBe(false);
    d.resolver();
    await v;
    expect(vaciado).toBe(true);
    expect(ag.hayPendientes()).toBe(false);
  });

  it("encadena los guardados de una misma nota: el segundo sale cuando termina el primero", async () => {
    const d = diferida();
    const orden: string[] = [];
    let llamada = 0;
    const guardar = vi.fn(async () => {
      llamada += 1;
      const yo = llamada;
      orden.push(`inicio ${yo}`);
      if (yo === 1) await d.promesa;
      orden.push(`fin ${yo}`);
    });
    const ag = crearAutoguardado(guardar, 600);
    void ag.ahora("n1");
    const segundo = ag.ahora("n1");
    await vi.advanceTimersByTimeAsync(0);
    expect(orden).toEqual(["inicio 1"]);
    d.resolver();
    await segundo;
    expect(orden).toEqual(["inicio 1", "fin 1", "inicio 2", "fin 2"]);
  });

  it("un guardado que falla no bloquea los siguientes", async () => {
    let primera = true;
    const guardar = vi.fn(async () => {
      if (primera) {
        primera = false;
        throw new Error("red");
      }
    });
    const ag = crearAutoguardado(guardar, 600);
    await ag.ahora("n1");
    await ag.ahora("n1");
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(ag.hayPendientes()).toBe(false);
  });
});

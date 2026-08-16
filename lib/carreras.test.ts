import { describe, it, expect } from "vitest";
import {
  palabrasSignificativas,
  seConfunden,
  palabrasDistintivas,
  resaltarDiferencias,
  planDeReferencia,
} from "./carreras";

// El grupo real que hizo que un usuario de prueba eligiera mal, todas en la
// misma facultad y todas empezando igual.
const SOFTWARE = [
  "Licenciatura en Ingeniería de Software",
  "Licenciatura en Desarrollo de Software",
  "Licenciatura en Desarrollo y Gestión de Software",
];

const negrita = (nombre: string, parecidos: string[]) =>
  nombre
    .split(/\s+/)
    .filter((_, i) => palabrasDistintivas(nombre, parecidos)[i])
    .join(" ");

describe("palabrasSignificativas", () => {
  it("quita preposiciones, el grado de cabeza y las tildes", () => {
    expect(palabrasSignificativas("Licenciatura en Ingeniería de Software")).toEqual([
      "ingenieria",
      "software",
    ]);
  });

  it("conserva 'ingeniería' cuando NO va delante: ahí sí distingue", () => {
    // Es la palabra que separa "Ingeniería de Software" de "Desarrollo de
    // Software". Tratarla siempre como grado se cargaría el caso que importa.
    expect(palabrasSignificativas("Licenciatura en Ingeniería de Software")).toContain("ingenieria");
    expect(palabrasSignificativas("Ingeniería Civil")).toEqual(["civil"]);
  });
});

describe("seConfunden", () => {
  it("agrupa las que de verdad se parecen", () => {
    expect(seConfunden(SOFTWARE[0], SOFTWARE[1])).toBe(true);
    // Una está contenida en la otra: es el par que más se confunde y por eso
    // la proporción se mide contra el nombre más corto.
    expect(seConfunden(SOFTWARE[1], SOFTWARE[2])).toBe(true);
  });

  it("no agrupa carreras sin relación aunque compartan el grado", () => {
    expect(seConfunden(SOFTWARE[0], "Licenciatura en Contabilidad")).toBe(false);
    expect(seConfunden("Técnico en Redes Informáticas", "Licenciatura en Química")).toBe(false);
  });

  it("ignora tildes y mayúsculas: el catálogo real las tiene inconsistentes", () => {
    expect(seConfunden("Licenciatura en Redes Informaticas", "Licenciatura en Redes Informáticas"))
      .toBe(true);
  });
});

describe("palabrasDistintivas", () => {
  it("resalta solo lo que separa a cada una de sus parecidas", () => {
    expect(negrita(SOFTWARE[0], SOFTWARE.slice(1))).toBe("Ingeniería");
    expect(negrita(SOFTWARE[2], [SOFTWARE[0], SOFTWARE[1]])).toBe("Desarrollo Gestión");
  });

  it("nunca resalta preposiciones ni artículos", () => {
    expect(negrita(SOFTWARE[1], [SOFTWARE[0], SOFTWARE[2]])).not.toMatch(/\b(de|y|en)\b/);
  });

  it("sin parecidas no resalta nada: subrayarlo todo es no subrayar nada", () => {
    expect(palabrasDistintivas(SOFTWARE[0], [])).toEqual([false, false, false, false, false]);
  });
});

describe("resaltarDiferencias", () => {
  it("compara contra las parecidas, no contra la lista entera", () => {
    const lista = [...SOFTWARE, "Licenciatura en Contabilidad"].map((nombre) => ({ nombre }));
    const r = resaltarDiferencias(lista);
    // Contabilidad no se parece a ninguna: no tiene con qué confundirse y por
    // tanto no lleva nada resaltado.
    expect(r[3].resaltada.every((x) => !x)).toBe(true);
    // Las de software sí resaltan algo, y nunca el nombre completo.
    for (const c of r.slice(0, 3)) {
      expect(c.resaltada.some((x) => x)).toBe(true);
      expect(c.resaltada.every((x) => x)).toBe(false);
    }
  });
});

describe("planDeReferencia", () => {
  const plan = (id: string, version: string, vigente: boolean) => ({
    id,
    version,
    vigente,
    totalCreditos: 200,
    materias: 60,
  });

  it("prefiere el vigente aunque no sea el más nuevo por versión", () => {
    expect(planDeReferencia([plan("a", "2020", true), plan("b", "2024", false)])?.id).toBe("a");
  });

  it("sin vigente, el más reciente", () => {
    expect(planDeReferencia([plan("a", "2020", false), plan("b", "2024", false)])?.id).toBe("b");
  });

  it("sin planes, null (no se inventa un número de créditos)", () => {
    expect(planDeReferencia([])).toBeNull();
  });
});

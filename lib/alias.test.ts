import { describe, it, expect } from "vitest";
import { aliasDeMateria, cantidadDeAlias } from "./alias";
import { buscar, siglas, coincidePorPrefijos } from "./texto";
import { deduplicarOfrecidas, nombresAmbiguos, type MateriaOfrecida } from "./materiasOfrecidas";
import DICCIONARIO from "./alias-materias.json";

// Materias reales del catálogo, con sus códigos y créditos de producción.
const CATALOGO = [
  { codigo: "0709", nombre: "Ecuaciones Diferenciales Ordinarias" },
  { codigo: "0687", nombre: "Org. y Arquitectura de Computadora" },
  { codigo: "8321", nombre: "Matemática Superiores para Ing" },
  { codigo: "0683", nombre: "Programación de Software I" },
  { codigo: "0684", nombre: "Estructura y Representación de Datos" },
  { codigo: "1194", nombre: "Interacción Humano Computador (Hci)" },
  { codigo: "5002", nombre: "Implementación de Base de Datos I" },
  { codigo: "0689", nombre: "Sistemas Operativos" },
  { codigo: "7987", nombre: "Cálculo I" },
  { codigo: "0855", nombre: "Dibujo Asistido por Computadoras" },
];

// Igual que en la app: el TEXTO es solo el nombre y el código viaja por los
// alias. Si el código entra en el texto, siglas() calcula la sigla de
// "0709 Ecuaciones…" y "EDO" deja de encontrar la materia.
const encontrar = (q: string) =>
  buscar(CATALOGO, q, (m) => m.nombre, (m) => `${m.codigo} ${aliasDeMateria(m.nombre)}`).map((m) => m.nombre);

describe("mecanismo 1: siglas automáticas", () => {
  it("deduce las siglas conocidas sin diccionario", () => {
    expect(siglas("Ecuaciones Diferenciales Ordinarias")).toBe("EDO");
    expect(siglas("Org. y Arquitectura de Computadora")).toBe("OAC");
  });

  it("encuentra la materia escribiendo solo la sigla", () => {
    expect(encontrar("EDO")[0]).toBe("Ecuaciones Diferenciales Ordinarias");
    expect(encontrar("oac")[0]).toBe("Org. y Arquitectura de Computadora");
  });
});

describe("mecanismo 2: prefijos pegados", () => {
  it("reconoce el patrón que ni siglas ni diccionario deducen", () => {
    expect(coincidePorPrefijos("Matemática Superiores para Ing", "matsup")).toBe(true);
    expect(coincidePorPrefijos("Estructura y Representación de Datos", "estrucdat")).toBe(true);
  });

  it("encuentra la materia escribiendo el prefijo pegado", () => {
    expect(encontrar("matsup")[0]).toBe("Matemática Superiores para Ing");
    expect(encontrar("estrucdat")[0]).toBe("Estructura y Representación de Datos");
  });
});

describe("mecanismo 3: diccionario de alias", () => {
  it("el diccionario tiene entradas y devuelve vacío para lo que no está", () => {
    expect(cantidadDeAlias()).toBeGreaterThan(15);
    expect(aliasDeMateria("Materia Inventada Que No Existe")).toBe("");
  });

  it("las notas de procedencia del JSON no se toman por materias", () => {
    // El fichero lleva claves "_procedencia" y "_como_editar" para que dentro de
    // seis meses se sepa de qué plan salió cada tanda. El cargador las ignora.
    const claves = Object.keys(DICCIONARIO as Record<string, string>);
    expect(claves.some((c) => c.startsWith("_"))).toBe(true);
    expect(cantidadDeAlias()).toBe(claves.filter((c) => !c.startsWith("_")).length);
    expect(aliasDeMateria("_procedencia")).toBe("");
  });

  it("busca la clave sin depender de tildes ni mayúsculas", () => {
    expect(aliasDeMateria("CALCULO I")).toContain("calculo dif");
  });

  it("encuentra apodos que no se deducen de ninguna regla", () => {
    expect(encontrar("bd1")).toContain("Implementación de Base de Datos I");
    expect(encontrar("autocad")).toContain("Dibujo Asistido por Computadoras");
  });

  it("lo que YA deducen las siglas o los prefijos no necesita alias", () => {
    // Estos funcionan sin diccionario. Meterlos igualmente sería un error grave,
    // no una redundancia inofensiva: ver la prueba de abajo.
    expect(encontrar("sisop")).toContain("Sistemas Operativos");
    expect(encontrar("progra")).toContain("Programación de Software I");
  });

  it("NINGÚN alias repite la sigla de su propia materia", () => {
    // Esto NO es una redundancia inofensiva. Dentro de buscar(), la rama de
    // alias corre ANTES que la de siglas: si el alias coincide, puntúa 30 y la
    // sigla exacta (70) ya no llega a evaluarse. Poner "edo" en "Ecuaciones
    // Diferenciales Ordinarias" hacía que "Formación de EmprenDEDOres" (40, por
    // el trozo dentro de la palabra) le ganara a la materia correcta.
    //
    // Un alias que los PREFIJOS ya deducen sí es inofensivo: puntúa 30 en vez de
    // 25 y el resultado es el mismo. Por eso aquí solo se vigila la sigla.
    const choques: string[] = [];
    for (const [nombre, apodos] of Object.entries(DICCIONARIO as Record<string, string>)) {
      if (nombre.startsWith("_")) continue; // nota de procedencia, no una materia
      const sigla = siglas(nombre).toLowerCase();
      for (const apodo of apodos.split(" ").filter(Boolean)) {
        if (apodo === sigla) choques.push(`"${apodo}" es la sigla de "${nombre}"`);
      }
    }
    expect(choques).toEqual([]);
  });

  it("el caso que lo destapó: EDO encuentra Ecuaciones Diferenciales Ordinarias", () => {
    const conRuido = [
      { codigo: "1111", nombre: "Formación de Emprendedores" },
      { codigo: "0709", nombre: "Ecuaciones Diferenciales Ordinarias" },
    ];
    const r = buscar(conRuido, "EDO", (m) => m.nombre, (m) => `${m.codigo} ${aliasDeMateria(m.nombre)}`);
    expect(r[0].nombre).toBe("Ecuaciones Diferenciales Ordinarias");
  });
});

describe("los tres en cascada", () => {
  it("el nombre completo sigue ganando al apodo", () => {
    // "calculo" es alias de Cálculo I, pero también su nombre: debe salir primero
    // por coincidencia real, no por el diccionario.
    expect(encontrar("calculo i")[0]).toBe("Cálculo I");
  });

  it("una consulta sin relación no devuelve nada", () => {
    expect(encontrar("zzzzqqq")).toHaveLength(0);
  });

  it("no dispara con consultas de menos de 3 caracteres", () => {
    expect(coincidePorPrefijos("Matemática Superiores para Ing", "ma")).toBe(false);
  });

  it("el código sigue encontrando la materia, por la vía de los alias", () => {
    expect(encontrar("0709")[0]).toBe("Ecuaciones Diferenciales Ordinarias");
    expect(encontrar("7987")[0]).toBe("Cálculo I");
  });

});

describe("deduplicación por nombre + créditos", () => {
  const of = (codigo: string, nombre: string, creditos: number, vigente = true): MateriaOfrecida => ({
    id: codigo,
    codigo,
    nombre,
    creditos,
    vigente,
  });

  it("colapsa la misma materia repetida en varios planes vigentes", () => {
    const r = deduplicarOfrecidas([
      of("0683", "Programación I", 4),
      of("0683", "Programación I", 4),
      of("5001", "Programación I", 4),
    ]);
    expect(r).toHaveLength(1);
    // Elección estable: el código menor, no lo que devuelva la base ese día.
    expect(r[0].codigo).toBe("0683");
  });

  it("NO colapsa cuando los créditos difieren: son materias distintas", () => {
    const r = deduplicarOfrecidas([of("0855", "Dibujo", 3), of("7979", "Dibujo", 4)]);
    expect(r).toHaveLength(2);
    expect(r.map((m) => m.creditos).sort()).toEqual([3, 4]);
  });

  it("ante empate de nombre y créditos, gana la vigente", () => {
    const r = deduplicarOfrecidas([of("9999", "Química", 3, false), of("0608", "Química", 3, true)]);
    expect(r).toHaveLength(1);
    expect(r[0].vigente).toBe(true);
  });

  it("marca como ambiguos solo los nombres con más de una entrada", () => {
    const amb = nombresAmbiguos([of("0855", "Dibujo", 3), of("7979", "Dibujo", 4), of("7987", "Cálculo I", 5)]);
    expect(amb.has("dibujo")).toBe(true);
    expect(amb.has("calculo i")).toBe(false);
  });

  it("ignora tildes y mayúsculas al deduplicar", () => {
    expect(deduplicarOfrecidas([of("a", "Cálculo I", 5), of("b", "CALCULO I", 5)])).toHaveLength(1);
  });
});

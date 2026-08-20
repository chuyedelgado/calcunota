import { describe, it, expect } from "vitest";
import {
  nombreCortoProfesor,
  nombresCortosDeCatalogo,
  validarNombreProfesor,
} from "./profesor";

// Casos REALES del directorio de la UTP (FISC). Cada uno está contrastado con el
// correo institucional del docente, que la UTP forma como nombre.apellido@ y es
// el único contraste independiente que hay.
describe("nombreCortoProfesor", () => {
  it("caso normal: primer nombre y primer apellido", () => {
    expect(nombreCortoProfesor("Afranchi Murillo, Aldo")).toBe("Aldo Afranchi");
    expect(nombreCortoProfesor("Almaeni Sanchez, Ahlam Alia")).toBe("Ahlam Almaeni");
  });

  it("apellido de casada: se queda el de soltera, que es el primero", () => {
    // El correo de esta docente es gisela.clunie@ (apellido de casada), pero su
    // primer apellido es Torres. El correo NO manda aquí.
    expect(nombreCortoProfesor("Torres de Clunie, Gisela Esperanza")).toBe("Gisela Torres");
    expect(nombreCortoProfesor("Almengor Dominguez de Chanis, Angela")).toBe("Angela Almengor");
    expect(nombreCortoProfesor("Barraza de Justiniani, Janitza del Carmen")).toBe("Janitza Barraza");
  });

  it("apellido compuesto con prefijo: 'Mc Lean' es UNO, no 'Mc'", () => {
    // Confirmado por jose.mclean@utp.ac.pa. Sin esta regla saldría "Jose Mc".
    expect(nombreCortoProfesor("Mc Lean Ruiz, Jose Antonio")).toBe("Jose Mc Lean");
  });

  it("el prefijo solo cuenta al PRINCIPIO del apellido", () => {
    // Aquí "Mc Farlane" y "Mc Courthey" son el SEGUNDO apellido: no se tocan.
    expect(nombreCortoProfesor("Hart Mc Farlane, Kathya Svetlana")).toBe("Kathya Hart");
    expect(nombreCortoProfesor("Zurita Mc Courthey, Armando Alberto")).toBe("Armando Zurita");
  });

  it("varios nombres de pila: solo el primero", () => {
    expect(nombreCortoProfesor("Alvarado Barroso de Araya, Amarilis de los Angeles")).toBe(
      "Amarilis Alvarado",
    );
    expect(nombreCortoProfesor("Valderrama Bahamondez, Elba del Carmen")).toBe("Elba Valderrama");
  });

  it("un solo apellido", () => {
    expect(nombreCortoProfesor("Martin, Aly Manuel")).toBe("Aly Martin");
    expect(nombreCortoProfesor("Perez, Sharon Lisseth")).toBe("Sharon Perez");
  });

  it("el 'de' colgando del directorio no rompe nada", () => {
    // El portal escribe "CLUNIE BEAUFOND DE , CLIFTON EDUARDO", con el de suelto.
    expect(nombreCortoProfesor("Clunie Beaufond de, Clifton Eduardo")).toBe("Clifton Clunie");
    expect(nombreCortoProfesor("Rovetto Rios de, Carlos Alvino")).toBe("Carlos Rovetto");
  });

  it("conserva tildes y ñ", () => {
    expect(nombreCortoProfesor("Cedeño Moreno, Denis Elvira")).toBe("Denis Cedeño");
    expect(nombreCortoProfesor("Castillo García, Vanessa Isabel")).toBe("Vanessa Castillo");
    expect(nombreCortoProfesor("Tuñon Castillo, Modaldo Antonio")).toBe("Modaldo Tuñon");
  });

  it("sin coma NO adivina: devuelve lo que hay", () => {
    // Un nombre sin la frontera apellidos/nombres no se puede cortar sin
    // inventar. Antes que enseñar algo falso, se enseña entero.
    expect(nombreCortoProfesor("Aldo Afranchi Murillo")).toBe("Aldo Afranchi Murillo");
    expect(nombreCortoProfesor("")).toBe("");
  });
});

describe("validarNombreProfesor", () => {
  it("acepta los nombres reales del directorio", () => {
    for (const n of [
      "Afranchi Murillo, Aldo",
      "Cedeño Moreno, Denis Elvira",
      "Mc Lean Ruiz, Jose Antonio",
    ]) {
      expect(validarNombreProfesor(n).ok).toBe(true);
    }
  });

  it("rechaza lo que no es un nombre", () => {
    expect(validarNombreProfesor("X").ok).toBe(false);
    expect(validarNombreProfesor("Profesor 123").ok).toBe(false);
  });
});

describe("apellidos compuestos declarados", () => {
  it("Sanchez Galan se muestra entero, como en su correo institucional", () => {
    expect(nombreCortoProfesor("Sanchez Galan Frauca de, Javier Enrique")).toBe(
      "Javier Sanchez Galan",
    );
  });

  it("no arrastra a otros que empiezan por Sanchez", () => {
    expect(nombreCortoProfesor("Sanchez Ruiloba de Ching, Jacqueline Ivette")).toBe(
      "Jacqueline Sanchez",
    );
    expect(nombreCortoProfesor("Sanchez Sanchez, Marlina Elizabeth")).toBe("Marlina Sanchez");
  });
});

describe("nombresCortosDeCatalogo", () => {
  const p = (id: string, nombre: string) => ({ id, nombre });

  it("sin choques, deja el nombre corto", () => {
    const m = nombresCortosDeCatalogo([p("1", "Afranchi Murillo, Aldo"), p("2", "Wong Diaz, David")]);
    expect(m.get("1")).toBe("Aldo Afranchi");
    expect(m.get("2")).toBe("David Wong");
  });

  it("dos personas distintas con el mismo corto se separan por el segundo apellido", () => {
    // Caso REAL de Ingeniería Civil: dos Everardo Cristobal Meza.
    const m = nombresCortosDeCatalogo([
      p("1", "Meza Macias, Everardo Cristobal"),
      p("2", "Meza Diaz, Everardo Cristobal"),
    ]);
    expect(m.get("1")).toBe("Everardo Meza Macias");
    expect(m.get("2")).toBe("Everardo Meza Diaz");
    expect(m.get("1")).not.toBe(m.get("2"));
  });

  it("solo se alargan los que chocan, no el resto", () => {
    const m = nombresCortosDeCatalogo([
      p("1", "Meza Macias, Everardo Cristobal"),
      p("2", "Meza Diaz, Everardo Cristobal"),
      p("3", "Wong Diaz, David"),
    ]);
    expect(m.get("3")).toBe("David Wong");
  });

  it("ignora tildes al detectar el choque", () => {
    const m = nombresCortosDeCatalogo([
      p("1", "Nuñez Perez, Maria"),
      p("2", "Nunez Gomez, Maria"),
    ]);
    expect(m.get("1")).not.toBe(m.get("2"));
  });
});

describe("nombres de pila compuestos", () => {
  it("no parte un nombre chino por la mitad", () => {
    // Su correo es kalai.ng@utp.ac.pa: "Ka Lai" es UN nombre.
    expect(nombreCortoProfesor("Ng Puga, Ka Lai Nieve")).toBe("Ka Lai Ng");
  });

  it("no arrastra a otros que empiezan por Ka", () => {
    expect(nombreCortoProfesor("Perez, Ka Miguel")).toBe("Ka Perez");
  });
});

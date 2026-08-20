// Validación de los nombres de profesor ANTES de escribirlos en el catálogo.
//
// POR QUÉ: `Profesor` es el único sitio de la app donde un usuario escribe datos
// que OTROS ven. El nombre acaba en el desplegable de cierre de curso de todos
// los estudiantes de la universidad y en la calculadora pública, que no exige
// sesión. Sin límite de longitud ni de caracteres, una cuenta podía inyectar
// texto arbitrario y sin tope en un catálogo compartido, sin forma de deshacerlo
// desde la app.
//
// La normalización (espacios y capitalización) sigue viviendo en lib/texto.ts;
// aquí solo se decide si el nombre es admisible. Son dos cosas distintas y
// conviene que no se mezclen.

import { nombreProfesor } from "@/lib/texto";

export const MAX_NOMBRE_PROFESOR = 60;
const MIN_NOMBRE_PROFESOR = 2;

// Letras (con tildes y ñ), espacios, puntos, guiones, apóstrofos Y COMA. Nada
// más: ni dígitos, ni emoji, ni signos de puntuación que permitan maquetar el
// desplegable ajeno. \p{L} cubre el alfabeto y \p{M} las marcas diacríticas que
// quedan sueltas cuando el texto llega descompuesto (NFD).
//
// La coma entra porque el nombre se guarda como "Apellidos, Nombres", que es el
// formato del directorio oficial y lo único que marca dónde acaban los
// apellidos (ver nombreCortoProfesor). Es inofensiva: no permite maquetar nada,
// y desde que el estudiante no puede dar de alta profesores este validador solo
// se aplica al cargador del listado oficial.
const PERMITIDOS = /^[\p{L}\p{M}][\p{L}\p{M} .,'’-]*$/u;

export type NombreValidado =
  | { ok: true; nombre: string }
  | { ok: false; error: string };

/**
 * Normaliza y valida un nombre de profesor.
 *
 * Devuelve `{ ok: true, nombre: "" }` cuando la entrada viene vacía: el profesor
 * es opcional en todos los flujos, así que "sin profesor" es válido y quien llama
 * simplemente no hace el upsert.
 */
export function validarNombreProfesor(entrada: string | null | undefined): NombreValidado {
  const nombre = nombreProfesor(String(entrada ?? ""));
  if (!nombre) return { ok: true, nombre: "" };

  if (nombre.length < MIN_NOMBRE_PROFESOR) {
    return { ok: false, error: "El nombre del profesor es demasiado corto." };
  }
  if (nombre.length > MAX_NOMBRE_PROFESOR) {
    return {
      ok: false,
      error: `El nombre del profesor no puede pasar de ${MAX_NOMBRE_PROFESOR} caracteres.`,
    };
  }
  if (!PERMITIDOS.test(nombre)) {
    return {
      ok: false,
      error: "El nombre del profesor solo admite letras, espacios, puntos, guiones y apóstrofos.",
    };
  }
  return { ok: true, nombre };
}

/**
 * Nombre para MOSTRAR: primer nombre y primer apellido.
 *
 * "Alvarado Barroso de Araya, Amarilis de los Angeles" → "Amarilis Alvarado".
 *
 * POR QUÉ SE GUARDA EL NOMBRE COMPLETO Y SE ACORTA AQUÍ, y no al revés. La
 * clave única del catálogo es (universidadId, nombre): si se guardara el nombre
 * corto, dos docentes que se redujeran al mismo texto se fundirían en UNA SOLA
 * FILA sin avisar, y con cursos ya apuntando ahí no habría forma de notarlo.
 * En la FISC no choca ninguno de los 87, pero es una facultad de diez.
 * Guardando el completo, además, el estudiante encuentra a su profesor
 * escribiendo el apellido materno.
 *
 * POR QUÉ EL NOMBRE SE GUARDA COMO "Apellidos, Nombres". Es el formato del
 * directorio oficial de la UTP y es el único que dice DÓNDE acaban los apellidos
 * y empiezan los nombres. En "Amarilis de los Angeles Alvarado Barroso" esa
 * frontera se pierde y el acortado se vuelve adivinanza.
 */

/** Partículas que no son un apellido por sí solas: "de", "de la"… */
const PARTICULAS = new Set(["de", "del", "la", "las", "los", "y", "san", "santa"]);

/**
 * Prefijos que forman UN apellido con la palabra siguiente. Sin esto,
 * "Mc Lean Ruiz, Jose Antonio" se mostraría como "Jose Mc". El correo
 * institucional del docente (jose.mclean@utp.ac.pa) lo confirma.
 */
const COMPUESTOS = new Set(["mc", "mac", "van", "von", "da", "di"]);

/**
 * Apellidos compuestos que no se detectan por un prefijo y hay que declarar.
 * Se añaden UNO A UNO y con motivo, nunca por parecido: partir mal el apellido
 * de alguien es escribir mal su nombre.
 *
 * - "sanchez galan": el propio correo de la UTP lo trata como una unidad
 *   (javier.sanchezgalan@utp.ac.pa) y así se decidió mostrarlo.
 */
const COMPUESTOS_CONOCIDOS = new Set(["sanchez galan"]);

/**
 * Nombres de pila que son UNO solo aunque lleven espacio. Sin esto, "Ng Puga,
 * Ka Lai Nieve" se mostraría como "Ka Ng", partiendo por la mitad un nombre
 * chino. Su correo (kalai.ng@utp.ac.pa) lo confirma.
 *
 * Misma regla que arriba: se declaran uno a uno y con motivo.
 */
const NOMBRES_COMPUESTOS = new Set(["ka lai"]);

export function nombreCortoProfesor(nombre: string): string {
  const [apellidos = "", nombres = ""] = nombre.split(",");
  // Sin coma no se sabe dónde acaba el apellido: se devuelve tal cual antes que
  // inventar un corte.
  if (!nombres.trim()) return nombre.trim();

  const partes = apellidos.trim().split(/\s+/).filter(Boolean);
  let apellido = partes[0] ?? "";
  if (partes.length > 1) {
    const primera = partes[0].toLocaleLowerCase("es");
    const dos = `${partes[0]} ${partes[1]}`;
    if (
      PARTICULAS.has(primera) ||
      COMPUESTOS.has(primera) ||
      COMPUESTOS_CONOCIDOS.has(dos.toLocaleLowerCase("es"))
    ) {
      apellido = dos;
    }
  }

  const pilas = nombres.trim().split(/\s+/).filter(Boolean);
  let primerNombre = pilas[0] ?? "";
  if (pilas.length > 1) {
    const dosPilas = `${pilas[0]} ${pilas[1]}`;
    if (NOMBRES_COMPUESTOS.has(dosPilas.toLocaleLowerCase("es"))) primerNombre = dosPilas;
  }
  return [primerNombre, apellido].filter(Boolean).join(" ");
}

/**
 * Nombres cortos para TODO el catálogo, garantizando que no haya dos iguales.
 *
 * POR QUÉ HACE FALTA. "Primer nombre + primer apellido" no es único: en la
 * Facultad de Ingeniería Civil conviven MEZA MACIAS, EVERARDO CRISTOBAL y MEZA
 * DIAZ, EVERARDO CRISTOBAL. Son DOS personas distintas, y enseñar "Everardo
 * Meza" dos veces en el desplegable obliga a elegir a ciegas.
 *
 * Cuando dos chocan se les añade el segundo apellido, y solo a ellos: alargar
 * los 220 nombres para resolver un choque de dos es empeorar el 99% para
 * arreglar el 1%. Si aun así siguieran empatados se recurre al nombre completo,
 * que es feo pero nunca miente.
 */
export function nombresCortosDeCatalogo<T extends { id: string; nombre: string }>(
  profesores: T[],
): Map<string, string> {
  const clave = (s: string) => s.toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "");

  const grupos = new Map<string, T[]>();
  for (const p of profesores) {
    const k = clave(nombreCortoProfesor(p.nombre));
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(p);
  }

  const salida = new Map<string, string>();
  for (const grupo of grupos.values()) {
    if (grupo.length === 1) {
      salida.set(grupo[0].id, nombreCortoProfesor(grupo[0].nombre));
      continue;
    }
    for (const p of grupo) {
      const [apellidos = ""] = p.nombre.split(",");
      const partes = apellidos.trim().split(/\s+/).filter(Boolean);
      const corto = nombreCortoProfesor(p.nombre);
      // El segundo apellido es la primera palabra que el corto aún no incluye.
      const yaUsadas = clave(corto).split(" ");
      const extra = partes.find((x) => !yaUsadas.includes(clave(x)));
      salida.set(p.id, extra ? `${corto} ${extra}` : p.nombre);
    }
  }
  return salida;
}

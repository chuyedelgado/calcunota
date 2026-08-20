import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { nombreProfesor } from "../lib/texto";
import { validarNombreProfesor } from "../lib/profesor";

/**
 * Carga el listado OFICIAL de profesores, marcados como verificados.
 *
 * Es la otra mitad de limpiar-profesores.ts: uno saca lo que inventaron los
 * usuarios, este mete lo que la universidad reconoce. Solo lo que entra por aquí
 * queda con `verificado: true`, y solo eso ve el estudiante en el desplegable.
 *
 * FORMATO DE ENTRADA. Un fichero de texto con UN NOMBRE POR LÍNEA, o un JSON con
 * un array de cadenas o de `{ nombre, facultad? }`. Las líneas vacías y las que
 * empiezan por `#` se ignoran, para poder anotar el fichero.
 *
 *   npx tsx prisma/cargar-profesores.ts profesores.txt                  # simula
 *   npx tsx prisma/cargar-profesores.ts profesores.txt --aplicar
 *   npx tsx prisma/cargar-profesores.ts profesores.txt --facultad "Ingeniería de Sistemas Computacionales"
 *
 * NO SE INVENTA NADA. Si un nombre no pasa la validación se informa y se salta;
 * no se "arregla" a ojo. Un nombre mal cargado es indistinguible para el
 * estudiante de uno inventado por otro usuario, que es justo el problema que se
 * está resolviendo.
 *
 * Es dato, no esquema: se ejecuta A MANO y nunca en el build.
 */

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const args = process.argv.slice(2);
const aplicar = args.includes("--aplicar");
const ruta = args.find((a) => !a.startsWith("--"));
const iFac = args.indexOf("--facultad");
const facultadNombre = iFac >= 0 ? args[iFac + 1] : null;
const SIGLAS_UNIVERSIDAD = "UTP";

/** Extrae los nombres del fichero, sea texto plano o JSON. */
function leerNombres(ruta: string): string[] {
  const crudo = readFileSync(ruta, "utf8").trim();
  if (crudo.startsWith("[") || crudo.startsWith("{")) {
    const datos = JSON.parse(crudo);
    const lista = Array.isArray(datos) ? datos : (datos.profesores ?? []);
    return lista.map((x: unknown) =>
      typeof x === "string" ? x : String((x as { nombre?: string }).nombre ?? ""),
    );
  }
  return crudo
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
}

async function main() {
  if (!ruta) {
    console.error(
      "Falta el fichero. Uso:\n" +
        "  npx tsx prisma/cargar-profesores.ts <fichero> [--facultad \"<nombre>\"] [--aplicar]\n",
    );
    process.exitCode = 1;
    return;
  }

  const universidad = await prisma.universidad.findFirst({
    where: { siglas: SIGLAS_UNIVERSIDAD },
    select: { id: true, nombre: true },
  });
  if (!universidad) {
    console.error(`No existe la universidad con siglas ${SIGLAS_UNIVERSIDAD}.`);
    process.exitCode = 1;
    return;
  }

  let facultadId: string | null = null;
  if (facultadNombre) {
    const f = await prisma.facultad.findFirst({
      where: { universidadId: universidad.id, nombre: facultadNombre },
      select: { id: true, nombre: true },
    });
    if (!f) {
      console.error(`No existe la facultad "${facultadNombre}" en ${universidad.nombre}.`);
      process.exitCode = 1;
      return;
    }
    facultadId = f.id;
    console.log(`Facultad: ${f.nombre}`);
  }

  const crudos = leerNombres(ruta);
  console.log(`\nLeídos ${crudos.length} nombres de ${ruta}`);

  const buenos = new Map<string, string>(); // clave de deduplicado -> nombre a guardar
  const malos: { entrada: string; motivo: string }[] = [];

  for (const crudo of crudos) {
    // El validador se usa solo para RECHAZAR (longitud y caracteres admitidos).
    const v = validarNombreProfesor(crudo);
    if (!v.ok) {
      malos.push({ entrada: crudo, motivo: v.error });
      continue;
    }
    if (!v.nombre) {
      malos.push({ entrada: crudo, motivo: "queda vacío tras normalizar" });
      continue;
    }

    // LA FUENTE MANDA en la capitalización, con UNA excepción: cuando viene
    // todo en mayúsculas.
    //
    // Por qué la regla general. nombreProfesor() no recapitaliza tras apóstrofo
    // ni guion (deuda #7 de CLAUDE.md): convierte "Pérez-Sáenz" en "Pérez-sáenz"
    // y "D'Angelo" en "D'angelo". Este listado es el OFICIAL y se marca como
    // verificado; un apellido mal escrito en la lista buena rompe justo la
    // credibilidad que se intenta recuperar. lib/texto.ts es de solo lectura,
    // así que la decisión se toma aquí: no "arreglamos" la fuente.
    //
    // Por qué la excepción. El directorio de la UTP publica los nombres en
    // MAYÚSCULAS ("AFRANCHI MURILLO, ALDO"). Eso no es una capitalización que
    // respetar: es la AUSENCIA de ella, y dejarla tal cual pondría el
    // desplegable a gritos. Ahí sí se convierte a Título.
    //
    // Riesgo asumido y comprobado: si un nombre en mayúsculas llevara apóstrofo
    // o guion, la deuda #7 lo estropearía. Ninguno de los 87 de la FISC lo
    // lleva; el script avisa si aparece uno.
    const limpio = crudo.trim().replace(/\s+/g, " ");
    const soloMayusculas = limpio === limpio.toLocaleUpperCase("es");
    if (soloMayusculas && /['’-]/.test(limpio)) {
      malos.push({
        entrada: crudo,
        motivo: "va en MAYÚSCULAS y lleva apóstrofo o guion: revísalo y cárgalo ya capitalizado",
      });
      continue;
    }
    const nombre = soloMayusculas ? nombreProfesor(limpio) : limpio;
    const clave = nombreProfesor(v.nombre).toLocaleLowerCase("es");
    if (!buenos.has(clave)) buenos.set(clave, nombre);
  }

  const yaEstan = await prisma.profesor.findMany({
    where: { universidadId: universidad.id, nombre: { in: [...buenos.values()] } },
    select: { nombre: true, verificado: true },
  });
  const mapaExistentes = new Map(yaEstan.map((p) => [p.nombre, p.verificado]));
  const nuevos = [...buenos.values()].filter((n) => !mapaExistentes.has(n));
  const aVerificar = [...buenos.values()].filter((n) => mapaExistentes.get(n) === false);

  console.log(`  válidos y únicos ..... ${buenos.size}`);
  console.log(`  ya en el catálogo .... ${mapaExistentes.size}`);
  console.log(`    de ellos, sin verificar (se marcarán) ... ${aVerificar.length}`);
  console.log(`  nuevos a crear ....... ${nuevos.length}`);
  console.log(`  descartados .......... ${malos.length}`);

  if (malos.length) {
    console.log(`\nDescartados (no se cargan; corrige el fichero si alguno debería entrar):`);
    for (const m of malos.slice(0, 20)) console.log(`  "${m.entrada}" → ${m.motivo}`);
    if (malos.length > 20) console.log(`  … y ${malos.length - 20} más`);
  }

  if (!aplicar) {
    console.log(`\nSIMULACIÓN. No se ha escrito nada. Repite con --aplicar.\n`);
    return;
  }

  let creados = 0;
  let marcados = 0;
  for (const nombre of buenos.values()) {
    const r = await prisma.profesor.upsert({
      where: { universidadId_nombre: { universidadId: universidad.id, nombre } },
      create: { nombre, universidadId: universidad.id, facultadId, verificado: true },
      update: { verificado: true, ...(facultadId ? { facultadId } : {}) },
      select: { id: true },
    });
    if (mapaExistentes.has(nombre)) marcados++;
    else creados++;
    void r;
  }

  console.log(`\n✓ ${creados} profesores creados, ${marcados} actualizados a verificado.`);
  console.log(`  Aparecerán en los desplegables en menos de 2 minutos (caché de lib/catalogo.ts).\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

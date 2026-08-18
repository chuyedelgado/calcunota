import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Borra del catálogo los profesores que NO están verificados.
 *
 * POR QUÉ EXISTE. `Profesor` es un catálogo compartido y hasta ahora cualquier
 * estudiante podía dar de alta filas escribiendo un nombre. Un usuario metió
 * nombres ficticios y obscenos que veían todos los demás, incluida la
 * calculadora pública, que no pide sesión.
 *
 * El código ya no crea profesores desde datos del estudiante y todas las listas
 * filtran por `verificado` (ver lib/catalogoProfesores.ts), así que los nombres
 * inventados YA no se ven. Este script es el segundo paso: sacarlos de la base.
 *
 * POR QUÉ SE PUEDE BORRAR SIN MIEDO. `Curso.profesorId` y `Seccion.profesorId`
 * son opcionales y con ON DELETE SET NULL (migraciones
 * 20260724002646_esquema_inicial y 20260729031021_secciones_anidadas). Borrar un
 * profesor NO borra cursos, ni secciones, ni notas: deja el campo en `null` y el
 * curso pasa a leerse como "Sin profesor". El índice y el avance no se mueven,
 * porque el profesor no entra en ninguna de las dos cuentas.
 *
 * CONTRA QUÉ BASE. La de desarrollo no tiene el problema: los nombres malos
 * están en PRODUCCIÓN. Hay que pasar la cadena en el momento y borrarla después:
 *
 *   npx tsx prisma/limpiar-profesores.ts                      # simula, base del .env
 *   DATABASE_URL="<producción>" npx tsx prisma/limpiar-profesores.ts
 *   DATABASE_URL="<producción>" npx tsx prisma/limpiar-profesores.ts --aplicar
 *
 * NO imprime los nombres salvo con --mostrar: el objetivo es no volver a
 * escribir en ningún sitio lo que un usuario metió. Para decidir basta con
 * cuántos son y cuántos cursos quedan sin profesor.
 */

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const aplicar = process.argv.includes("--aplicar");
const mostrar = process.argv.includes("--mostrar");

async function main() {
  const total = await prisma.profesor.count();
  const verificados = await prisma.profesor.count({ where: { verificado: true } });

  const sospechosos = await prisma.profesor.findMany({
    where: { verificado: false },
    select: {
      id: true,
      nombre: true,
      _count: { select: { cursos: true, secciones: true } },
    },
    orderBy: { nombre: "asc" },
  });

  const cursosAfectados = sospechosos.reduce((n, p) => n + p._count.cursos, 0);
  const seccionesAfectadas = sospechosos.reduce((n, p) => n + p._count.secciones, 0);

  console.log(`\nCatálogo de profesores`);
  console.log(`  total ................ ${total}`);
  console.log(`  verificados .......... ${verificados}   (se quedan)`);
  console.log(`  sin verificar ........ ${sospechosos.length}   (se borran)`);
  console.log(`\nAl borrarlos, quedan SIN profesor (nada más cambia):`);
  console.log(`  cursos ............... ${cursosAfectados}`);
  console.log(`  secciones ............ ${seccionesAfectadas}`);

  if (mostrar) {
    console.log(`\nNombres a borrar:`);
    for (const p of sospechosos) {
      console.log(`  ${p.nombre}   (${p._count.cursos} cursos, ${p._count.secciones} secciones)`);
    }
  } else if (sospechosos.length > 0) {
    console.log(`\n  (usa --mostrar para verlos; por defecto no se imprimen)`);
  }

  if (verificados === 0) {
    console.log(
      `\n⚠  NINGÚN profesor está verificado, así que el catálogo quedará VACÍO.\n` +
        `   No es un error: el profesor es opcional y la app funciona sin él. Pero\n` +
        `   conviene cargar el listado oficial (prisma/cargar-profesores.ts) para\n` +
        `   que los estudiantes tengan de dónde elegir.`,
    );
  }

  if (!aplicar) {
    console.log(`\nSIMULACIÓN. No se ha borrado nada. Repite con --aplicar.\n`);
    return;
  }

  const r = await prisma.profesor.deleteMany({ where: { verificado: false } });
  console.log(`\n✓ Borrados ${r.count} profesores sin verificar.`);
  console.log(`  Los cursos afectados quedaron con profesor en blanco; sus notas intactas.\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

// Preparación de las pruebas de interfaz CON SESIÓN (CU-04, CU-11 y CU-13).
//
// EL LOGIN ES CON GOOGLE Y NO SE AUTOMATIZA. La sesión de CalcuNota es un JWT
// en una cookie firmada con AUTH_SECRET (auth.ts, estrategia "jwt"). Así que en
// vez de pasar por Google, este archivo:
//
//   1. siembra en la base LOCAL de pruebas tres estudiantes con su expediente;
//   2. firma para cada uno la cookie de sesión que Auth.js emitiría tras el
//      login (mismo formato, mismo nombre, el secreto de pruebas);
//   3. la deja en pruebas/e2e/.auth/<rol>.json para que cada caso entre ya
//      autenticado (storageState de Playwright).
//
// La app no se toca: valida esa cookie con su propio código de auth, igual que
// la de un usuario real. Se re-siembra en cada ejecución: los casos son
// independientes del orden y de corridas anteriores.

import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { encode } from "@auth/core/jwt";
import { PrismaClient, type PeriodoPlan } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { BASE_E2E, CARPETA_AUTH, DATOS_SEMBRADOS, PUERTO_E2E, SECRETO_E2E, sesionDe } from "./entorno";
import { letraAPuntos, type Letra } from "../../lib/calculos";
import { parsearHistorial } from "../../lib/importarHistorial";
import { emparejarHistorial } from "../../lib/emparejarHistorial";
import { textoHistorialReal, planDelEstudianteM2024, catalogoUniversidad, cursoDesdeEmparejamiento } from "../expedienteReal";
import { readFileSync } from "node:fs";
import path from "node:path";

const COOKIE = "authjs.session-token";
const VERSION_PLAN = "E2E-M2024";

export default async function preparar() {
  if (!/e2e/i.test(BASE_E2E)) {
    throw new Error(`Las pruebas de interfaz solo siembran una base "e2e". Recibí: ${BASE_E2E}`);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: BASE_E2E }) });
  try {
    const utp = await prisma.universidad.findUnique({ where: { siglas: "UTP" } });
    if (!utp) throw new Error("La base e2e no tiene la UTP. Corre antes `npx prisma db seed` (pruebas/README.md).");

    // ── El plan M-2024 del portal, igual que en los casos de Vitest ───────────
    const carrera =
      (await prisma.carrera.findFirst({ where: { nombre: { contains: "Ingeniería de Software", mode: "insensitive" } } })) ??
      (await prisma.carrera.findFirstOrThrow());
    const plan = await prisma.planEstudio.upsert({
      where: { carreraId_version: { carreraId: carrera.id, version: VERSION_PLAN } },
      update: { totalCreditos: 203 },
      create: { carreraId: carrera.id, version: VERSION_PLAN, vigente: false, totalCreditos: 203 },
    });
    type MateriaJson = { codigo: string; nombre: string; creditos: number; fundamental: boolean; anio?: number; periodo?: PeriodoPlan };
    const matricula: { archivo: string; materias: MateriaJson[] }[] = JSON.parse(
      readFileSync(path.resolve(process.cwd(), "scraping_materias/planes_matricula.json"), "utf8"),
    );
    const fuente = matricula.find((p) => p.archivo === "utp-fisc-ing-software-m2024.pdf")!;
    const idPorCodigo = new Map<string, string>();
    for (const m of fuente.materias) {
      const materia = await prisma.materia.upsert({
        where: { universidadId_codigo: { universidadId: utp.id, codigo: m.codigo } },
        update: {},
        create: { universidadId: utp.id, codigo: m.codigo, nombre: m.nombre },
      });
      idPorCodigo.set(m.codigo, materia.id);
      await prisma.materiaPlan.upsert({
        where: { planId_materiaId: { planId: plan.id, materiaId: materia.id } },
        update: { creditos: m.creditos, fundamental: m.fundamental },
        create: {
          planId: plan.id,
          materiaId: materia.id,
          creditos: m.creditos,
          fundamental: m.fundamental,
          anio: m.anio ?? null,
          periodo: m.periodo ?? null,
        },
      });
    }
    // Las materias del catálogo que el expediente real usa fuera del plan.
    for (const m of catalogoUniversidad()) {
      if (idPorCodigo.has(m.codigo)) continue;
      const existente = await prisma.materia.findUnique({
        where: { universidadId_codigo: { universidadId: utp.id, codigo: m.codigo } },
        select: { id: true },
      });
      if (existente) idPorCodigo.set(m.codigo, existente.id);
    }

    const periodo = async (anio: number, tipo: PeriodoPlan) =>
      (await prisma.periodo.upsert({ where: { anio_tipo: { anio, tipo } }, update: {}, create: { anio, tipo } })).id;

    // ── El expediente real, ya importado (34 cursos por letra) ────────────────
    const filas = parsearHistorial(textoHistorialReal()).filas;
    const expediente = emparejarHistorial(filas, planDelEstudianteM2024(), catalogoUniversidad()).map(cursoDesdeEmparejamiento);

    async function estudiante(rol: "importar" | "cierre" | "carrera") {
      const email = `${rol}@e2e.calcunota.test`;
      await prisma.user.deleteMany({ where: { email } }); // cascada: perfil, cursos, notas
      const user = await prisma.user.create({ data: { email, name: `Estudiante E2E (${rol})` } });
      const perfil = await prisma.perfilEstudiante.create({
        data: { userId: user.id, universidadId: utp!.id, planId: plan.id, anioIngreso: 2024 },
      });
      return { user, perfil };
    }

    async function cargarExpediente(perfilId: string) {
      for (const c of expediente) {
        const materiaId = idPorCodigo.get(c.materiaId);
        if (!materiaId) throw new Error(`La materia ${c.materiaId} no está en la base e2e`);
        await prisma.curso.create({
          data: {
            perfilId,
            materiaId,
            periodoId: await periodo(c.periodo.anio, c.periodo.tipo as PeriodoPlan),
            estado: c.estado as "APROBADO" | "REPROBADO" | "RETIRADO",
            notaFinal: null,
            letraFinal: c.letra ?? null,
            puntos: c.letra ? letraAPuntos(c.letra as Letra) : null,
            creditos: c.creditos,
            fundamental: false,
          },
        });
      }
    }

    // Materias del plan que el expediente real todavía no tiene: el semestre en curso.
    const enExpediente = new Set(expediente.map((c) => c.materiaId));
    const libres = fuente.materias.filter((m) => !enExpediente.has(m.codigo) && m.creditos === 4);

    async function cursoConNotas(
      perfilId: string,
      codigo: string,
      secciones: { nombre: string; porcentaje: number; notas: (number | null)[]; puntajeMax?: number }[],
    ) {
      const curso = await prisma.curso.create({
        data: {
          perfilId,
          materiaId: idPorCodigo.get(codigo)!,
          periodoId: await periodo(2026, "SEGUNDO_SEMESTRE"),
          estado: "EN_CURSO",
          creditos: 4,
          fundamental: false,
        },
      });
      for (const [i, s] of secciones.entries()) {
        await prisma.seccion.create({
          data: {
            cursoId: curso.id,
            nombre: s.nombre,
            porcentaje: s.porcentaje,
            cantidad: s.notas.length,
            orden: i,
            notas: {
              create: s.notas.map((puntaje, k) => ({ orden: k + 1, puntaje, puntajeMax: s.puntajeMax ?? 100 })),
            },
          },
        });
      }
      return curso.id;
    }

    // CU-13 · el expediente real completo.
    const carreraE = await estudiante("carrera");
    await cargarExpediente(carreraE.perfil.id);

    // CU-04 · seis asignaturas del semestre en curso armadas a mano, con 16 notas.
    const importarE = await estudiante("importar");
    for (const [i, n] of [3, 3, 3, 3, 2, 2].entries()) {
      await cursoConNotas(importarE.perfil.id, libres[i].codigo, [
        { nombre: "Evaluaciones", porcentaje: 100, notas: [...Array(n).fill(90), ...Array(4 - n).fill(null)] },
      ]);
    }

    // CU-11 · el expediente real + una materia completa por cerrar (87.25).
    const cierreE = await estudiante("cierre");
    await cargarExpediente(cierreE.perfil.id);
    const cursoCierreId = await cursoConNotas(cierreE.perfil.id, libres[0].codigo, [
      { nombre: "Parciales", porcentaje: 40, notas: [88, 92] },
      { nombre: "Laboratorios", porcentaje: 35, notas: [43, 47, 45], puntajeMax: 50 },
      { nombre: "Examen final", porcentaje: 25, notas: [79] },
    ]);

    // ── Cookies de sesión firmadas, una por estudiante ────────────────────────
    mkdirSync(CARPETA_AUTH, { recursive: true });
    for (const [rol, { user }] of Object.entries({ importar: importarE, cierre: cierreE, carrera: carreraE })) {
      const valor = await encode({
        token: { sub: user.id, id: user.id, name: user.name, email: user.email },
        secret: SECRETO_E2E,
        salt: COOKIE,
      });
      writeFileSync(
        sesionDe(rol as "importar" | "cierre" | "carrera"),
        JSON.stringify({
          cookies: [
            {
              name: COOKIE,
              value: valor,
              domain: "localhost",
              path: "/",
              expires: Math.floor(Date.now() / 1000) + 3600,
              httpOnly: true,
              secure: false,
              sameSite: "Lax",
            },
          ],
          origins: [],
        }),
      );
    }
    writeFileSync(DATOS_SEMBRADOS, JSON.stringify({ cursoCierreId, puerto: PUERTO_E2E }));
  } finally {
    await prisma.$disconnect();
  }
}

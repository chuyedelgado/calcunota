#!/usr/bin/env node
// Lanzador de la suite del proyecto (D-09 / ADE-01).
//
// POR QUÉ EXISTE. En Windows, si la terminal abre la carpeta con la letra de
// unidad en MINÚSCULA ("c:\Users\...", que es lo que hace VS Code), Vitest
// resuelve su propio módulo por dos rutas distintas, lo carga dos veces y
// ninguna prueba llega a ejecutarse: salen 0 tests y un TypeError sobre
// 'config'. Lanzándolo con la unidad en mayúscula, el problema desaparece.
//
// En macOS y Linux la normalización no hace nada, así que el mismo comando
// sirve para todo el equipo.
//
//   node pruebas/ejecutar.mjs                  → versión corregida, los 18 casos
//   node pruebas/ejecutar.mjs --defectos       → versión defectuosa
//   node pruebas/ejecutar.mjs --defectos cu04  → solo ese caso de uso (cu01, cu04,
//                                                cu07, cu08, cu11 o cu13)
//   node pruebas/ejecutar.mjs --defecto=D-01   → un defecto en TODOS los casos
//   node pruebas/ejecutar.mjs --repo           → la suite completa del repositorio

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aMayuscula = (p) => p.replace(/^[a-z]:/, (u) => u.toUpperCase());
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = aMayuscula(path.resolve(AQUI, ".."));

const args = process.argv.slice(2);
const conDefectos = args.includes("--defectos");
const soloRepo = args.includes("--repo");

// Acepta "--defecto=D-01" y también "--defecto D-01".
let defectoForzado = null;
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith("--defecto=")) defectoForzado = args[i].slice("--defecto=".length);
  else if (args[i] === "--defecto") defectoForzado = args[i + 1] ?? null;
}

const filtros = args.filter((a) => !a.startsWith("--") && a !== defectoForzado);

const config = soloRepo
  ? path.join(RAIZ, "vitest.config.ts")
  : path.join(AQUI, conDefectos || defectoForzado ? "vitest.defectos.config.ts" : "vitest.config.ts");

// El entorno se limpia SIEMPRE: una CALCUNOTA_DEFECTO olvidada en la terminal
// de un ensayo anterior haría que la sustentación diera otro total (ADE-07).
const entorno = { ...process.env };
delete entorno.CALCUNOTA_DEFECTO;
if (defectoForzado) entorno.CALCUNOTA_DEFECTO = defectoForzado;

if (!soloRepo) {
  const version = conDefectos || defectoForzado ? "DEFECTUOSA" : "CORREGIDA";
  const detalle = defectoForzado
    ? `${defectoForzado} encendido en TODOS los casos`
    : conDefectos
      ? "un defecto reinyectado por caso"
      : "código vigente de lib/";
  console.log(`\n  Versión bajo prueba: ${version} (${detalle})`);
  if (!conDefectos && !defectoForzado) console.log("  Resultado esperado: los 18 casos pasan\n");
  else if (!defectoForzado) {
    console.log("    CU-01  CP-01 sin defecto   CP-02 ← D-04   CP-03 ← D-11");
    console.log("    CU-04  CP-04 sin defecto   CP-05 ← D-12   CP-06 ← D-13");
    console.log("    CU-07  CP-07 sin defecto   CP-08 ← D-07   CP-09 ← D-08");
    console.log("    CU-08  CP-10 sin defecto   CP-11 ← D-01   CP-12 ← D-03");
    console.log("    CU-11  CP-13 sin defecto   CP-14 ← D-02   CP-15 ← D-06");
    console.log("    CU-13  CP-16 sin defecto   CP-17 ← D-05   CP-18 ← D-14");
    console.log("  Resultado esperado: 6 casos pasan (exitosos) y 12 fallan (no satisfactorios)\n");
  } else console.log("");
}

const vitest = path.join(RAIZ, "node_modules", "vitest", "vitest.mjs");
const r = spawnSync(process.execPath, [vitest, "run", "--config", config, ...filtros], {
  cwd: RAIZ,
  stdio: "inherit",
  env: entorno,
});
process.exit(r.status ?? 1);

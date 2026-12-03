# Suite del proyecto · Mantenimiento y Pruebas de Software

Seis casos de uso de CalcuNota, **18 casos de prueba** en Vitest y **7 casos de
interfaz** en Playwright.

| Capa | Herramienta | Qué ejercita | Necesita base |
|---|---|---|---|
| Lógica | Vitest 4.1 | Las reglas de cálculo, importación y avance, contra dos versiones del sistema (corregida y con los defectos reinyectados) | No |
| Interfaz | Playwright 1.65 | Las mismas pantallas que usa el estudiante, a 375 px, contra la app levantada y una base local | Sí (local) |

Vitest prueba **lo que el sistema calcula**; Playwright prueba **lo que el
estudiante ve**. Hay defectos que solo atrapa una de las dos (ver al final).

## Los comandos

```bash
npm run test:proyecto:defectos   # 6 pasan · 12 fallan  ← los casos no satisfactorios
npm run test:proyecto            # 18 pasan             ← confirmación y regresión
npm test                         # toda la suite del repositorio (435)
node pruebas/ejecutar.mjs --defecto=D-01   # un defecto en los 18 casos (impacto)
npm run test:e2e                 # 7 casos de interfaz (Playwright)
```

Un solo caso de uso: `node pruebas/ejecutar.mjs --defectos cu04` (o `cu01`,
`cu07`, `cu08`, `cu11`, `cu13`).

**Usa siempre `npm run ...`**, no `npx vitest`. El lanzador normaliza la letra
de unidad en Windows; sin él, con la carpeta abierta como `c:\...` (lo que hace
VS Code) Vitest carga su módulo dos veces y no se ejecuta ninguna prueba (D-09).

## Cómo está armado (Vitest)

| Archivo | Qué hace |
|---|---|
| `casos/*.test.ts` | Los 18 casos, un archivo por caso de uso. Importan siempre de `../sistema` |
| `sistema.ts` | Versión **corregida**: reexporta `lib/`, no reimplementa nada |
| `defectuosa.ts` | Versión **defectuosa**: cada función parte de la vigente y cambia solo lo que el defecto describe |
| `defectos.setup.ts` | Enciende **un solo defecto por caso** |
| `datos.ts` | Fixtures deterministas: sin base de datos, sin red, sin fechas |
| `expedienteReal.ts` | Expediente real (34 materias) contra el plan M-2024 y el catálogo de `planes.json` |
| `importacion.ts` | Simula el guardado de la importación con el `planificarFusion` real |
| `secuenciador.ts` | Ordena los archivos por caso de uso para que la salida sea siempre la misma |
| `vitest.config.ts` | Ejecución corregida |
| `vitest.defectos.config.ts` | Igual, pero redirige `../sistema` → `defectuosa.ts` |
| `ejecutar.mjs` | Lanzador: arregla D-09 y limpia variables de ensayos anteriores |

La suite **no cambia** entre una ejecución y otra. Lo único que cambia es a
dónde apunta el import `../sistema`.

## Qué defecto lleva cada caso

| CU | Caso | Defecto | Con el defecto (obtenido → esperado) |
|---|---|---|---|
| CU-01 | CP-01 | — | pasa |
| CU-01 | CP-02 | D-04 | metas `[57.8, 57.8]` → `[58, 58]` |
| CU-01 | CP-03 | D-11 | 0 notas recuperadas → 3 |
| CU-04 | CP-04 | — | pasa |
| CU-04 | CP-05 | D-12 | 359 puntos → 319 |
| CU-04 | CP-06 | D-13 | borra 40 cursos → 34 |
| CU-07 | CP-07 | — | pasa |
| CU-07 | CP-08 | D-07 | 500 evaluaciones aceptadas (`null`) |
| CU-07 | CP-09 | D-08 | nombre con HTML aceptado (`null`) |
| CU-08 | CP-10 | — | pasa |
| CU-08 | CP-11 | D-01 | 2763.33 → 27.63 |
| CU-08 | CP-12 | D-03 | letra B → A |
| CU-11 | CP-13 | — | pasa |
| CU-11 | CP-14 | D-02 | la D de verano se queda en el índice |
| CU-11 | CP-15 | D-06 | 3 créditos → 4 |
| CU-13 | CP-16 | — | pasa |
| CU-13 | CP-17 | D-05 | avance 129 → 119 |
| CU-13 | CP-18 | D-14 | bloquean `5001, 0680` → solo `0680` |

Evidencias en `entregables/evidencias/`.

## Cómo leer un fallo

```
AssertionError: Créditos asignados al curso: expected 3 to be 4
                └── qué se comprobó ──┘      └ obtenido ┘  └ esperado ┘
```

**Vitest escribe primero el valor obtenido y después el esperado.**

Fórmula para explicar cualquiera: *"Este caso verifica X. Esperaba A y el
sistema devolvió B. Pasa porque el defecto D-NN hace Y. En la versión
corregida, el mismo caso pasa."*

## Si algo sale mal

- **Todas fallan con `Cannot read properties of undefined (reading 'config')`:**
  se ejecutó `npx vitest` directamente. Usa `npm run ...` (D-09).
- **Falta algo:** `npm install`.
- **Un total distinto del esperado:** cierra la terminal y abre otra. El
  lanzador ya ignora una `CALCUNOTA_DEFECTO` olvidada, pero así se descarta.

---

# Pruebas de interfaz (Playwright)

Siete casos, al menos uno por caso de uso, en un navegador real a 375 × 812
(la pantalla del teléfono del primer usuario de prueba).

| CU | Caso | Qué verifica en pantalla |
|---|---|---|
| CU-01 | CP-E01 | `/calcular` sin cuenta: Cálculo II da 27 / 100, «En juego 63» y las metas para la B |
| CU-04 | CP-E02 | Sube el PDF real: «120 créditos calificables · 360 puntos», ✓ Coincide, y **ningún modo preseleccionado**; Guardar no se habilita hasta elegir |
| CU-07 | CP-E03 | Al mover un peso, el asistente reparte y la suma sigue en 100 |
| CU-07 | CP-E04 | Un nombre de sección inválido bloquea el avance con el mensaje de `lib/esquema.ts` |
| CU-08 | CP-E05 | Un 88 en el Parcial #1 actualiza la pantalla de resultados |
| CU-11 | CP-E06 | El cierre propone 87 (B), parte del índice **con el historial importado** (3.00 → 2.97) y `/carrera` muestra 2.97 |
| CU-13 | CP-E07 | `/carrera` muestra índice 3.00 y avance 119/203 cr |

## El login con Google no se automatiza: la sesión se firma

CU-04, CU-11 y CU-13 viven detrás de la sesión. En vez de automatizar Google
(que no se debe hacer), `e2e/preparar.ts` crea tres usuarios de prueba en la
base local y **firma su cookie de sesión** con `encode()` de `@auth/core/jwt` y
un secreto que solo existe para las pruebas (`SECRETO_E2E`). La app que levanta
Playwright usa ese mismo secreto, así que la cookie vale ahí y **no vale** en
desarrollo ni en producción.

## Montaje, una vez por computadora

```bash
brew services start postgresql@16     # o el Postgres que tengas
createdb calcunota_e2e

E2E="postgresql://$(whoami)@localhost:5432/calcunota_e2e"
DATABASE_URL="$E2E" DIRECT_DATABASE_URL="$E2E" npx prisma migrate deploy
DATABASE_URL="$E2E" DIRECT_DATABASE_URL="$E2E" npx prisma db seed

npx playwright install chromium       # ~100 MB, una sola vez
```

`npm run test:e2e` hace el resto: `preparar.ts` siembra el plan de prueba
(`E2E-M2024`, 203 créditos), los usuarios y sus expedientes, y
`playwright.config.ts` levanta `next dev` en el puerto 3100 contra esa base.

- Si tu base local se llama distinto, pásala con `E2E_DATABASE_URL`.
- `preparar.ts` **se niega a correr** si la cadena no nombra una base `e2e`:
  no puede tocar desarrollo ni producción por accidente.
- Con `E2E_WEBKIT=1` se añade un proyecto con iPhone en WebKit
  (`npx playwright install webkit` antes).

## Dos herramientas, porque cada una ve cosas que la otra no

**D-10 solo lo atrapa la interfaz.** El cierre leía el historial con
`notaFinal: { not: null }` y dejaba fuera todo lo importado (que trae letra y
`notaFinal` null). Es una consulta de Prisma: no hay función pura que probar en
Vitest. Reintroducido a mano, CP-E06 falla; restaurado, pasa
(`entregables/evidencias/e2e-deteccion-D-10-D-12.txt`).

**La pantalla muestra 17, no 17.6.** El motor calcula 17.6 y el asistente pinta
`formatearNota()`, que trunca, porque la UTP trunca. Una prueba unitaria sobre
`calcularEstadoMateria` nunca ve esa diferencia; el estudiante solo ve esa.

**Un esquema que no suma 100 no es alcanzable desde la interfaz.** Al cambiar un
peso, el asistente reparte el resto. Por eso CP-E03 comprueba el invariante
("siempre suma 100") en vez de intentar romperlo: esa validación solo se puede
ejercitar en el servidor, que es lo que hacen CP-07 y CP-08 en Vitest.

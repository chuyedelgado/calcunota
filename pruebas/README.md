# Suite del proyecto · Mantenimiento y Pruebas de Software

Nueve casos de prueba sobre tres casos de uso encadenados de CalcuNota, que se
ejecutan contra **dos versiones del mismo sistema**: la corregida (el código
real de `lib/`) y una con los defectos originales reinyectados.

## Los cuatro comandos

```bash
npm run test:proyecto:defectos   # 3 pasan · 6 fallan  ← los casos no satisfactorios
npm run test:proyecto            # 9 pasan             ← confirmación y regresión
npm test                         # toda la suite del repositorio
node pruebas/ejecutar.mjs --defecto=D-01   # un defecto en los 9 casos (impacto)
```

Un solo caso de uso: `node pruebas/ejecutar.mjs --defectos cu08` (o `cu07`, `cu11`).

**Usa siempre `npm run ...`**, no `npx vitest`. El lanzador normaliza la letra
de unidad en Windows; sin él, con la carpeta abierta como `c:\...` (lo que hace
VS Code) Vitest carga su módulo dos veces y no se ejecuta ninguna prueba (D-09).

## Cómo está armado

| Archivo | Qué hace |
|---|---|
| `casos/*.test.ts` | Los 9 casos. Importan siempre de `../sistema` |
| `sistema.ts` | Versión **corregida**: reexporta `lib/`, no reimplementa nada |
| `defectuosa.ts` | Versión **defectuosa**: cada función parte de la vigente y cambia solo lo que el defecto describe |
| `defectos.setup.ts` | Enciende **un solo defecto por caso** |
| `datos.ts` | Fixtures deterministas: sin base de datos, sin red, sin fechas |
| `vitest.config.ts` | Ejecución corregida |
| `vitest.defectos.config.ts` | Igual, pero redirige `../sistema` → `defectuosa.ts` |
| `ejecutar.mjs` | Lanzador: arregla D-09 y limpia variables de ensayos anteriores |

La suite **no cambia** entre una ejecución y otra. Lo único que cambia es a
dónde apunta el import `../sistema`.

## Qué defecto lleva cada caso

| Caso | Defecto | Qué verifica | Con el defecto |
|---|---|---|---|
| CP-07 | — | Un esquema válido se acepta | pasa |
| CP-08 | D-07 | El servidor limita a 20 evaluaciones por sección | se acepta (`null`) |
| CP-09 | D-08 | El servidor valida el nombre de la sección | se acepta (`null`) |
| CP-01 | — | Registrar 88/100 actualiza la nota | pasa |
| CP-02 | D-01 | Un 43/50 se normaliza a 100 | 1020.93 en vez de 27.63 |
| CP-03 | D-03 | El límite A/B resiste la coma flotante | letra B en vez de A |
| CP-04 | — | Cerrar con 87.25 recalcula el índice | pasa |
| CP-05 | D-02 | Una D de verano sale al repetir | la D se queda: 2.68 en vez de 2.77 |
| CP-06 | D-06 | El curso lleva los créditos del plan | 3 créditos en vez de 4 |

## Cómo leer un fallo

```
AssertionError: Créditos asignados al curso: expected 3 to be 4
                └── qué se comprobó ──┘      └ obtenido ┘  └ esperado ┘
```

**Vitest escribe primero el valor obtenido y después el esperado.**

Fórmula para explicar cualquiera: *"Este caso verifica X. Esperaba A y el
sistema devolvió B. Pasa porque el defecto D-0N hace Y. En la versión
corregida, el mismo caso pasa."*

## Si algo sale mal

- **Todas fallan con `Cannot read properties of undefined (reading 'config')`:**
  se ejecutó `npx vitest` directamente. Usa `npm run ...` (D-09).
- **Falta algo:** `npm install`.
- **Un total distinto del esperado:** cierra la terminal y abre otra. El
  lanzador ya ignora una `CALCUNOTA_DEFECTO` olvidada, pero así se descarta.

---

# Pruebas de interfaz (Playwright)

Tres casos sobre el **asistente público** (`/calcular`) en un navegador real, a
375 px. Cubren CU-07 y CU-08 desde la pantalla.

```bash
npm run test:e2e
```

**CU-11 queda fuera**: vive detrás de la sesión y el login es con Google, que no
se automatiza.

## Montaje, una vez por computadora

A diferencia de los 9 casos de Vitest, estos **sí necesitan base de datos**:
`/calcular` es un Server Component que consulta las universidades antes de
pintar nada. Se usa una base LOCAL, nunca la de desarrollo ni la de producción.

```bash
brew services start postgresql@16     # o el Postgres que tengas
createdb calcunota_e2e

E2E="postgresql://$(whoami)@localhost:5432/calcunota_e2e"
DATABASE_URL="$E2E" DIRECT_DATABASE_URL="$E2E" npx prisma migrate deploy
DATABASE_URL="$E2E" DIRECT_DATABASE_URL="$E2E" npx prisma db seed

npx playwright install chromium       # ~100 MB, una sola vez
```

`playwright.config.ts` levanta `npm run dev` solo, apuntando a esa base. Si tu
base local se llama distinto, pásala con `E2E_DATABASE_URL`.

## Qué comprueba cada caso

| Caso | Qué verifica |
|---|---|
| CP-E01 | Al mover un peso, el asistente reparte y la suma sigue en 100; se puede avanzar |
| CP-E02 | Un nombre de sección vacío bloquea el avance **con el mensaje literal de `lib/esquema.ts`** |
| CP-E03 | Un 88 en el Parcial #1 pinta 17 / 100, "En juego 80", máxima 97 y promedio 88 |

## Dos cosas que estos casos enseñaron

**La pantalla muestra 17, no 17.6.** El motor calcula 17.6 y el asistente pinta
`formatearNota()`, que trunca, porque la UTP trunca. Una prueba unitaria sobre
`calcularEstadoMateria` nunca ve esa diferencia; el estudiante solo ve esa.

**Un esquema que no suma 100 no es alcanzable desde la interfaz.** Al cambiar un
peso, el asistente reparte el resto automáticamente. Por eso CP-E01 comprueba el
invariante ("siempre suma 100") en vez de intentar romperlo: esa validación solo
se puede ejercitar en el servidor, que es lo que hacen CP-07 y CP-08 en Vitest.

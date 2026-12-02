# Correcciones al documento del proyecto

Qué cambió entre la redacción del informe y el estado real del repositorio, con
el texto de reemplazo listo para pegar. Verificado con ejecuciones reales el
2 de diciembre de 2026 (commit `629f256`, rama `proyecto-pruebas`).

Tres motivos de cambio:

1. **La suite del repositorio creció.** El informe se escribió cuando había 111
   pruebas en 9 archivos. Hoy hay 415 en 24, más los 9 del proyecto: **424 en 27**.
2. **D-10 se corrigió.** Lo arregló el commit `1f65554`. Deja de ser el único
   umbral incumplido.
3. **La fecha de ejecución.** Las evidencias se regeneraron el 2 de diciembre.

---

## 1 · Introducción (p. 1, último párrafo)

> Todo lo que aquí se reporta como resultado obtenido proviene de ejecuciones
> reales de la suite sobre el repositorio de CalcuNota el **2 de diciembre de
> 2026**, y la procedencia de cada defecto se declara tal como la respalda el
> historial de Git (sección 26).

## 2 · §3 Resumen ejecutivo

**Primer párrafo**, última frase:

> […] y la suite completa del repositorio (**424 pruebas**) pasa sin fallos
> inesperados.

**Último párrafo**, reemplazar entero:

> El ciclo dejó tres hallazgos que no estaban en la Práctica 1. El primero es un
> defecto que el propio ciclo encontró y que ya está corregido (D-10): el diálogo
> de cierre de una asignatura y el resumen de cierre del semestre calculaban el
> índice sin el historial importado por letra, así que en ese momento el
> estudiante veía un índice que no era el suyo; el commit `1f65554` incluyó esos
> cursos en ambas consultas. Además, D-01 no solo afecta al registro de
> calificaciones: también corrompe el cierre de la asignatura (87.25 pasa a
> 3205.75). Y la suite del repositorio no arrancaba en Windows cuando la terminal
> abre la carpeta con la letra de unidad en minúscula, el caso habitual en VS
> Code; se corrigió con un lanzador propio (D-09).

## 3 · §6 Alcance

> - La regresión de la suite completa del repositorio (**424 pruebas**).

## 4 · §20, párrafo de apertura

Completar con los datos de **la máquina donde se ejecute en la sustentación**.
Los totales y los mensajes no dependen del entorno; la duración sí.

> La suite se ejecutó el **2 de diciembre de 2026** con Vitest 4.1.10 sobre
> Node.js \_\_\_\_ en \_\_\_\_. Las cuatro ejecuciones dieron exactamente el
> resultado esperado y tardaron menos de medio segundo cada una.

## 5 · §20.2 y §20.3 · duraciones

Tabla 29 y sus totales **no cambian**: 3 pasan, 6 fallan, y cada mensaje de
Vitest es idéntico al reportado. Solo se actualiza la duración de cada corrida
con la de la máquina que se use.

## 6 · §20.4 Tabla 30 · análisis de impacto

**No cambia.** Se verificó de nuevo: con D-01 encendido en los nueve casos
fallan CP-02 y CP-04, y la calificación propuesta de CP-04 pasa de 87.25 a
**3205.75**, el valor que el informe ya anticipaba.

## 7 · §20.5 Regresión completa

Reemplazar el párrafo entero:

> `npm test`: **424 pruebas en 27 archivos**. Pasan 421 y 3 son pruebas marcadas
> como fallo esperado (`it.fails`), que documentan defectos conocidos del
> producto todavía sin corregir; ninguna prueba falla de forma inesperada
> (519 ms). Son las 415 pruebas que ya tenía CalcuNota más los 9 casos del
> proyecto, que quedan incorporados de forma permanente. La verificación de
> tipos (`tsc --noEmit`) y el linter no reportan errores.

## 8 · §26 Tabla 36 · fila de D-10

| Campo | Nuevo valor |
|---|---|
| Severidad | Alta |
| **Estado** | **Cerrado** |
| Procedencia | Detectado el 30 de noviembre de 2026 en la revisión independiente; `prepararCierre` y `cerrarSemestre` filtraban `notaFinal: { not: null }` |
| **Verificación** | **Commit `1f65554`: ambas consultas usan ahora `OR: [{ notaFinal: { not: null } }, { letraFinal: { not: null } }]`. Pendiente su caso de prueba de regresión** |

**Detalle de D-10**, reemplazar el párrafo:

> Las pantallas *Mi semestre* y *Carrera* siempre calcularon el índice con el
> historial importado. En el momento de cerrar, en cambio, la vista
> "índice antes → después" y el "índice acumulado" del resumen del semestre lo
> dejaban fuera: para un estudiante que importó su historial y cerraba su primera
> materia, la vista previa mostraba algo como "0.00 → 2.00" en lugar de su índice
> real. El commit `1f65554` incluyó los cursos con `letraFinal` en ambas consultas
> (`semestre/[cursoId]/actions.ts` y `semestre/actions.ts`) y pasa la letra al
> cálculo, como ya hacían *Mi semestre* y *Carrera*. El índice no se guarda, así
> que no hubo datos que reparar. Queda pendiente su caso de prueba, que se propone
> como primer trabajo de la siguiente iteración (sección 31).

## 9 · §27 · apertura y Tabla 37

**Apertura:**

> Se cumplen **los ocho umbrales**. El de defectos críticos o altos abiertos, que
> estaba incumplido por D-10, se cerró al corregirse ese defecto durante el ciclo.

**Tabla 37**, dos filas:

| Métrica | Umbral | Obtenido | Cumple |
|---|---|---|---|
| Defectos críticos o altos abiertos | 0 | **0 (D-10 cerrado)** | **Sí** |
| Regresión del repositorio | 0 fallos | **424 de 424, sin fallos inesperados** | Sí |

## 10 · §27.1 Tabla 38

| Indicador | Nuevo valor |
|---|---|
| Defectos nuevos encontrados en el ciclo | 2 (**D-09 y D-10, ambos cerrados**) |
| Pruebas en la regresión completa | **424 (415 previas + 9 del proyecto)** |

## 11 · §28 Criterios de recomendación final

Reemplazar el segundo párrafo:

> **Sobre CalcuNota: se recomienda aceptarlo con una reserva.** D-10, el defecto
> que este ciclo encontró, ya está corregido en el commit `1f65554` y verificado
> en el código: el índice previo al cierre incluye ahora el historial importado
> por letra. La reserva es que esa corrección **todavía no tiene prueba de
> regresión**, así que nada impide que vuelva a romperse sin que nadie se entere.
> Escribir ese caso es la primera recomendación de la sección 31.

## 12 · §31 Recomendaciones, primer punto

> - **Incorporar el caso de prueba de D-10**: el defecto ya está corregido, pero
>   la corrección no está protegida. El caso debe verificar que el índice previo
>   al cierre incluye los cursos cargados por letra.

## 13 · Anexo B.3

> ```
>  Test Files  27 passed (27)
>       Tests  421 passed | 3 expected fail (424)
>    Duration  519ms
> ```

---

## Dos cosas que conviene revisar antes de entregar

**D-10 tiene dos mitades y solo verifiqué una.** Comprobé que las dos consultas
traen ya el historial por letra. La otra mitad que el informe describe —que el
aviso de "una D anterior se eliminará" no aparece si esa D vino del historial—
**no la verifiqué**. Si no la comprueban, conviene no afirmarla como cerrada:
dejen esa frase fuera del detalle de D-10.

**El Anexo B.4 presenta la salida de D-09 como evidencia capturada.** Ese fallo
solo se reproduce en Windows con la carpeta abierta como `c:\...`. El lanzador
que lo evita está escrito y funciona, pero la salida del fallo solo debe figurar
como evidencia si alguien del equipo la observó de verdad en su máquina. Si no,
descríbanlo como el problema que motivó ADE-01, sin el bloque de consola.

---
---

# Parte 2 · Integrar Playwright al documento

Se añadieron **tres casos de interfaz de punta a punta** sobre el asistente
público, en un navegador real a 375 px. Eso mueve Playwright de la sección 31
(recomendación futura) al alcance del proyecto. Verificado el 2 de diciembre:
`npm run test:e2e` → **3 passed (5.8 s)**, idéntico en tres corridas.

El total del proyecto pasa de **9 casos a 12**: 9 unitarios/integración con
Vitest y 3 de interfaz con Playwright.

## A · §5 Sistema bajo prueba · añadir al final

> **Qué se prueba en la interfaz.** Los tres casos de Playwright no ejercitan
> `lib/` directamente, sino la pantalla que lo consume: el asistente público
> `/calcular`, un componente de cliente de cuatro pasos. Comprueban que lo que
> el estudiante teclea llega al motor y que lo que el motor devuelve se pinta
> donde debe.

## B · §6 Alcance · dos cambios

**Añadir a "Dentro del alcance":**

> - **Interfaz de punta a punta del asistente público** (`/calcular`) en un
>   navegador real a 375 px: definición del esquema (CU-07) y registro de
>   calificaciones (CU-08), con Playwright.

**Reemplazar el punto de "Fuera del alcance"** que decía que las pruebas de
interfaz eran una mejora futura:

> - **Interfaz de los flujos con sesión**, CU-11 incluido. El inicio de sesión
>   es con Google y no se automatiza, así que cerrar una asignatura desde la
>   pantalla queda fuera. Su lógica sí está cubierta por CP-04, CP-05 y CP-06.

## C · §7.1 Tabla 5 · añadir fila

| Elemento | Uso en el proyecto |
|---|---|
| **Playwright 1.65** | Pruebas de interfaz de punta a punta en Chromium, a 375 px, contra la aplicación en ejecución |

## D · §9 y §27 · métricas

**Tabla 8 y Tabla 37**, añadir una métrica y corregir el total de casos:

| Métrica | Umbral | Obtenido | Cumple |
|---|---|---|---|
| Casos de prueba automatizados | 12 de 12 | **12 de 12 (9 Vitest + 3 Playwright)** | Sí |
| Cobertura de interfaz de los casos de uso sin sesión | CU-07 y CU-08 | **CU-07 y CU-08** | Sí |

**Tabla 38**, dos filas:

| Indicador | Nuevo valor |
|---|---|
| Casos de prueba diseñados y automatizados | **12 (100 % automatizados): 9 de lógica + 3 de interfaz** |
| Casos satisfactorios / no satisfactorios | **6 / 6** (3 exitosos y 6 no satisfactorios en Vitest, 3 exitosos en Playwright) |

## E · §11 Tabla 9 · añadir entregables

| Entregable | Ubicación |
|---|---|
| Casos de interfaz (3) | `pruebas/e2e/` |
| Configuración de Playwright | `playwright.config.ts` |
| Evidencia de la ejecución de interfaz | `entregables/evidencias/ejecucion-e2e.txt` |

## F · §13 Precondiciones · CORRECCIÓN IMPORTANTE

Hoy el documento afirma que no hay **ninguna** dependencia en tiempo de
ejecución. Con Playwright eso deja de ser cierto y hay que decirlo:

> **Dependencias (externas):**
>
> - **Los 9 casos de Vitest** no necesitan nada: ni base de datos, ni `.env`, ni
>   red, ni cuenta de Google.
> - **Los 3 casos de Playwright sí necesitan una base de datos local**, porque
>   `/calcular` consulta las universidades en el servidor antes de pintar la
>   pantalla. Se monta una vez por computadora con `createdb calcunota_e2e`,
>   `prisma migrate deploy` y `prisma db seed`; el procedimiento está en
>   `pruebas/README.md`. Nunca se usa la base de desarrollo ni la de producción.
> - Chromium de Playwright, que se descarga una vez con `npx playwright install chromium`.

## G · §18 Tabla 15 · añadir escenarios

| ID | Caso de uso | Escenario | Caso de prueba | Prioridad |
|---|---|---|---|---|
| E-10 | CU-07 | La interfaz mantiene la suma de pesos en 100 | CP-E01 | P2 |
| E-11 | CU-07 | La interfaz muestra el motivo del rechazo y bloquea el avance | CP-E02 | P2 |
| E-12 | CU-08 | La pantalla refleja la nota calculada, ya truncada | CP-E03 | P1 |

## H · §19 · los tres casos nuevos

**CP-E01 · La suma de pesos se mantiene en 100**
Objeto: `/calcular`, paso 2. Entrada: esquema por defecto (Parciales 40 %,
Talleres 30 %, Examen final 30 %); se cambia el primer peso a 50.
Esperado: la suma sigue siendo 100, se ve el texto "siempre suma 100 %" y el
botón de avanzar queda habilitado. **Obtenido: igual al esperado.**

**CP-E02 · Un nombre inválido bloquea el avance con el motivo**
Objeto: `/calcular`, paso 2, y `validarNombreSeccion` de `lib/esquema.ts`.
Entrada: se borra el nombre de la sección 2.
Esperado: la pantalla muestra *"El nombre de la sección 2 es muy corto: mínimo
2 caracteres."* —palabra por palabra el mensaje del validador— y el botón de
avanzar queda deshabilitado. **Obtenido: igual al esperado.**

**CP-E03 · La pantalla refleja la nota calculada**
Objeto: `/calcular`, pasos 3 y 4, y `calcularEstadoMateria` + `formatearNota`.
Entrada: 88 en el Parcial #1 (40 % entre 2 notas ⇒ cada parcial vale 20 %).
Esperado: "17 / 100", "Asegurado 17", "En juego 80", máxima 97 y promedio 88.
**Obtenido: igual al esperado.**

> Nota sobre CP-E03: el motor calcula **17.6** y la pantalla muestra **17**. No
> es una discrepancia: la UTP trunca, y el asistente pinta `formatearNota()`. Es
> justo lo que una prueba unitaria no puede ver y el estudiante sí.

## I · §20 · añadir una ejecución

**Tabla 28**, nueva fila:

| Comando | Versión bajo prueba | Para qué sirve |
|---|---|---|
| `npm run test:e2e` | Corregida, en el navegador | Comprobar que la interfaz está conectada al motor |

**Nuevo apartado 20.6:**

> **20.6. Ejecución de las pruebas de interfaz.** `npm run test:e2e`: **3 casos,
> 3 pasan** (5.8 s) en Chromium a 375 px, con la aplicación levantada contra una
> base local. Tres corridas consecutivas dieron el mismo resultado.

## J · §23 Tabla 33 · añadir verificación

| ID | Añadir a "Verificado por" |
|---|---|
| ESQ-RF-01 | **, CP-E02** |
| ESQ-RF-04 | **, CP-E01** |
| CAL-RF-01 | **, CP-E03** |
| CAL-RF-02 | **, CP-E03** |
| CAL-RF-03 | **, CP-E03** |

## K · §24 Tabla 34 · añadir RNF

| ID | Requisito | Verificado por | Resultado |
|---|---|---|---|
| RNF-09 | La interfaz funciona en la anchura real de uso (375 px) | CP-E01 a CP-E03, proyecto `movil-375` | Cumple |

## L · §31 · quitar el punto de Playwright

Ese punto ya está hecho. Reemplazarlo por lo que **queda**:

> - **Extender las pruebas de interfaz a los flujos con sesión** (CU-11),
>   entrando con una cookie de sesión firmada en vez del login con Google, y con
>   un perfil y un curso sembrados para la prueba.

## M · Un hallazgo nuevo para §21 o §29

> Un esquema cuyos pesos no sumen 100 **no es alcanzable desde la interfaz**: al
> cambiar un peso, el asistente reparte el resto automáticamente. Por eso CP-E01
> comprueba el invariante en vez de intentar romperlo. La validación del
> servidor sigue siendo necesaria —un cliente manipulado no pasa por esa
> pantalla— y es lo que ejercitan CP-07 y CP-08, pero conviene no afirmar que un
> usuario normal pueda provocarla.

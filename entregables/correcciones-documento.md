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

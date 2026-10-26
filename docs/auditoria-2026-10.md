# Auditoría de CalcuNota, octubre de 2026

**Fecha:** 26-oct-2026. **Rama:** `mejoras-nocturnas-2026-10`.

**Para qué es este informe:** dejar claro en qué estado está la app después de unos dos meses parada desde la beta del 24-ago, y decidir por dónde empezar.

**De dónde salen los datos:**
- Siete auditorías de solo lectura: arquitectura, UX, seguridad, errores, calidad, estética e investigación de funcionalidades.
- Las afirmaciones que se contradecían o parecían dudosas las comprobé en el código.
- Pruebas: `tsc --noEmit` limpio, `vitest run` con 111/111, `next lint` limpio pero deprecado.
- `npm audit`: 32 vulnerabilidades (3 críticas, 19 altas, 8 moderadas, 2 bajas).

El plan de acción ordenado está en [`pipeline-mejoras.md`](pipeline-mejoras.md). El contexto para agentes está en `.claude/skills/calcunota-contexto/`.

---

## Resumen ejecutivo

1. **El producto está completo en lo esencial y funciona.** Tiene:
   - onboarding;
   - importador de PDF con revisión;
   - carga manual del historial;
   - semestre con secciones anidadas y metas por evaluación;
   - cierre de semestre;
   - `/carrera` con índice, avance y trayectoria;
   - simulador de repeticiones;
   - recomendaciones;
   - calculadora pública que pasa la materia a la cuenta;
   - eliminación de cuenta y red de errores.
2. **Hay un fallo de cálculo en una pantalla visible.** Hay que arreglarlo primero (COR-1).
   - El índice "antes → después" al cerrar una materia y el "índice acumulado" del cierre de semestre **ignoran todo el historial importado o cargado por letra**.
   - Quien importó su PDF, que es el camino principal, puede ver "Tu índice: 0.00 → 3.00".
   - Causa: `prepararCierre` (`app/(root)/semestre/[cursoId]/actions.ts:465-466`) y `cerrarSemestre` (`app/(root)/semestre/actions.ts:396-398`) filtran con `notaFinal: { not: null }`. El historial por letra se guarda con `notaFinal: null`.
   - Las demás pantallas (`/semestre`, `/carrera`, `/perfil`) sí pasan la letra y salen bien.
3. **Hay un riesgo de seguridad crítico y fácil de cerrar (SEG-1 y SEG-2).**
   - `next@15.5.21` tiene avisos de RCE sin autenticación en el optimizador de imágenes (AVIF y SVG) y un DoS con Server Actions.
   - El optimizador está expuesto: `remotePatterns` usa el comodín `*.googleusercontent.com` (`next.config.ts:81`) y no pide sesión.
   - Se corrige con `next@15.5.28`, un parche de la misma rama que no toca auth, más acotar el dominio permitido.
   - Next 15 está sin soporte desde el **21-oct-2026**, así que la migración a Next 16 ya va atrasada.
4. **El motor de cálculo, el corazón del producto, se ejecuta en cero pruebas.**
   - Las 111 pruebas cubren el parser, el emparejamiento, el avance, el esquema, etc.
   - `lib/calculos.ts` solo aparece en `import type`, que desaparece al compilar.
   - Al ejecutarlo se encontraron dos bugs:
     - `habilitaGraduacion` no trunca: con 70.99999999999999 la letra es C, pero "no habilita".
     - El plural falla: "Exposiciones" sale como "Exposicione #1".
   - El archivo es de solo lectura, así que esos dos bugs se reportan.
5. **Hay pérdidas de datos silenciosas en el día a día:**
   - Si el estudiante sale de la ficha en menos de 600 ms después de anotar una nota, esa nota se pierde (COR-3).
   - "Recuperar" la materia de la calculadora pública descarta las notas (COR-4).
   - "Reemplazar" historial borra y reescribe sin transacción (COR-2).
6. **El estilo tiene un defecto estructural de cascada (EST-1).**
   - Las clases patrón (`.section_container`, `.tarjeta`, `text-16-medium`, …) viven en `@layer utilities` (`app/globals.css:64`) y ganan a lo que se escribe en el JSX.
   - Por eso hay unos 600 `!` en el código.
   - Donde falta el `!`, el estilo no se aplica: pantallas al doble del ancho previsto, subtítulos grises que salen negros y fondos tintados que salen blancos.
7. **CLAUDE.md está desactualizado.**
   - Dice que no hay tests (hay 111), que el stack es Next 15.1.6 (es 15.5.21) y lista rutas `calculadora/` que no existen.
   - La deuda #6 es más amplia de lo que cuenta: el importador **nunca** relee créditos del plan.
   - Hay que actualizarlo (CAL-12).

---

## Calificación por dimensión

| Dimensión | Nota (1-10) | En una línea |
|---|---|---|
| Funcionalidad | **8** | Cubre el ciclo completo del estudiante UTP; faltan electivas fuera del plan y los umbrales oficiales (honores, condicional) |
| Calidad de código y pruebas | **6** | TypeScript limpio y sin `any`, pero el motor no tiene pruebas, hay mucha duplicación y componentes de más de 600 líneas |
| Seguridad | **5** | Sin IDOR y con buenas cabeceras, pero con una Next vulnerable a RCE, acciones sin tope ni límite y la deuda #6 abierta |
| Manejo de errores y resiliencia | **5** | PDF y validaciones bien resueltos; botones que se cuelgan, pérdidas silenciosas, sin transacción en "reemplazar", pool sin timeout |
| UX y número de clics | **6** | Flujos completos y buen lenguaje, pero sin `loading.tsx`, la nota se registra al fondo, el periodo cambia con el calendario y el onboarding es largo |
| Estética y sistema visual | **5** | Paleta ciruela bien pensada, ejecución rota por la cascada; tres criterios de color por letra, botón shadcn con tokens inexistentes y sin componentes compartidos |

---

## 1. Calidad de código y pruebas (6/10)

**Bien:**
- `tsc` limpio, 0 `any`, 0 `@ts-ignore`, `next lint` limpio.
- Módulos de dominio separados en `lib/`.
- `recomendaciones.ts` está bien organizado: un generador por función.

**Hallazgos principales:**

- **`lib/calculos.ts` (956 líneas) tiene 0% de ejecución en las pruebas.**
  - Crear `lib/calculos.test.ts` está permitido: es un archivo nuevo y el módulo sigue intacto.
  - La auditoría de calidad dejó unos 68 casos listos, muchos ya sondeados con el módulo real (CAL-1).
- **Otros módulos puros sin pruebas:** `indice.ts`, `proyeccionCarrera.ts`, `recomendaciones.ts`, `planes.ts`, `limite.ts`, `reporte.ts`, `semestre/periodo.ts` (fuera del `include` de vitest) y `components/calculadora/tipos.ts`.
- **Bugs en archivos de solo lectura** (se reportan, no se editan):
  - `habilitaGraduacion` sin truncar (`lib/calculos.ts:132-134`). Se nota en `AlertaGraduacion.tsx`.
  - Plural de secciones: la regla `/[aeiouáéíóú]s$/` va antes que `/es$/` (`lib/calculos.ts:619-620`).
  - En `recomendaciones.ts:754-766` el cupo por categoría se gasta antes de comprobar el cupo por curso.
- **Bug en código editable:** `AsistenteCalculadora.tsx:478` genera ids repetidos al subir la cantidad de notas de una subsección. Editar una nota cambia también la otra.
- **Duplicación:**
  - La conversión de Curso a `CursoParaIndice` (con la regla de la letra) se repite en unos 8 sitios.
  - Hay 3 copias de esquema a evaluación, 3 de `perfilDeSesion`, 3 de `TIPOS_VALIDOS`, 7 de la clase `campo` y 4 del "último intento por materia".
- **Tipos:** hay 41 `as TipoPeriodo` y 17 `as Letra`. Muchos vienen de que `notaALetra()` devuelve `string`, y ese archivo es de solo lectura.
- **Componentes gigantes:**
  - `AsistenteCalculadora.tsx` (1048 líneas)
  - `ImportarHistorial.tsx` (845)
  - `Calculadora.tsx` (666)
  - `CargaHistorial.tsx` (601)
  - `carrera/page.tsx` (507, con cálculo y JSX mezclados)
- **Código y archivos muertos:**
  - `logica-en-python.py` y `tailwindversion.js`.
  - Unos 1.4 MB de imágenes sin uso en `public/`: `exam100.png`, `graduating.jpg`, `calcunota-logo1*.png`.
  - Dependencias sin uso probable: `@tailwindcss/typography` y `tailwindcss-animate`.
  - Exportaciones sin uso: `aplicarEsquema`, `materiasDeUniversidadPorNombre`, `importarHistorialDesdePdf`, `agruparPorCategoria`.
- **Versiones desalineadas:** `eslint-config-next@15.1.6` con `next@15.5.21`.

## 2. Funcionalidad (8/10)

**Completo:**
- onboarding;
- importador de PDF con revisión y reemparejado contra otro plan;
- carga manual;
- agregar y armar semestre (con prerequisitos y rezagadas);
- calculadora con secciones anidadas, metas por evaluación (`distribuirObjetivo`) y escala;
- cierre de curso y de semestre;
- `/carrera` (índice, avance, trayectoria, proyección, fundamentales con D, bloqueos);
- repeticiones;
- recomendaciones;
- calculadora pública con traspaso a la cuenta;
- perfil y eliminación de cuenta;
- páginas legales, de errores y de reporte;
- catálogo verificado de profesores (FISC con 87 docentes y FIC);
- cabeceras de seguridad.

**A medias o con huecos:**
- La deuda #6: el importador guarda siempre los créditos y el carácter fundamental que manda el cliente.
- Un estado propio para W, P e I (hoy usan APROBADO o RETIRADO prestados). Requiere esquema.
- Las electivas fuera del plan: no existe ninguna vía para agregarlas.
- Las 7 electivas que el portal da con 0 créditos.
- Elegir otro plan en el importador **no** actualiza `perfil.planId`.
- `EscalaNotas` y `RangoNota` existen en la base pero no se usan.
- `Nota.fecha` existe y no se usa.
- Multi-universidad: solo en `/calcular`.

**Errores de cálculo en pantalla:**
- **COR-1:** el índice del cierre ignora el historial por letra.
- **COR-5:** `fundamentalesConD` en `/carrera` (`carrera/page.tsx:235`) no toma el último intento. Una fundamental con D que luego se aprobó con C sigue saliendo como bloqueo.
- **COR-6:** la proyección al objetivo (`carrera/page.tsx:230`) resta créditos **del índice**, que incluyen F y materias fuera del plan, a créditos **del plan**. Mezcla las dos cuentas que CLAUDE.md pide mantener separadas.

**Duda de regla de negocio (COR-15, la decide el dueño):**
- El Art. 213 del Estatuto UTP (modificado el 8-may-2025) dice que al repetir vale "la última calificación" para D **y** F.
- `cursosQueCuentan` conserva siempre la F, que es la regla 3 de CLAUDE.md.
- Hay que confirmarlo con un historial real o con Registro antes de construir metas de honores o Sigma Lambda.

## 3. Seguridad (5/10)

**Bien:**
- No hay IDOR: todas las acciones comprueban la pertenencia por `perfilId`, y `guardarEsquema` solo resuelve ids dentro del curso propio.
- Profesores solo por id verificado.
- Cadena plan → UTP validada en el servidor.
- `X-Frame-Options: DENY`, HSTS y `nosniff`.
- Sin `dangerouslySetInnerHTML`.
- Logs sin datos personales.
- Secretos fuera del historial de git.

| # | Sev. | Hallazgo | Ítem |
|---|---|---|---|
| 1 | Crítica | `next@15.5.21`: RCE en la Image Optimization API (AVIF `<15.5.24`, SVG `≤15.5.27`) y DoS con Server Actions. El comodín `*.googleusercontent.com` abre el camino. `sharp 0.34.5` tiene CVEs de libvips, libheif y librsvg | SEG-1, SEG-2 |
| 2 | Alta | Next 15 sin soporte desde el 21-oct. `next-auth` v5 estable no existe (beta.32). Los avisos de beta.25 no son explotables aquí (se comprueba `session?.user?.id`, solo Google, sin `getToken`) | SEG-11, SEG-12 |
| 3 | Media | PDF: el tope de 10 s no corta pdf.js (síncrono). El `bodySizeLimit` real es 1 MB aunque la UI y el servidor dicen 5 MB | SEG-5, SEG-8 |
| 4 | Media | Deuda #6: el cliente decide `creditos` y `fundamental`. En el importador vale para **todas** las materias, y `fundamental` ni se valida | SEG-7 |
| 5 | Media | Arreglos sin tope (`crearSemestre`, `guardarHistorial`, `cerrarSemestre` con ids repetidos) y escrituras sin límite. `escrituraAutenticada` solo se usa en "fusionar" | SEG-3, SEG-4 |
| 6 | Baja-media | El limitador falla abierto, la IP sale de la primera entrada de XFF (falsificable) y las búsquedas públicas escriben en la base | SEG-9, SEG-15 |
| 7 | Baja | Validación incompleta: `tipo` sin validar, `puntajeMax = Infinity`, `descripcion` sin tope, `parseTipoPeriodo` con `in` | SEG-6 |
| 8 | Baja | JWT de 30 días que no se renueva ni se puede revocar | SEG-13 |
| 9 | Baja | CSP en Report-Only con `'unsafe-inline'` | SEG-14 |
| 10 | Info | Rotación de secretos sin confirmar; `.env.local` con permisos 666; `.env.example` sin `DIRECT_DATABASE_URL` | SEG-10, SEG-15 |

**Prohibido:** `npm audit fix --force`, porque baja dependencias mayores y rompe Prisma.

## 4. Manejo de errores y resiliencia (5/10)

**Bien:**
- Errores de PDF clasificados (cifrado, corrupto, tiempo) con mensajes que dicen qué hacer.
- `null` = pendiente respetado en todo el flujo de notas.
- Transacciones en `crearCurso`, `guardarEsquema` y `cerrarSemestre`.
- `redirect` siempre fuera de `try`.
- Doble envío inocuo gracias a los `@@unique`.

**Hallazgos:**
- **P0:**
  - COR-1: índice del cierre.
  - COR-2: "reemplazar" sin transacción (`historial/importar/actions.ts:342-399`).
- **P1:**
  - Botones colgados: el patrón `setEnviando(true); await accion()` no tiene `try/finally`. Pasa en `CierreCurso`, `ArmarSemestre`, `CerrarSemestreForm`, `CargaHistorial`, el guardado del esquema y el autoguardado (CAL-5).
  - Excepciones dentro de `startTransition` en el importador, que tiran la pantalla a `error.tsx` y pierden la revisión. Además la búsqueda se dispara **en cada tecla**, sin debounce (CAL-6).
  - El autoguardado cancela lo pendiente al desmontar (COR-3).
  - El pool de pg no tiene `connectionTimeoutMillis` (CAL-7).
  - El "Reintentar" de `error.tsx` no vuelve a pedir datos al servidor (CAL-8).
  - La sesión JWT vence de golpe a los 30 días porque `auth()` no reemite la cookie (SEG-13, es un cambio de auth).
- **P2:**
  - `catch { continue }` que se tragan cualquier error en `crearSemestre` (`semestre/actions.ts:325`) y `guardarHistorial` (`historial/actions.ts:253`).
  - `crearPerfil` convierte cualquier error en "Ya tienes un perfil" (COR-13).
  - Importar en modo "fusionar" pisa la nota numérica de cursos con secciones (COR-10).
  - "Reabrir" destruye la letra de los cursos importados (COR-11).
  - No hay `loading.tsx` (UX-1).
  - Casi no hay `revalidatePath` (CAL-13).

## 5. UX y número de clics (6/10)

| Tarea | Toques hoy | Con el pipeline |
|---|---|---|
| Registrarse y ver su índice | ≈14 + teclear | ≈7 (UX-6, UX-7, UX-8) |
| Registrar una nota | 3 + desplazarse | 2 sin desplazarse (UX-4, UX-5) |
| Ver cuánto falta en el final | 1-2 | 0 (FUN-5) |
| Calculadora pública → cuenta | ≈19 + volver a escribir las notas | ≈12 (COR-4, UX-14) |
| Volver al periodo en que se trabajaba | +2 cada vez | 0 (UX-2, UX-3) |

**Hallazgos principales:**
- No hay ningún `loading.tsx`: al tocar, no pasa nada visible hasta que responde el servidor.
- `/semestre` cambia de periodo con el calendario (`periodoDeFecha`). Al pasar de periodo parece que los cursos EN_CURSO desaparecieron.
- Las redirecciones y el "volver" llevan a `/semestre` sin `?anio&tipo`.
- En la ficha, registrar la nota queda al fondo (`Calculadora.tsx:195-234`). La hoja de nota no se envía con Enter y no es un diálogo accesible.
- El onboarding pone el año actual por defecto y pide el plan antes que el año. Al terminar lleva a un `/semestre` vacío, no al importador.
- En el importador hay que tocar "Procesar", y el plan elegido no queda en el perfil.
- Otros:
  - El enum `estado` sale en crudo (`semestre/page.tsx:313`).
  - "Cargar historial" aparece duplicado.
  - La pestaña "Inicio" no sirve (redirige a `/semestre`).
  - Retirar una materia es de un toque y no pide confirmación.
- Accesibilidad:
  - El foco del selector de periodo no se ve (`peer` en el orden equivocado).
  - Hay áreas táctiles de menos de 44 px y campos sin etiqueta.
  - Falta la zona segura del iPhone en la barra inferior.
  - No hay `aria-live`.
- La memoria "agregar materia obliga a elegir" **ya no se reproduce** en el código actual: esos flujos exigen elegir y está bien que lo hagan. Hay que actualizar la memoria.

## 6. Estética (5/10)

**Bien:**
- Paleta ciruela con reglas claras.
- `.badge-letra`.
- Animaciones que respetan `prefers-reduced-motion`.
- Bottom sheets con transición.

**Hallazgos:**
- **Cascada rota** (`app/globals.css:64-130`). Afecta a 14 pantallas con `max-w-2xl` que el CSS ignora, a unos 13 subtítulos y unos 17 textos con el color equivocado, y a 7 tarjetas tintadas que salen blancas. En `PanelObjetivo.tsx:274-276` el contraste baja a **2.9:1**.
- **`components/ui/button.tsx`:**
  - Usa tokens de shadcn que no existen (`primary-foreground`, `ring-ring`, `destructive`, `accent`, `background`, `input`), así que el anillo de foco no se dibuja.
  - `hover:bg-primary/90` sobrevive a `twMerge`. Al pasar el cursor, el CTA de la landing queda a **1.51:1** y los botones secundarios de `/semestre` a 2.91:1.
- **Tres criterios de color por letra:** en `/semestre` una D sale **verde** (`semestre/page.tsx:296-305`), y "Reprobadas" sale en ámbar en `/carrera`.
- **Ciruela usada como decoración:** puntos de la trayectoria, franja de recomendaciones, barra de progreso.
- **`#000` y neutros fríos** (`black-100`) en lugar de tokens. Tokens muertos del neobrutalismo.
- **El dato central ("qué nota necesito") es el número más pequeño de la calculadora:** 18 px.
- **Sin componentes compartidos:** hay 7 copias de `campo`, 9 alertas hechas a mano, 15 eyebrows, 32 tamaños de texto arbitrarios y emoji mezclados con lucide.
- **Contraste de tokens:** `black-300` sobre crema da 4.44:1 y `ambar-fuerte` sobre `ambar-suave` 4.22:1. Los dos quedan por debajo de AA para texto pequeño.
- **Móvil:** `section_container px-10` deja 295 px útiles a 375 px de ancho.
- **Sin modo oscuro:** hay 0 usos de `dark:`.

---

## 7. Investigación de funcionalidades (priorizada)

**Fuentes:**
- Estatuto Universitario UTP (CGU, 8-may-2025), Art. 178, 211-219 y 272.
- Requisitos del Concurso General IFARHU 2026.
- Degree Works (calculadoras de Graduation, Term y What-If).
- MyStudyLife.

**Umbrales oficiales que la app todavía no usa:**

| Umbral | Artículo |
|---|---|
| Condicional si el índice de carrera o el de fundamentales es < 1.00 | 212 |
| Graduación con índice de carrera ≥ 1.00 **y** de fundamentales ≥ 1.00 | 215 |
| Altos honores con ≥ 2.50 | 216 |
| Sigma Lambda: ≥ 2.50, sin F, ≥ 2 años; exonera la matrícula | 217-219 |
| Sobrecarga de materias con índice del periodo anterior > 2.00 | 272 |
| Continuidad de beca IFARHU con ≥ 2.0 | IFARHU |

| # | Funcionalidad | Valor | Esfuerzo | Atractivo | ¿Esquema? | Ítem |
|---|---|---|---|---|---|---|
| 1 | Metas oficiales en un toque (IFARHU 2.00, honores 2.50, graduarse 1.00) en el perfil y en `/carrera` | Muy alto | S | Alto | No | FUN-1 |
| 2 | Índice de fundamentales y alerta de condicional (Art. 212/215) | Muy alto | S | Medio | No | FUN-2 |
| 3 | "¿Y si cierro el semestre así?": letra hipotética por curso y acumulado en vivo | Muy alto | S/M | Alto | No | FUN-3 |
| 4 | Tarjeta de altos honores (Art. 216) | Alto | S | Muy alto | No | FUN-4 |
| 5 | "Necesitas N en el final" en cada tarjeta de `/semestre` | Alto | S | Alto | No | FUN-5 |
| 6 | PWA instalable (manifest e iconos; la CSP ya lo permite) | Alto | S | Medio | No | FUN-6 |
| 7 | Fechas de evaluaciones (`Nota.fecha` ya existe) y bloque "Próximas" | Alto | M | Alto | No | FUN-7 |
| 8 | Resumen de cierre de semestre (índice del periodo, Δ acumulado, avance ganado, mejor materia) | Alto | M | Muy alto | No | FUN-8 |
| 9 | Exportar `.ics` con alarma (tras FUN-7) | Medio-alto | S | Alto | No | Siguiente ola |
| 10 | Imprimir "Mi carrera" (`@media print`) | Medio | S | Medio | No | Siguiente ola |
| 11 | Repeticiones ordenadas por cercanía a la meta | Alto | S | Alto | No | Siguiente ola (tras FUN-1) |
| 12 | Aviso de sobrecarga (Art. 272) en el armador | Medio | S | Medio | No | Siguiente ola |
| 13 | Ruta a graduación (cadena crítica de prerequisitos) y mapa visual | Muy alto | M/L | Muy alto | No | Siguiente ola |
| 14 | Conciliar con el índice oficial tras importar | Alto (confianza) | S | Medio | No | Siguiente ola |
| 15 | Tarjeta de Sigma Lambda | Alto | S | Muy alto | No | FUN-9 (bloqueada por el Art. 213) |
| 16 | Tarjeta compartible para WhatsApp | Alto (adquisición) | M | Muy alto | No | FUN-10 (decisión de privacidad) |
| 17 | Electivas fuera del plan y créditos de electivas en 0 | Alto | M | Bajo | No* | FUN-11 (decisión de producto) |
| 18 | Calculadora pública de índice (sin cuenta) | Alto | M | Alto | No | FUN-12 (decisión de privacidad o PDF sin sesión) |
| 19 | Modo oscuro | Medio | M/L | Medio-alto | No | EST-13 (paleta oscura por aprobar) |
| 20 | Estado CONVALIDADO, recordatorios push, planificador persistente | Alto | L | Alto | **Sí** | FUN-13, FUN-14 |
| 21 | Motor de estadísticas por profesor | Muy alto | L | Muy alto | No, pero **bloqueado** por la deuda #6 | FUN-15 |

\* Sin cambio de esquema, siempre que se acepten créditos que declara el estudiante. Para marcarlos y excluirlos de agregados futuros sí haría falta un campo nuevo.

**Recomendación:** el paquete "metas UTP" (FUN-1, 2 y 4) se construye en un solo módulo nuevo, `lib/umbralesUtp.ts`, con pruebas. Es el diferencial más claro frente a cualquier calculadora genérica. Le siguen FUN-3 y FUN-5, que no requieren cargar datos nuevos, y FUN-8 antes del cierre del II semestre de 2026.

---

## 8. Lo que no se puede resolver desde el código (para el dueño)

1. **Confirmar la regla de la F repetida (Art. 213)** con un historial real.
2. **Confirmar desde dónde sirve producción** (Vercel/Neon o DigitalOcean) y terminar las fases 3-6 de `MIGRACION.md`.
3. **Confirmar la rotación de secretos** (deuda #3): Neon, Google Cloud y `AUTH_SECRET`.
4. **Calendario de Next 16**: el soporte de la 15 ya terminó. Hacerlo en noviembre, y después, por separado, `next-auth` beta.32.
5. Decisiones de producto:
   - electivas y créditos declarados;
   - tarjeta compartible (qué se muestra);
   - paleta oscura;
   - ajuste de contraste de `black-300` y `ambar-fuerte`.

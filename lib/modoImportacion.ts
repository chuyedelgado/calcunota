// Con qué modo arranca el importador de historial (/historial/importar).
//
// Vive aparte del componente para poder probarlo: vitest solo recoge lib/, y la
// decisión es de las que no se ven en pantalla hasta que ya hicieron daño.
//
// REGLA: si el estudiante ya tiene cursos cargados, NO se preselecciona nada.
// Tiene que elegir él entre "reemplazar" y "fusionar", viendo cuántas materias
// afecta cada opción. Si no tiene cursos, no hay nada que perder y se arranca en
// "reemplazar".
//
// Por qué: hasta el commit e210aef esto era
//     cursosExistentes > 0 ? "fusionar" : "reemplazar"
// es decir, elegía "fusionar" justo en el caso de reimportar. Quien reimportaba
// tras corregir su plan se llevaba los cursos viejos —emparejados contra otro
// plan, con otro materiaId, así que el upsert no los pisaba— y el índice le
// quedaba inflado sin haber hecho nada mal (2.64 en vez de 2.68, el oficial).

export type ModoImportacion = "reemplazar" | "fusionar";

export function modoInicialImportacion(cursosExistentes: number): ModoImportacion | null {
  return cursosExistentes > 0 ? null : "reemplazar";
}

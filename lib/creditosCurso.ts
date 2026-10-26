// Créditos y carácter fundamental de un curso, decididos en el SERVIDOR.
//
// Deuda #6: el historial (importado del PDF o cargado por letra) guardaba los
// `creditos` y el `fundamental` que mandaba el cliente. El impacto era solo
// auto-infligido —un estudiante podía inflar su propio índice—, pero en cuanto
// los `Curso` alimenten agregados compartidos (estadísticas por profesor), un
// dato inventado deja de ser problema de uno solo.
//
// La regla es una y se aplica igual en las dos rutas de guardado:
//
// - Materia DEL PLAN: créditos y fundamental salen de `MateriaPlan`. Lo que diga
//   el cliente se ignora, no se compara: no hay nada que negociar.
// - Materia FUERA del plan (convalidación, electiva, nivelación de otro pénsum):
//   no hay fuente de verdad en la base para ESTE estudiante, así que los créditos
//   se aceptan del cliente acotados a un entero entre 0 y 12. Fundamental es
//   siempre false: el ** del PDF es una marca del plan, y fuera de él no aplica.

export const CREDITOS_MAXIMOS = 12;

export type DatosDelPlan = { creditos: number; fundamental: boolean };

export type CreditosResueltos =
  | { ok: true; creditos: number; fundamental: boolean; fuente: "plan" | "cliente" }
  | { ok: false; error: string };

/** Entero entre 0 y CREDITOS_MAXIMOS. Acepta `unknown` porque viene del payload. */
export function creditosValidos(x: unknown): x is number {
  return typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= CREDITOS_MAXIMOS;
}

/**
 * Créditos y fundamental con los que se guarda un curso.
 *
 * @param creditosCliente lo que mandó el cliente; solo se usa fuera del plan.
 * @param delPlan la fila de `MateriaPlan` de esa materia en el plan de
 *   referencia, o `undefined` si la materia no está en él.
 */
export function resolverCreditosCurso(
  creditosCliente: unknown,
  delPlan: DatosDelPlan | undefined,
): CreditosResueltos {
  if (delPlan) {
    return { ok: true, creditos: delPlan.creditos, fundamental: delPlan.fundamental, fuente: "plan" };
  }
  if (!creditosValidos(creditosCliente)) return { ok: false, error: "Créditos inválidos." };
  return { ok: true, creditos: creditosCliente, fundamental: false, fuente: "cliente" };
}

// Clasificación mínima de los errores de Prisma que las Server Actions saben
// manejar. Todo lo demás es inesperado: se registra y se informa, nunca se
// traga con un `catch { continue }`.
//
// Se lee `code` a mano en vez de usar `instanceof PrismaClientKnownRequestError`
// para no atar este módulo (y sus pruebas) al cliente generado.

/** Código de error de Prisma ("P2002", …) o `null` si no es uno. */
export function codigoPrisma(e: unknown): string | null {
  if (!e || typeof e !== "object" || !("code" in e)) return null;
  const code = (e as { code?: unknown }).code;
  return typeof code === "string" && /^P\d{4}$/.test(code) ? code : null;
}

/** Choque con una restricción única: la fila ya existe. */
export function esDuplicado(e: unknown): boolean {
  return codigoPrisma(e) === "P2002";
}

/** Falla una clave foránea: lo referenciado (p. ej. el User) ya no existe. */
export function esReferenciaRota(e: unknown): boolean {
  return codigoPrisma(e) === "P2003";
}

/**
 * Mensaje para las materias que no se pudieron crear en un lote. Dice cuáles,
 * para que el estudiante sepa qué volver a intentar.
 */
export function mensajeMateriasNoCreadas(nombres: string[], creadas: number): string {
  const lista = nombres.join(", ");
  const que = nombres.length === 1 ? `No pudimos guardar ${lista}` : `No pudimos guardar ${nombres.length} materias: ${lista}`;
  const resto =
    creadas === 0 ? "" : creadas === 1 ? " La otra se guardó bien." : ` Las otras ${creadas} se guardaron bien.`;
  return `${que}.${resto} Vuelve a intentarlo: lo que ya está guardado no se duplica.`;
}

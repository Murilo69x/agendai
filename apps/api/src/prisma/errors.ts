/**
 * Identifica violações de constraint do PostgreSQL vindas pelo driver adapter do Prisma,
 * procurando o código SQLSTATE na cadeia de causas do erro.
 */
export function hasPostgresCode(error: unknown, code: string): boolean {
  const seen = new Set<unknown>();
  const stack: unknown[] = [error];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);
    const record = current as Record<string, unknown>;
    if (record.code === code || record.originalCode === code) return true;
    stack.push(record.cause, record.meta, record.driverAdapterError);
  }
  return false;
}

export const UNIQUE_VIOLATION = '23505';
export const EXCLUSION_VIOLATION = '23P01';

/** Erro do Prisma para registro único duplicado. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    (typeof error === 'object' &&
      error !== null &&
      (error as { code?: string }).code === 'P2002') ||
    hasPostgresCode(error, UNIQUE_VIOLATION)
  );
}

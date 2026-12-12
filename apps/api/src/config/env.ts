/** Falha rápido na inicialização se a configuração obrigatória estiver ausente ou fraca. */
export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const errors: string[] = [];
  if (
    typeof config.DATABASE_URL !== 'string' ||
    !config.DATABASE_URL.startsWith('postgres')
  ) {
    errors.push('DATABASE_URL deve ser uma URL PostgreSQL');
  }
  if (typeof config.JWT_SECRET !== 'string' || config.JWT_SECRET.length < 32) {
    errors.push('JWT_SECRET deve ter pelo menos 32 caracteres');
  }
  if (errors.length > 0) {
    throw new Error(`Configuração inválida:\n- ${errors.join('\n- ')}`);
  }
  return config;
}

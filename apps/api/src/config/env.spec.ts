import { validateEnv } from './env.js';

describe('validateEnv', () => {
  const valid = {
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    JWT_SECRET: 'x'.repeat(32),
  };

  it('aceita configuração válida', () => {
    expect(validateEnv(valid)).toBe(valid);
  });

  it('lista todos os problemas de uma vez', () => {
    expect(() =>
      validateEnv({ DATABASE_URL: 'mysql://x', JWT_SECRET: 'curto' }),
    ).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
  });
});

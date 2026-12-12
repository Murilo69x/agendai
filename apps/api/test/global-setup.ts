import { execSync } from 'node:child_process';

/** Aplica as migrações no banco de testes antes da suíte e2e (idempotente). */
export default function setup(): void {
  const url =
    process.env.TEST_DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/agendai_test';
  execSync('pnpm exec prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
}

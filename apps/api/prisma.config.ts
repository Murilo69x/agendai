import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Opcional aqui: `prisma generate` (build, CI) não precisa de banco. Comandos que
    // acessam o banco, como `migrate deploy`, falham com erro claro se faltar.
    url: process.env.DATABASE_URL,
  },
});

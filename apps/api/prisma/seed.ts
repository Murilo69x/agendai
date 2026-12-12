/**
 * Popula um negócio de demonstração: `pnpm db:seed`
 * Login do painel: demo@agendai.dev / demo12345 — página pública: /barbearia-demo
 */
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const weekdays = [1, 2, 3, 4, 5];

async function main() {
  await prisma.business.deleteMany({ where: { slug: 'barbearia-demo' } });
  await prisma.user.create({
    data: {
      name: 'Zé Demonstração',
      email: 'demo@agendai.dev',
      passwordHash: await bcrypt.hash('demo12345', 10),
      business: {
        create: {
          name: 'Barbearia Demo',
          slug: 'barbearia-demo',
          services: {
            create: [
              {
                name: 'Corte masculino',
                durationMinutes: 30,
                priceInCents: 4500,
              },
              { name: 'Barba', durationMinutes: 20, priceInCents: 3000 },
              {
                name: 'Corte + barba',
                durationMinutes: 50,
                priceInCents: 7000,
              },
            ],
          },
          workingHours: {
            create: [
              ...weekdays.flatMap((weekday) => [
                { weekday, startMinute: 9 * 60, endMinute: 12 * 60 },
                { weekday, startMinute: 13 * 60, endMinute: 19 * 60 },
              ]),
              { weekday: 6, startMinute: 8 * 60, endMinute: 14 * 60 },
            ],
          },
        },
      },
    },
  });
  console.log('Seed concluído: demo@agendai.dev / demo12345 — /barbearia-demo');
}

await main();
await prisma.$disconnect();

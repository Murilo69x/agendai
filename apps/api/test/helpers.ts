import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { Clock } from '../src/common/clock.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export class FixedClock extends Clock {
  constructor(public current: Date) {
    super();
  }
  now(): Date {
    return new Date(this.current);
  }
}

/** Terça-feira, 10/03/2026, 06:00 em Brasília. */
export const TUESDAY_6AM = new Date('2026-03-10T09:00:00Z');

export async function createTestApp() {
  const clock = new FixedClock(TUESDAY_6AM);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();
  const app: INestApplication<App> = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  const prisma = app.get(PrismaService);
  return { app, clock, prisma, http: () => request(app.getHttpServer()) };
}

export async function resetDatabase(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE businesses RESTART IDENTITY CASCADE',
  );
}

let counter = 0;

/** Cria um negócio com expediente de terça (09-12 e 13-18) e um serviço de 30 minutos. */
export async function seedBusiness(
  http: () => request.Agent | ReturnType<typeof request>,
) {
  counter += 1;
  const slug = `negocio-${Date.now()}-${counter}`;
  const register = await (http() as ReturnType<typeof request>)
    .post('/api/auth/register')
    .send({
      businessName: 'Barbearia Teste',
      slug,
      name: 'Dono Teste',
      email: `${slug}@teste.com`,
      password: 'senhaForte123',
    })
    .expect(201);
  const token: string = register.body.accessToken;
  const auth = { Authorization: `Bearer ${token}` };

  await (http() as ReturnType<typeof request>)
    .put('/api/working-hours')
    .set(auth)
    .send({
      intervals: [
        { weekday: 2, start: '09:00', end: '12:00' },
        { weekday: 2, start: '13:00', end: '18:00' },
      ],
    })
    .expect(200);

  const service = await (http() as ReturnType<typeof request>)
    .post('/api/services')
    .set(auth)
    .send({ name: 'Corte', durationMinutes: 30, priceInCents: 4500 })
    .expect(201);

  return { slug, token, auth, serviceId: service.body.id as string };
}

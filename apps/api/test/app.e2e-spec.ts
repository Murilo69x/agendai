import { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  FixedClock,
  TUESDAY_6AM,
  createTestApp,
  resetDatabase,
  seedBusiness,
} from './helpers.js';

describe('Agendaí API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let clock: FixedClock;
  let http: Awaited<ReturnType<typeof createTestApp>>['http'];

  beforeAll(async () => {
    ({ app, prisma, clock, http } = await createTestApp());
  });

  beforeEach(async () => {
    clock.current = TUESDAY_6AM;
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('autenticação', () => {
    it('cadastra negócio + dono e retorna o perfil autenticado', async () => {
      const { auth, slug } = await seedBusiness(http);

      const me = await http().get('/api/auth/me').set(auth).expect(200);
      expect(me.body.business.slug).toBe(slug);
      expect(me.body.business.timezone).toBe('America/Sao_Paulo');
      expect(me.body).not.toHaveProperty('passwordHash');
    });

    it('rejeita slug ou e-mail repetido com 409', async () => {
      const { slug } = await seedBusiness(http);
      const response = await http()
        .post('/api/auth/register')
        .send({
          businessName: 'Outro',
          slug,
          name: 'Outro',
          email: 'outro@teste.com',
          password: 'senhaForte123',
        })
        .expect(409);
      expect(response.body.message).toMatch(/já está em uso/);
    });

    it('valida o corpo e recusa campos desconhecidos', async () => {
      const response = await http()
        .post('/api/auth/register')
        .send({
          businessName: 'X',
          slug: 'Slug Inválido',
          name: 'A',
          email: 'nao-email',
          password: '123',
          admin: true,
        })
        .expect(400);
      const messages: string[] = response.body.message;
      expect(messages.join(' ')).toMatch(/admin should not exist/);
      expect(messages.length).toBeGreaterThanOrEqual(5);
    });

    it('login: mesma resposta para senha errada e e-mail inexistente', async () => {
      const { slug } = await seedBusiness(http);
      await http()
        .post('/api/auth/login')
        .send({ email: `${slug}@teste.com`, password: 'senhaForte123' })
        .expect(200);
      const wrong = await http()
        .post('/api/auth/login')
        .send({ email: `${slug}@teste.com`, password: 'errada!!' })
        .expect(401);
      const missing = await http()
        .post('/api/auth/login')
        .send({ email: 'ninguem@teste.com', password: 'errada!!' })
        .expect(401);
      expect(wrong.body.message).toBe(missing.body.message);
    });

    it('rotas do painel exigem token válido', async () => {
      await http().get('/api/services').expect(401);
      await http()
        .get('/api/services')
        .set('Authorization', 'Bearer abc.def.ghi')
        .expect(401);
    });
  });

  describe('serviços e expediente', () => {
    it('um negócio não consegue alterar serviços de outro', async () => {
      const a = await seedBusiness(http);
      const b = await seedBusiness(http);

      await http()
        .patch(`/api/services/${a.serviceId}`)
        .set(b.auth)
        .send({ priceInCents: 1 })
        .expect(404);
      await http()
        .delete(`/api/services/${a.serviceId}`)
        .set(b.auth)
        .expect(404);
    });

    it('serviço desativado some da página pública mas continua no painel', async () => {
      const { auth, slug, serviceId } = await seedBusiness(http);
      await http().delete(`/api/services/${serviceId}`).set(auth).expect(204);

      const page = await http()
        .get(`/api/public/businesses/${slug}`)
        .expect(200);
      expect(page.body.services).toHaveLength(0);
      const panel = await http().get('/api/services').set(auth).expect(200);
      expect(panel.body[0].active).toBe(false);
    });

    it('rejeita intervalos sobrepostos ou invertidos no expediente', async () => {
      const { auth } = await seedBusiness(http);
      await http()
        .put('/api/working-hours')
        .set(auth)
        .send({
          intervals: [
            { weekday: 1, start: '09:00', end: '12:00' },
            { weekday: 1, start: '11:00', end: '14:00' },
          ],
        })
        .expect(400);
      await http()
        .put('/api/working-hours')
        .set(auth)
        .send({ intervals: [{ weekday: 1, start: '18:00', end: '09:00' }] })
        .expect(400);

      const current = await http()
        .get('/api/working-hours')
        .set(auth)
        .expect(200);
      expect(current.body).toEqual([
        { weekday: 2, start: '09:00', end: '12:00' },
        { weekday: 2, start: '13:00', end: '18:00' },
      ]);
    });
  });

  describe('disponibilidade e agendamento público', () => {
    it('lista horários livres respeitando expediente e pausa do almoço', async () => {
      const { slug, serviceId } = await seedBusiness(http);

      const response = await http()
        .get(`/api/public/businesses/${slug}/availability`)
        .query({ serviceId, date: '2026-03-10' })
        .expect(200);

      const times: string[] = response.body.slots.map(
        (s: { time: string }) => s.time,
      );
      expect(times[0]).toBe('09:00');
      expect(times).toContain('11:30');
      expect(times).not.toContain('12:00');
      expect(times).toContain('13:00');
      expect(times.at(-1)).toBe('17:30');
      expect(times).toHaveLength(11 + 19); // 09:00–11:30 e 13:00–17:30, de 15 em 15 min
    });

    it('agenda, bloqueia o horário e o libera ao cancelar', async () => {
      const { slug, serviceId, auth } = await seedBusiness(http);
      const startsAt = '2026-03-10T13:00:00.000Z'; // 10:00 em Brasília

      const booked = await http()
        .post(`/api/public/businesses/${slug}/appointments`)
        .send({
          serviceId,
          startsAt,
          customerName: 'Ana Paula',
          customerPhone: '(11) 98765-4321',
        })
        .expect(201);
      expect(booked.body.endsAt).toBe('2026-03-10T13:30:00.000Z');

      const afterBooking = await http()
        .get(`/api/public/businesses/${slug}/availability`)
        .query({ serviceId, date: '2026-03-10' });
      expect(
        afterBooking.body.slots.map((s: { time: string }) => s.time),
      ).not.toContain('10:00');
      expect(
        afterBooking.body.slots.map((s: { time: string }) => s.time),
      ).not.toContain('09:45');

      await http()
        .post(`/api/public/businesses/${slug}/appointments`)
        .send({
          serviceId,
          startsAt,
          customerName: 'Outra Pessoa',
          customerPhone: '11912345678',
        })
        .expect(409);

      const agenda = await http()
        .get('/api/appointments')
        .query({ date: '2026-03-10' })
        .set(auth)
        .expect(200);
      expect(agenda.body).toHaveLength(1);
      expect(agenda.body[0]).toMatchObject({
        customerName: 'Ana Paula',
        customerPhone: '11987654321',
      });

      await http()
        .patch(`/api/appointments/${booked.body.id}/cancel`)
        .set(auth)
        .expect(200);
      await http()
        .patch(`/api/appointments/${booked.body.id}/cancel`)
        .set(auth)
        .expect(409);

      const afterCancel = await http()
        .get(`/api/public/businesses/${slug}/availability`)
        .query({ serviceId, date: '2026-03-10' });
      expect(
        afterCancel.body.slots.map((s: { time: string }) => s.time),
      ).toContain('10:00');
    });

    it('não aceita horário fora do expediente, mesmo que o cliente forje a requisição', async () => {
      const { slug, serviceId } = await seedBusiness(http);
      await http()
        .post(`/api/public/businesses/${slug}/appointments`)
        .send({
          serviceId,
          startsAt: '2026-03-10T15:00:00.000Z',
          customerName: 'Hacker',
          customerPhone: '11987654321',
        }) // 12:00, almoço
        .expect(409);
    });

    it('10 clientes disputando o mesmo horário ao mesmo tempo: exatamente 1 consegue', async () => {
      const { slug, serviceId } = await seedBusiness(http);

      const attempts = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          http()
            .post(`/api/public/businesses/${slug}/appointments`)
            .send({
              serviceId,
              startsAt: '2026-03-10T17:00:00.000Z',
              customerName: `Cliente ${i}`,
              customerPhone: '11987654321',
            }),
        ),
      );

      const statuses = attempts.map((r) => r.status);
      expect(statuses.filter((s) => s === 201)).toHaveLength(1);
      expect(statuses.filter((s) => s === 409)).toHaveLength(9);
      const count = await prisma.appointment.count({
        where: { status: 'CONFIRMED' },
      });
      expect(count).toBe(1);
    });

    it('valida datas: passado, além de 60 dias e inexistentes', async () => {
      const { slug, serviceId } = await seedBusiness(http);
      const url = `/api/public/businesses/${slug}/availability`;
      await http()
        .get(url)
        .query({ serviceId, date: '2026-03-09' })
        .expect(400);
      await http()
        .get(url)
        .query({ serviceId, date: '2026-06-01' })
        .expect(400);
      await http()
        .get(url)
        .query({ serviceId, date: '2026-02-30' })
        .expect(400);
      await http()
        .get(url)
        .query({ serviceId: 'nao-uuid', date: '2026-03-10' })
        .expect(400);
    });

    it('respeita antecedência mínima de 30 minutos', async () => {
      const { slug, serviceId } = await seedBusiness(http);
      clock.current = new Date('2026-03-10T13:05:00Z'); // 10:05 em Brasília

      const response = await http()
        .get(`/api/public/businesses/${slug}/availability`)
        .query({ serviceId, date: '2026-03-10' })
        .expect(200);
      expect(response.body.slots[0].time).toBe('10:45');
    });

    it('telefone inválido e estabelecimento inexistente', async () => {
      const { slug, serviceId } = await seedBusiness(http);
      await http()
        .post(`/api/public/businesses/${slug}/appointments`)
        .send({
          serviceId,
          startsAt: '2026-03-10T13:00:00.000Z',
          customerName: 'Ana',
          customerPhone: '123',
        })
        .expect(400);
      await http().get('/api/public/businesses/nao-existe').expect(404);
    });
  });

  it('health check verifica o banco', async () => {
    await http()
      .get('/api/health')
      .expect(200, { status: 'ok', database: 'up' });
  });
});

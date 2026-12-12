import { ConflictException } from '@nestjs/common';
import type { Clock } from '../common/clock.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AppointmentsService } from './appointments.service.js';

/**
 * Simula a corrida que a constraint de exclusão resolve: a verificação de disponibilidade passa
 * (o horário parecia livre), mas outra requisição gravou primeiro e o INSERT falha no banco.
 */
describe('AppointmentsService.book — corrida resolvida pelo banco', () => {
  const business = {
    id: 'b1',
    slug: 'barbearia',
    timezone: 'America/Sao_Paulo',
  };
  const service = {
    id: 's1',
    businessId: 'b1',
    name: 'Corte',
    durationMinutes: 30,
    active: true,
  };
  const clock: Clock = { now: () => new Date('2026-03-10T09:00:00Z') };

  function buildPrisma(createError: unknown) {
    return {
      business: { findUnique: vi.fn().mockResolvedValue(business) },
      service: { findFirst: vi.fn().mockResolvedValue(service) },
      workingHour: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { weekday: 2, startMinute: 540, endMinute: 720 },
          ]),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockRejectedValue(createError),
      },
    } as unknown as PrismaService;
  }

  const dto = {
    serviceId: 's1',
    startsAt: '2026-03-10T13:00:00.000Z',
    customerName: 'Ana',
    customerPhone: '11987654321',
  };

  it('converte a violação de exclusão (23P01) em 409 com mensagem amigável', async () => {
    const raceError = {
      code: 'P2039',
      meta: { driverAdapterError: { cause: { originalCode: '23P01' } } },
    };
    const serviceUnderTest = new AppointmentsService(
      buildPrisma(raceError),
      clock,
    );

    await expect(serviceUnderTest.book('barbearia', dto)).rejects.toThrow(
      ConflictException,
    );
    await expect(serviceUnderTest.book('barbearia', dto)).rejects.toThrow(
      /acabou de ser reservado/,
    );
  });

  it('não mascara erros inesperados do banco', async () => {
    const serviceUnderTest = new AppointmentsService(
      buildPrisma(new Error('conexão perdida')),
      clock,
    );

    await expect(serviceUnderTest.book('barbearia', dto)).rejects.toThrow(
      'conexão perdida',
    );
  });
});

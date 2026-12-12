import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Clock } from '../common/clock.js';
import { AppointmentStatus } from '../generated/prisma/client.js';
import { EXCLUSION_VIOLATION, hasPostgresCode } from '../prisma/errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { computeAvailableSlots } from '../schedule/availability.js';
import { isValidDate, localDateOf, zonedDateTime } from '../schedule/time.js';
import { BookAppointmentDto } from './appointments.dto.js';

/** Quanto tempo à frente o cliente pode agendar. */
const MAX_DAYS_AHEAD = 60;
/** Antecedência mínima para um novo agendamento. */
const MIN_NOTICE_MINUTES = 30;

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  async publicBusiness(slug: string) {
    const business = await this.prisma.business.findUnique({
      where: { slug },
      select: {
        name: true,
        slug: true,
        timezone: true,
        services: {
          where: { active: true },
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            durationMinutes: true,
            priceInCents: true,
          },
        },
      },
    });
    if (!business)
      throw new NotFoundException('Estabelecimento não encontrado');
    return business;
  }

  async availability(slug: string, serviceId: string, date: string) {
    const business = await this.findBusiness(slug);
    const service = await this.findActiveService(business.id, serviceId);
    this.assertBookableDate(date, business.timezone);

    const dayStart = zonedDateTime(date, 0, business.timezone);
    const dayEnd = zonedDateTime(date, 24 * 60, business.timezone);
    const [workingHours, busy] = await Promise.all([
      this.prisma.workingHour.findMany({ where: { businessId: business.id } }),
      this.prisma.appointment.findMany({
        where: {
          businessId: business.id,
          status: AppointmentStatus.CONFIRMED,
          startsAt: { lt: dayEnd },
          endsAt: { gt: dayStart },
        },
        select: { startsAt: true, endsAt: true },
      }),
    ]);

    const slots = computeAvailableSlots({
      date,
      timezone: business.timezone,
      workingHours,
      durationMinutes: service.durationMinutes,
      busy,
      now: this.clock.now(),
      minNoticeMinutes: MIN_NOTICE_MINUTES,
    });

    const label = new Intl.DateTimeFormat('pt-BR', {
      timeZone: business.timezone,
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      date,
      timezone: business.timezone,
      service: {
        id: service.id,
        name: service.name,
        durationMinutes: service.durationMinutes,
      },
      slots: slots.map((slot) => ({
        startsAt: slot.toISOString(),
        time: label.format(slot),
      })),
    };
  }

  async book(slug: string, dto: BookAppointmentDto) {
    const business = await this.findBusiness(slug);
    const startsAt = new Date(dto.startsAt);
    const date = localDateOf(startsAt, business.timezone);

    // Recalcula a disponibilidade no servidor: o cliente não pode inventar um horário fora do expediente.
    const { slots, service } = await this.availability(
      slug,
      dto.serviceId,
      date,
    );
    if (!slots.some((slot) => slot.startsAt === startsAt.toISOString())) {
      throw new ConflictException(
        'Este horário não está mais disponível. Escolha outro.',
      );
    }

    try {
      return await this.prisma.appointment.create({
        data: {
          businessId: business.id,
          serviceId: service.id,
          customerName: dto.customerName,
          customerPhone: dto.customerPhone,
          startsAt,
          endsAt: new Date(
            startsAt.getTime() + service.durationMinutes * 60_000,
          ),
        },
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          status: true,
          customerName: true,
        },
      });
    } catch (error) {
      // Duas pessoas escolheram o mesmo horário ao mesmo tempo: a constraint de exclusão do banco decide.
      if (hasPostgresCode(error, EXCLUSION_VIOLATION)) {
        throw new ConflictException(
          'Este horário acabou de ser reservado por outra pessoa. Escolha outro.',
        );
      }
      throw error;
    }
  }

  async agenda(businessId: string, date: string) {
    if (!isValidDate(date)) throw new BadRequestException('Data inválida');
    const business = await this.prisma.business.findUniqueOrThrow({
      where: { id: businessId },
    });
    return this.prisma.appointment.findMany({
      where: {
        businessId,
        startsAt: {
          gte: zonedDateTime(date, 0, business.timezone),
          lt: zonedDateTime(date, 24 * 60, business.timezone),
        },
      },
      orderBy: { startsAt: 'asc' },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        status: true,
        customerName: true,
        customerPhone: true,
        service: { select: { id: true, name: true, priceInCents: true } },
      },
    });
  }

  async cancel(businessId: string, id: string) {
    const appointment = await this.prisma.appointment.findFirst({
      where: { id, businessId },
    });
    if (!appointment) throw new NotFoundException('Agendamento não encontrado');
    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new ConflictException('Agendamento já está cancelado');
    }
    return this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.CANCELLED },
      select: { id: true, status: true },
    });
  }

  private async findBusiness(slug: string) {
    const business = await this.prisma.business.findUnique({ where: { slug } });
    if (!business)
      throw new NotFoundException('Estabelecimento não encontrado');
    return business;
  }

  private async findActiveService(businessId: string, serviceId: string) {
    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, businessId, active: true },
    });
    if (!service) throw new NotFoundException('Serviço não encontrado');
    return service;
  }

  private assertBookableDate(date: string, timezone: string) {
    if (!isValidDate(date)) throw new BadRequestException('Data inválida');
    const today = localDateOf(this.clock.now(), timezone);
    const limit = localDateOf(
      new Date(this.clock.now().getTime() + MAX_DAYS_AHEAD * 86_400_000),
      timezone,
    );
    if (date < today)
      throw new BadRequestException('Não é possível agendar no passado');
    if (date > limit)
      throw new BadRequestException(
        `Agendamentos podem ser feitos até ${MAX_DAYS_AHEAD} dias à frente`,
      );
  }
}

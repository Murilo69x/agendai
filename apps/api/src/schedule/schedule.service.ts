import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  hasOverlappingIntervals,
  type WorkingInterval,
} from './availability.js';
import { ReplaceWorkingHoursDto } from './schedule.dto.js';
import { formatTime, parseTime } from './time.js';

@Injectable()
export class ScheduleService {
  constructor(private readonly prisma: PrismaService) {}

  async get(businessId: string) {
    const rows = await this.prisma.workingHour.findMany({
      where: { businessId },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    });
    return rows.map((row) => ({
      weekday: row.weekday,
      start: formatTime(row.startMinute),
      end: formatTime(row.endMinute),
    }));
  }

  /** Substitui a semana inteira de uma vez, em transação: o expediente nunca fica "pela metade". */
  async replace(businessId: string, dto: ReplaceWorkingHoursDto) {
    const intervals: WorkingInterval[] = dto.intervals.map((i) => ({
      weekday: i.weekday,
      startMinute: parseTime(i.start),
      endMinute: parseTime(i.end),
    }));
    if (intervals.some((i) => i.startMinute >= i.endMinute)) {
      throw new BadRequestException(
        'O início de cada intervalo deve ser antes do fim',
      );
    }
    if (hasOverlappingIntervals(intervals)) {
      throw new BadRequestException('Há intervalos sobrepostos no mesmo dia');
    }
    await this.prisma.$transaction([
      this.prisma.workingHour.deleteMany({ where: { businessId } }),
      this.prisma.workingHour.createMany({
        data: intervals.map((i) => ({ ...i, businessId })),
      }),
    ]);
    return this.get(businessId);
  }
}

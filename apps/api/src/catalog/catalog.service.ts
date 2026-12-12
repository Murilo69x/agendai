import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateServiceDto, UpdateServiceDto } from './catalog.dto.js';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  list(businessId: string) {
    return this.prisma.service.findMany({
      where: { businessId },
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
  }

  create(businessId: string, dto: CreateServiceDto) {
    return this.prisma.service.create({
      data: {
        businessId,
        name: dto.name,
        durationMinutes: dto.durationMinutes,
        priceInCents: dto.priceInCents,
      },
    });
  }

  async update(businessId: string, id: string, dto: UpdateServiceDto) {
    await this.ensureOwned(businessId, id);
    return this.prisma.service.update({
      where: { id },
      data: {
        name: dto.name,
        durationMinutes: dto.durationMinutes,
        priceInCents: dto.priceInCents,
        active: dto.active,
      },
    });
  }

  /** Desativa em vez de apagar: agendamentos antigos continuam referenciando o serviço. */
  async deactivate(businessId: string, id: string) {
    await this.ensureOwned(businessId, id);
    await this.prisma.service.update({
      where: { id },
      data: { active: false },
    });
  }

  private async ensureOwned(businessId: string, id: string) {
    const count = await this.prisma.service.count({
      where: { id, businessId },
    });
    if (count === 0) throw new NotFoundException('Serviço não encontrado');
  }
}

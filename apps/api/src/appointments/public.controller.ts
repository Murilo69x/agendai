import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AvailabilityQueryDto,
  BookAppointmentDto,
} from './appointments.dto.js';
import { AppointmentsService } from './appointments.service.js';

@ApiTags('Página pública de agendamento')
@Controller('public/businesses/:slug')
export class PublicController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  business(@Param('slug') slug: string) {
    return this.appointments.publicBusiness(slug);
  }

  @Get('availability')
  availability(
    @Param('slug') slug: string,
    @Query() query: AvailabilityQueryDto,
  ) {
    return this.appointments.availability(slug, query.serviceId, query.date);
  }

  @Post('appointments')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  book(@Param('slug') slug: string, @Body() dto: BookAppointmentDto) {
    return this.appointments.book(slug, dto);
  }
}

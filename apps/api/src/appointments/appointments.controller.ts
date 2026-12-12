import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, CurrentUser, type AuthUser } from '../auth/auth.guard.js';
import { AgendaQueryDto } from './appointments.dto.js';
import { AppointmentsService } from './appointments.service.js';

@ApiTags('Agenda (painel)')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  agenda(@CurrentUser() user: AuthUser, @Query() query: AgendaQueryDto) {
    return this.appointments.agenda(user.businessId, query.date);
  }

  @Patch(':id/cancel')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.appointments.cancel(user.businessId, id);
  }
}

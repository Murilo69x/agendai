import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, CurrentUser, type AuthUser } from '../auth/auth.guard.js';
import { ReplaceWorkingHoursDto } from './schedule.dto.js';
import { ScheduleService } from './schedule.service.js';

@ApiTags('Expediente (painel)')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('working-hours')
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.schedule.get(user.businessId);
  }

  @Put()
  replace(@CurrentUser() user: AuthUser, @Body() dto: ReplaceWorkingHoursDto) {
    return this.schedule.replace(user.businessId, dto);
  }
}

import { Module } from '@nestjs/common';
import { AppointmentsController } from './appointments.controller.js';
import { AppointmentsService } from './appointments.service.js';
import { PublicController } from './public.controller.js';

@Module({
  controllers: [AppointmentsController, PublicController],
  providers: [AppointmentsService],
})
export class AppointmentsModule {}

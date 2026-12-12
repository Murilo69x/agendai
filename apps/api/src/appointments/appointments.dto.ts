import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsISO8601, IsString, IsUUID, Length, Matches } from 'class-validator';

export class AvailabilityQueryDto {
  @ApiProperty()
  @IsUUID()
  serviceId: string;

  @ApiProperty({ example: '2026-03-10' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date deve estar no formato AAAA-MM-DD',
  })
  date: string;
}

export class BookAppointmentDto {
  @ApiProperty()
  @IsUUID()
  serviceId: string;

  @ApiProperty({
    example: '2026-03-10T12:00:00.000Z',
    description: 'Um dos horários retornados pela disponibilidade',
  })
  @IsISO8601({ strict: true })
  startsAt: string;

  @ApiProperty({ example: 'Ana Paula' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 120)
  customerName: string;

  @ApiProperty({ example: '(11) 98765-4321', description: 'Celular com DDD' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') : value,
  )
  @Matches(/^[1-9]{2}9?\d{8}$/, {
    message: 'informe um telefone válido com DDD',
  })
  customerPhone: string;
}

export class AgendaQueryDto {
  @ApiProperty({ example: '2026-03-10' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date deve estar no formato AAAA-MM-DD',
  })
  date: string;
}

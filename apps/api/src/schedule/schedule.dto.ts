import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$|^24:00$/;

export class WorkingHourDto {
  @ApiProperty({ example: 1, description: '0 = domingo ... 6 = sábado' })
  @IsInt()
  @Min(0)
  @Max(6)
  weekday: number;

  @ApiProperty({ example: '09:00' })
  @Matches(TIME, { message: 'start deve estar no formato HH:mm' })
  start: string;

  @ApiProperty({ example: '18:00' })
  @Matches(TIME, { message: 'end deve estar no formato HH:mm' })
  end: string;
}

export class ReplaceWorkingHoursDto {
  @ApiProperty({ type: [WorkingHourDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => WorkingHourDto)
  intervals: WorkingHourDto[];
}

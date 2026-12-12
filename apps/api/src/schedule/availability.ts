import { weekdayOf, zonedDateTime } from './time.js';

export interface WorkingInterval {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export interface BusyPeriod {
  startsAt: Date;
  endsAt: Date;
}

export interface AvailabilityQuery {
  /** Data no calendário do negócio, "AAAA-MM-DD". */
  date: string;
  timezone: string;
  workingHours: WorkingInterval[];
  durationMinutes: number;
  busy: BusyPeriod[];
  now: Date;
  /** Granularidade da grade de horários exibida ao cliente. */
  stepMinutes?: number;
  /** Antecedência mínima para agendar. */
  minNoticeMinutes?: number;
}

/**
 * Calcula os horários livres de um dia.
 *
 * Um horário é oferecido quando:
 *  1. o atendimento inteiro (início + duração) cabe dentro de um intervalo de expediente;
 *  2. respeita a antecedência mínima em relação a "agora";
 *  3. não se sobrepõe a nenhum agendamento confirmado.
 *
 * Função pura (sem banco, sem relógio global): fácil de testar e de raciocinar sobre.
 * Complexidade O(S × B), onde S = horários candidatos e B = agendamentos do dia (ambos pequenos).
 */
export function computeAvailableSlots(query: AvailabilityQuery): Date[] {
  const step = query.stepMinutes ?? 15;
  const minNotice = query.minNoticeMinutes ?? 0;
  const earliest = query.now.getTime() + minNotice * 60_000;
  const weekday = weekdayOf(query.date);
  const durationMs = query.durationMinutes * 60_000;

  const intervals = query.workingHours
    .filter((interval) => interval.weekday === weekday)
    .sort((a, b) => a.startMinute - b.startMinute);

  const slots: Date[] = [];
  for (const interval of intervals) {
    for (
      let minute = interval.startMinute;
      minute + query.durationMinutes <= interval.endMinute;
      minute += step
    ) {
      const start = zonedDateTime(query.date, minute, query.timezone);
      const end = new Date(start.getTime() + durationMs);
      if (start.getTime() < earliest) continue;
      if (query.busy.some((busy) => overlaps(start, end, busy))) continue;
      slots.push(start);
    }
  }
  return slots;
}

/** Intervalos semiabertos [início, fim): um atendimento que termina às 10h não conflita com outro que começa às 10h. */
export function overlaps(start: Date, end: Date, busy: BusyPeriod): boolean {
  return start < busy.endsAt && busy.startsAt < end;
}

/** Verifica se os intervalos de um mesmo dia se sobrepõem (ex.: 09-12 e 11-14). */
export function hasOverlappingIntervals(intervals: WorkingInterval[]): boolean {
  const byDay = new Map<number, WorkingInterval[]>();
  for (const interval of intervals) {
    byDay.set(interval.weekday, [
      ...(byDay.get(interval.weekday) ?? []),
      interval,
    ]);
  }
  for (const dayIntervals of byDay.values()) {
    const sorted = [...dayIntervals].sort(
      (a, b) => a.startMinute - b.startMinute,
    );
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].startMinute < sorted[i - 1].endMinute) return true;
    }
  }
  return false;
}

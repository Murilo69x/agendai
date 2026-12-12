import { TZDate } from '@date-fns/tz';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$|^24:00$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** "09:30" -> 570 */
export function parseTime(value: string): number {
  if (!TIME_PATTERN.test(value)) {
    throw new RangeError(`Horário inválido: ${value}`);
  }
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

/** 570 -> "09:30" */
export function formatTime(minuteOfDay: number): string {
  const hours = Math.floor(minuteOfDay / 60);
  const minutes = minuteOfDay % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Valida "AAAA-MM-DD" e rejeita datas inexistentes como 2026-02-30. */
export function isValidDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/** Dia da semana (0 = domingo) de uma data de calendário, independente de fuso. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Converte "data local + minuto do dia" no fuso do negócio para um instante absoluto (UTC). */
export function zonedDateTime(
  date: string,
  minuteOfDay: number,
  timezone: string,
): Date {
  const [y, m, d] = date.split('-').map(Number);
  const local = new TZDate(
    y,
    m - 1,
    d,
    Math.floor(minuteOfDay / 60),
    minuteOfDay % 60,
    timezone,
  );
  return new Date(local.getTime());
}

/** Data de calendário (AAAA-MM-DD) de um instante, no fuso informado. */
export function localDateOf(instant: Date, timezone: string): string {
  const local = new TZDate(instant.getTime(), timezone);
  return [
    local.getFullYear(),
    String(local.getMonth() + 1).padStart(2, '0'),
    String(local.getDate()).padStart(2, '0'),
  ].join('-');
}

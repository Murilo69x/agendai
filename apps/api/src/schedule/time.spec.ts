import {
  formatTime,
  isValidDate,
  localDateOf,
  parseTime,
  weekdayOf,
  zonedDateTime,
} from './time.js';

describe('time helpers', () => {
  it('converte HH:mm em minutos e vice-versa', () => {
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('09:30')).toBe(570);
    expect(parseTime('24:00')).toBe(1440);
    expect(formatTime(570)).toBe('09:30');
    expect(formatTime(1440)).toBe('24:00');
  });

  it.each(['9:30', '25:00', '12:60', 'abc', '24:30'])(
    'rejeita horário inválido %s',
    (value) => {
      expect(() => parseTime(value)).toThrow(RangeError);
    },
  );

  it('valida datas de calendário', () => {
    expect(isValidDate('2026-02-28')).toBe(true);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('10/03/2026')).toBe(false);
  });

  it('calcula dia da semana e converte entre fusos', () => {
    expect(weekdayOf('2026-03-08')).toBe(0);
    expect(weekdayOf('2026-03-14')).toBe(6);
    expect(
      zonedDateTime('2026-03-10', 23 * 60, 'America/Sao_Paulo').toISOString(),
    ).toBe('2026-03-11T02:00:00.000Z');
    expect(
      zonedDateTime('2026-07-01', 9 * 60, 'Europe/Lisbon').toISOString(),
    ).toBe('2026-07-01T08:00:00.000Z');
    expect(
      localDateOf(new Date('2026-03-11T02:00:00Z'), 'America/Sao_Paulo'),
    ).toBe('2026-03-10');
  });
});

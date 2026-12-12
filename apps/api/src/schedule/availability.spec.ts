import {
  computeAvailableSlots,
  hasOverlappingIntervals,
  overlaps,
} from './availability.js';

const TZ = 'America/Sao_Paulo';
// Terça-feira, 10/03/2026. Brasília = UTC-3 (sem horário de verão desde 2019).
const DATE = '2026-03-10';
const EARLY_MORNING = new Date('2026-03-10T09:00:00Z'); // 06:00 em Brasília

const hhmm = (slots: Date[]) =>
  slots.map((slot) =>
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: TZ,
      hour: '2-digit',
      minute: '2-digit',
    }).format(slot),
  );

describe('computeAvailableSlots', () => {
  const morning = { weekday: 2, startMinute: 9 * 60, endMinute: 12 * 60 };
  const afternoon = { weekday: 2, startMinute: 13 * 60, endMinute: 15 * 60 };

  it('gera a grade respeitando a duração do serviço dentro do expediente', () => {
    const slots = computeAvailableSlots({
      date: DATE,
      timezone: TZ,
      workingHours: [morning],
      durationMinutes: 60,
      busy: [],
      now: EARLY_MORNING,
      stepMinutes: 30,
    });

    // 11:30 não aparece porque o atendimento terminaria às 12:30, depois do expediente.
    expect(hhmm(slots)).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
  });

  it('converte o horário local do negócio para UTC corretamente', () => {
    const [first] = computeAvailableSlots({
      date: DATE,
      timezone: TZ,
      workingHours: [morning],
      durationMinutes: 30,
      busy: [],
      now: EARLY_MORNING,
    });

    expect(first.toISOString()).toBe('2026-03-10T12:00:00.000Z');
  });

  it('respeita pausas entre intervalos (almoço) e os ordena', () => {
    const slots = computeAvailableSlots({
      date: DATE,
      timezone: TZ,
      workingHours: [afternoon, morning],
      durationMinutes: 60,
      busy: [],
      now: EARLY_MORNING,
      stepMinutes: 60,
    });

    expect(hhmm(slots)).toEqual(['09:00', '10:00', '11:00', '13:00', '14:00']);
  });

  it('remove horários que conflitam com agendamentos, aceitando encostar nas bordas', () => {
    const slots = computeAvailableSlots({
      date: DATE,
      timezone: TZ,
      workingHours: [morning],
      durationMinutes: 30,
      busy: [
        {
          startsAt: new Date('2026-03-10T13:00:00Z'),
          endsAt: new Date('2026-03-10T13:45:00Z'),
        },
      ], // 10:00-10:45
      now: EARLY_MORNING,
      stepMinutes: 15,
    });

    const times = hhmm(slots);
    expect(times).toContain('09:30'); // termina 10:00, encosta no início do ocupado
    expect(times).not.toContain('09:45'); // 09:45-10:15 conflita
    expect(times).not.toContain('10:30'); // 10:30-11:00 conflita
    expect(times).toContain('10:45'); // começa quando o ocupado termina
  });

  it('não oferece horários no passado nem dentro da antecedência mínima', () => {
    const slots = computeAvailableSlots({
      date: DATE,
      timezone: TZ,
      workingHours: [morning],
      durationMinutes: 30,
      busy: [],
      now: new Date('2026-03-10T13:10:00Z'), // 10:10 em Brasília
      stepMinutes: 30,
      minNoticeMinutes: 60,
    });

    expect(hhmm(slots)[0]).toBe('11:30');
  });

  it('retorna vazio em dia sem expediente', () => {
    const slots = computeAvailableSlots({
      date: '2026-03-08', // domingo
      timezone: TZ,
      workingHours: [morning],
      durationMinutes: 30,
      busy: [],
      now: EARLY_MORNING,
    });

    expect(slots).toEqual([]);
  });

  it('usa grade de 15 minutos por padrão', () => {
    const slots = computeAvailableSlots({
      date: DATE,
      timezone: TZ,
      workingHours: [{ weekday: 2, startMinute: 540, endMinute: 600 }],
      durationMinutes: 30,
      busy: [],
      now: EARLY_MORNING,
    });

    expect(hhmm(slots)).toEqual(['09:00', '09:15', '09:30']);
  });
});

describe('overlaps', () => {
  const busy = {
    startsAt: new Date('2026-01-01T10:00:00Z'),
    endsAt: new Date('2026-01-01T11:00:00Z'),
  };

  it.each([
    ['09:00', '10:00', false],
    ['09:30', '10:30', true],
    ['10:15', '10:45', true],
    ['10:30', '11:30', true],
    ['11:00', '12:00', false],
    ['09:00', '12:00', true],
  ])('%s-%s sobrepõe 10:00-11:00? %s', (start, end, expected) => {
    expect(
      overlaps(
        new Date(`2026-01-01T${start}:00Z`),
        new Date(`2026-01-01T${end}:00Z`),
        busy,
      ),
    ).toBe(expected);
  });
});

describe('hasOverlappingIntervals', () => {
  it('detecta sobreposição apenas dentro do mesmo dia', () => {
    expect(
      hasOverlappingIntervals([
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 1, startMinute: 700, endMinute: 900 },
      ]),
    ).toBe(true);
    expect(
      hasOverlappingIntervals([
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 1, startMinute: 720, endMinute: 900 },
        { weekday: 2, startMinute: 600, endMinute: 700 },
      ]),
    ).toBe(false);
  });
});

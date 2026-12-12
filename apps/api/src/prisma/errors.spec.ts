import {
  EXCLUSION_VIOLATION,
  hasPostgresCode,
  isUniqueViolation,
} from './errors.js';

/** Formato real do erro do Prisma 7 + @prisma/adapter-pg ao violar a constraint de exclusão. */
const exclusionError = Object.assign(
  new Error('Invalid prisma.appointment.create() invocation'),
  {
    name: 'PrismaClientKnownRequestError',
    code: 'P2039',
    meta: {
      modelName: 'Appointment',
      driverAdapterError: {
        name: 'DriverAdapterError',
        cause: {
          originalCode: '23P01',
          kind: 'postgres',
          message:
            'conflicting key value violates exclusion constraint "appointments_no_overlap"',
        },
      },
    },
  },
);

describe('hasPostgresCode', () => {
  it('encontra o SQLSTATE aninhado no erro do driver adapter', () => {
    expect(hasPostgresCode(exclusionError, EXCLUSION_VIOLATION)).toBe(true);
    expect(hasPostgresCode(exclusionError, '23505')).toBe(false);
  });

  it('lida com valores que não são objetos e com referências circulares', () => {
    expect(hasPostgresCode(null, EXCLUSION_VIOLATION)).toBe(false);
    expect(hasPostgresCode('erro', EXCLUSION_VIOLATION)).toBe(false);
    const circular: Record<string, unknown> = {};
    circular.cause = circular;
    expect(hasPostgresCode(circular, EXCLUSION_VIOLATION)).toBe(false);
  });
});

describe('isUniqueViolation', () => {
  it('reconhece P2002 do Prisma e 23505 do PostgreSQL', () => {
    expect(isUniqueViolation({ code: 'P2002' })).toBe(true);
    expect(
      isUniqueViolation({
        code: 'P2039',
        meta: { driverAdapterError: { cause: { originalCode: '23505' } } },
      }),
    ).toBe(true);
    expect(isUniqueViolation(exclusionError)).toBe(false);
    expect(isUniqueViolation(undefined)).toBe(false);
  });
});

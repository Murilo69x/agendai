/** Abstração de relógio: permite controlar "agora" nos testes sem mocks globais. */
export abstract class Clock {
  abstract now(): Date;
}

export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

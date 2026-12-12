import { formatDuration, formatPhone, formatPrice, nextDays, toIsoDate } from './format'

describe('format', () => {
  it('formata preço em reais', () => {
    expect(formatPrice(4500)).toMatch(/R\$\s?45,00/)
  })

  it.each([
    [20, '20 min'],
    [60, '1h'],
    [90, '1h30'],
    [125, '2h05'],
  ])('formata duração %i -> %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected)
  })

  it('aplica máscara de telefone progressivamente', () => {
    expect(formatPhone('')).toBe('')
    expect(formatPhone('11')).toBe('(11')
    expect(formatPhone('1198')).toBe('(11) 98')
    expect(formatPhone('1133334444')).toBe('(11) 3333-4444')
    expect(formatPhone('11987654321')).toBe('(11) 98765-4321')
    expect(formatPhone('11987654321999')).toBe('(11) 98765-4321')
  })

  it('gera datas locais consecutivas sem pular dia na virada do mês', () => {
    const days = nextDays(3, new Date(2026, 0, 30, 23, 30)).map(toIsoDate)
    expect(days).toEqual(['2026-01-30', '2026-01-31', '2026-02-01'])
  })
})

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, renderApp } from '../test/render'

const business = {
  name: 'Barbearia do Zé',
  slug: 'barbearia-do-ze',
  timezone: 'America/Sao_Paulo',
  services: [
    { id: 'svc-1', name: 'Corte', durationMinutes: 30, priceInCents: 4500 },
    { id: 'svc-2', name: 'Barba', durationMinutes: 20, priceInCents: 3000 },
  ],
}

const slots = [
  { startsAt: '2030-01-08T12:00:00.000Z', time: '09:00' },
  { startsAt: '2030-01-08T12:30:00.000Z', time: '09:30' },
]

const publicBusiness = (url: URL) =>
  url.pathname === '/api/public/businesses/barbearia-do-ze' ? { body: business } : undefined
const availability = (url: URL) =>
  url.pathname.endsWith('/availability')
    ? { body: { date: '2030-01-08', timezone: business.timezone, slots } }
    : undefined

describe('BookingPage', () => {
  it('conduz o cliente do serviço até a confirmação', async () => {
    const user = userEvent.setup()
    const fetchMock = mockApi(publicBusiness, availability, (url, init) =>
      init?.method === 'POST' && url.pathname.endsWith('/appointments')
        ? { status: 201, body: { id: 'apt-1', startsAt: slots[1].startsAt } }
        : undefined,
    )
    renderApp('/barbearia-do-ze')

    expect(await screen.findByRole('heading', { name: 'Barbearia do Zé' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '3. Horário' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Corte/ }))
    expect(screen.getByRole('button', { name: /Corte/ })).toHaveAttribute('aria-pressed', 'true')

    await user.click(await screen.findByRole('button', { name: '09:30' }))
    await user.type(screen.getByLabelText('Nome'), 'Ana Paula')
    await user.type(screen.getByLabelText('Celular (WhatsApp)'), '11987654321')
    expect(screen.getByLabelText('Celular (WhatsApp)')).toHaveValue('(11) 98765-4321')

    await user.click(screen.getByRole('button', { name: 'Confirmar 09:30' }))

    expect(await screen.findByRole('heading', { name: 'Agendamento confirmado!' })).toBeInTheDocument()
    const [, request] = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(request?.body))).toEqual({
      serviceId: 'svc-1',
      startsAt: slots[1].startsAt,
      customerName: 'Ana Paula',
      customerPhone: '11987654321',
    })
  })

  it('quando o horário é tomado por outra pessoa, avisa e recarrega a grade', async () => {
    const user = userEvent.setup()
    const fetchMock = mockApi(publicBusiness, availability, (url, init) =>
      init?.method === 'POST' && url.pathname.endsWith('/appointments')
        ? { status: 409, body: { message: 'Este horário acabou de ser reservado por outra pessoa. Escolha outro.' } }
        : undefined,
    )
    renderApp('/barbearia-do-ze')

    await user.click(await screen.findByRole('button', { name: /Barba/ }))
    await user.click(await screen.findByRole('button', { name: '09:00' }))
    await user.type(screen.getByLabelText('Nome'), 'Bruno')
    await user.type(screen.getByLabelText('Celular (WhatsApp)'), '11912345678')
    await user.click(screen.getByRole('button', { name: 'Confirmar 09:00' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('acabou de ser reservado')
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    const availabilityCalls = fetchMock.mock.calls.filter(([input]) => String(input).includes('/availability'))
    expect(availabilityCalls.length).toBeGreaterThanOrEqual(2)
  })

  it('mostra aviso quando não há horários no dia', async () => {
    const user = userEvent.setup()
    mockApi(publicBusiness, (url) =>
      url.pathname.endsWith('/availability')
        ? { body: { date: '2030-01-08', timezone: business.timezone, slots: [] } }
        : undefined,
    )
    renderApp('/barbearia-do-ze')

    await user.click(await screen.findByRole('button', { name: /Corte/ }))
    expect(await screen.findByText(/Sem horários livres/)).toBeInTheDocument()
    const dates = screen.getByRole('heading', { name: '2. Dia' }).parentElement!
    expect(within(dates).getAllByRole('button')).toHaveLength(14)
  })

  it('exibe mensagem amigável para link inexistente', async () => {
    mockApi((url) => (url.pathname.includes('/public/') ? { status: 404, body: { message: 'Not found' } } : undefined))
    renderApp('/nao-existe')

    expect(await screen.findByRole('alert')).toHaveTextContent('Estabelecimento não encontrado')
  })
})

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mockApi, renderApp } from '../test/render'

const me = {
  id: 'u1',
  name: 'Zé',
  email: 'ze@teste.com',
  business: { id: 'b1', name: 'Barbearia do Zé', slug: 'barbearia-do-ze', timezone: 'America/Sao_Paulo' },
}

describe('Autenticação', () => {
  it('login inválido mostra a mensagem da API e mantém o usuário na página', async () => {
    const user = userEvent.setup()
    mockApi((url) =>
      url.pathname === '/api/auth/login' ? { status: 401, body: { message: 'E-mail ou senha inválidos' } } : undefined,
    )
    const { router } = renderApp('/entrar')

    await user.type(await screen.findByLabelText('E-mail'), 'ze@teste.com')
    await user.type(screen.getByLabelText('Senha'), 'errada123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha inválidos')
    expect(router.state.location.pathname).toBe('/entrar')
  })

  it('login válido guarda o token e abre o painel', async () => {
    const user = userEvent.setup()
    const fetchMock = mockApi(
      (url) =>
        url.pathname === '/api/auth/login'
          ? { body: { accessToken: 'jwt-123', user: me, business: me.business } }
          : undefined,
      (url) => (url.pathname === '/api/auth/me' ? { body: me } : undefined),
      (url) => (url.pathname === '/api/appointments' ? { body: [] } : undefined),
    )
    const { router } = renderApp('/entrar')

    await user.type(await screen.findByLabelText('E-mail'), 'ze@teste.com')
    await user.type(screen.getByLabelText('Senha'), 'senhaForte123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Barbearia do Zé' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/painel')
    expect(localStorage.getItem('agendai.token')).toBe('jwt-123')
    const meCall = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/auth/me'))!
    expect(new Headers(meCall[1]?.headers).get('Authorization')).toBe('Bearer jwt-123')
    expect(await screen.findByText('Nenhum agendamento neste dia.')).toBeInTheDocument()
  })

  it('cadastro sugere o endereço a partir do nome do negócio', async () => {
    const user = userEvent.setup()
    mockApi()
    renderApp('/cadastro')

    await user.type(await screen.findByLabelText('Nome do negócio'), 'Salão da Conceição')
    expect(screen.getByLabelText('Endereço da sua página')).toHaveValue('salao-da-conceicao')
  })

  it('painel sem token redireciona para o login', async () => {
    mockApi()
    const { router } = renderApp('/painel')
    expect(await screen.findByRole('heading', { name: 'Entrar no painel' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/entrar')
  })
})

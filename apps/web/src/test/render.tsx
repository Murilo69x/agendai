import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '../routes'
import { AuthProvider } from '../lib/auth'

/** Renderiza a aplicação real (rotas incluídas) em memória, começando na URL informada. */
export function renderApp(url: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  )
  return { router }
}

type Handler = (url: URL, init?: RequestInit) => { status?: number; body?: unknown } | undefined

/** Substitui fetch por um "servidor" em memória: cada handler decide se responde à requisição. */
export function mockApi(...handlers: Handler[]) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost')
    for (const handler of handlers) {
      const result = handler(url, init)
      if (result) {
        return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
          status: result.status ?? 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
    }
    return new Response(JSON.stringify({ message: `Sem mock para ${init?.method ?? 'GET'} ${url.pathname}` }), {
      status: 500,
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'
const TOKEN_KEY = 'agendai.token'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

/** Cliente HTTP mínimo: injeta o token, serializa JSON e converte erros da API em ApiError legível. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = tokenStorage.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.json !== undefined) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers,
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  })

  if (response.status === 204) return undefined as T
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const message = Array.isArray(body?.message) ? body.message.join('. ') : body?.message
    throw new ApiError(response.status, message ?? 'Não foi possível completar a operação.')
  }
  return body as T
}

// ---- Tipos compartilhados com a API ----

export interface ServiceItem {
  id: string
  name: string
  durationMinutes: number
  priceInCents: number
  active?: boolean
}

export interface PublicBusiness {
  name: string
  slug: string
  timezone: string
  services: ServiceItem[]
}

export interface Slot {
  startsAt: string
  time: string
}

export interface Availability {
  date: string
  timezone: string
  slots: Slot[]
}

export interface Appointment {
  id: string
  startsAt: string
  endsAt: string
  status: 'CONFIRMED' | 'CANCELLED'
  customerName: string
  customerPhone: string
  service: { id: string; name: string; priceInCents: number }
}

export interface WorkingInterval {
  weekday: number
  start: string
  end: string
}

export interface AuthResponse {
  accessToken: string
  user: { id: string; name: string; email: string }
  business: { id: string; name: string; slug: string }
}

export interface Me {
  id: string
  name: string
  email: string
  business: { id: string; name: string; slug: string; timezone: string }
}

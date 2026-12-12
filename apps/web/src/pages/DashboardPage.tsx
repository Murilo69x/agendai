import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { Alert, Button, Card, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Logo'
import { ApiError, api, type Appointment, type Me, type ServiceItem, type WorkingInterval } from '../lib/api'
import { useAuth } from '../lib/auth-context'
import { WEEKDAYS, formatDuration, formatPhone, formatPrice, formatTimeIn, toIsoDate } from '../lib/format'

type Tab = 'agenda' | 'services' | 'hours'

const tabs: { id: Tab; label: string }[] = [
  { id: 'agenda', label: 'Agenda' },
  { id: 'services', label: 'Serviços' },
  { id: 'hours', label: 'Expediente' },
]

export function DashboardPage() {
  const { token, signOut } = useAuth()
  const [tab, setTab] = useState<Tab>('agenda')
  const me = useQuery({ queryKey: ['me'], queryFn: () => api<Me>('/auth/me'), enabled: Boolean(token) })

  // Token expirado ou inválido: volta para o login.
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) signOut()
  }, [me.error, signOut])

  if (!token) return <Navigate to="/entrar" replace />
  if (me.isPending)
    return (
      <div className="p-8">
        <Spinner />
      </div>
    )
  if (me.isError)
    return (
      <div className="p-8">
        <Alert>{me.error.message}</Alert>
      </div>
    )

  const { business } = me.data
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <Logo />
          <div className="flex items-center gap-3 text-sm">
            <Link to={`/${business.slug}`} className="font-medium text-brand-600 hover:underline" target="_blank">
              Ver minha página ↗
            </Link>
            <Button variant="ghost" onClick={signOut}>
              Sair
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="text-2xl font-bold">{business.name}</h1>
        <nav className="mt-6 flex gap-1 border-b border-slate-200" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
                tab === t.id
                  ? 'border-brand-600 text-brand-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="mt-6" role="tabpanel">
          {tab === 'agenda' && <AgendaTab timezone={business.timezone} />}
          {tab === 'services' && <ServicesTab />}
          {tab === 'hours' && <HoursTab />}
        </div>
      </main>
    </div>
  )
}

function AgendaTab({ timezone }: { timezone: string }) {
  const queryClient = useQueryClient()
  const [date, setDate] = useState(() => toIsoDate(new Date()))
  const agenda = useQuery({
    queryKey: ['agenda', date],
    queryFn: () => api<Appointment[]>(`/appointments?date=${date}`),
  })
  const cancel = useMutation({
    mutationFn: (id: string) => api(`/appointments/${id}/cancel`, { method: 'PATCH' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agenda', date] }),
  })

  const confirmed = agenda.data?.filter((a) => a.status === 'CONFIRMED') ?? []
  const revenue = confirmed.reduce((sum, a) => sum + a.service.priceInCents, 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-48">
          <Field id="agenda-date" label="Dia" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {agenda.data && (
          <p className="text-sm text-slate-600">
            <strong>{confirmed.length}</strong> atendimento(s) · previsão de <strong>{formatPrice(revenue)}</strong>
          </p>
        )}
      </div>
      {agenda.isPending && <Spinner />}
      {agenda.isError && <Alert>{agenda.error.message}</Alert>}
      {agenda.data?.length === 0 && <Alert tone="info">Nenhum agendamento neste dia.</Alert>}
      <ul className="space-y-2">
        {agenda.data?.map((a) => (
          <li key={a.id}>
            <Card
              className={`flex items-center justify-between gap-4 !p-4 ${a.status === 'CANCELLED' ? 'opacity-50' : ''}`}
            >
              <div className="flex items-center gap-4">
                <span className="w-14 text-lg font-semibold tabular-nums">{formatTimeIn(a.startsAt, timezone)}</span>
                <div>
                  <p className="font-medium">{a.customerName}</p>
                  <p className="text-sm text-slate-500">
                    {a.service.name} · {formatPhone(a.customerPhone)}
                    {a.status === 'CANCELLED' && ' · cancelado'}
                  </p>
                </div>
              </div>
              {a.status === 'CONFIRMED' && (
                <Button
                  variant="danger"
                  disabled={cancel.isPending}
                  onClick={() => {
                    if (confirm(`Cancelar o horário de ${a.customerName}?`)) cancel.mutate(a.id)
                  }}
                >
                  Cancelar
                </Button>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ServicesTab() {
  const queryClient = useQueryClient()
  const [form, setForm] = useState({ name: '', duration: '30', price: '' })
  const services = useQuery({ queryKey: ['services'], queryFn: () => api<ServiceItem[]>('/services') })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['services'] })

  const create = useMutation({
    mutationFn: () =>
      api('/services', {
        method: 'POST',
        json: {
          name: form.name,
          durationMinutes: Number(form.duration),
          priceInCents: Math.round(Number(form.price.replace(',', '.')) * 100),
        },
      }),
    onSuccess: () => {
      setForm({ name: '', duration: '30', price: '' })
      void refresh()
    },
  })
  const toggle = useMutation({
    mutationFn: (s: ServiceItem) => api(`/services/${s.id}`, { method: 'PATCH', json: { active: !s.active } }),
    onSuccess: refresh,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_280px]">
      <ul className="space-y-2">
        {services.isPending && <Spinner />}
        {services.data?.length === 0 && <Alert tone="info">Cadastre o primeiro serviço ao lado.</Alert>}
        {services.data?.map((s) => (
          <li key={s.id}>
            <Card className={`flex items-center justify-between !p-4 ${s.active ? '' : 'opacity-60'}`}>
              <div>
                <p className="font-medium">{s.name}</p>
                <p className="text-sm text-slate-500">
                  {formatDuration(s.durationMinutes)} · {formatPrice(s.priceInCents)}
                  {!s.active && ' · inativo'}
                </p>
              </div>
              <Button variant="secondary" onClick={() => toggle.mutate(s)} disabled={toggle.isPending}>
                {s.active ? 'Desativar' : 'Reativar'}
              </Button>
            </Card>
          </li>
        ))}
      </ul>
      <Card>
        <form onSubmit={submit} className="space-y-3">
          <h2 className="font-semibold">Novo serviço</h2>
          <Field
            id="svc-name"
            label="Nome"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            minLength={2}
          />
          <Field
            id="svc-duration"
            label="Duração (min)"
            type="number"
            min={5}
            max={480}
            step={5}
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
            required
          />
          <Field
            id="svc-price"
            label="Preço (R$)"
            inputMode="decimal"
            placeholder="45,00"
            pattern="\d+([.,]\d{1,2})?"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            required
          />
          {create.isError && <Alert>{create.error.message}</Alert>}
          <Button type="submit" className="w-full" disabled={create.isPending}>
            Adicionar
          </Button>
        </form>
      </Card>
    </div>
  )
}

function HoursTab() {
  const queryClient = useQueryClient()
  const hours = useQuery({ queryKey: ['working-hours'], queryFn: () => api<WorkingInterval[]>('/working-hours') })
  const [draft, setDraft] = useState<WorkingInterval[]>()
  const intervals = draft ?? hours.data ?? []

  const save = useMutation({
    mutationFn: () => api<WorkingInterval[]>('/working-hours', { method: 'PUT', json: { intervals } }),
    onSuccess: (data) => {
      queryClient.setQueryData(['working-hours'], data)
      setDraft(undefined)
    },
  })

  const edit = (next: WorkingInterval[]) => setDraft(next)

  if (hours.isPending) return <Spinner />

  return (
    <Card className="space-y-4">
      <p className="text-sm text-slate-600">
        Adicione mais de um intervalo no mesmo dia para criar pausas (ex.: almoço).
      </p>
      {WEEKDAYS.map((label, weekday) => {
        const dayIntervals = intervals
          .map((interval, index) => ({ interval, index }))
          .filter(({ interval }) => interval.weekday === weekday)
        return (
          <div key={weekday} className="flex flex-wrap items-center gap-3 border-b border-slate-100 pb-3 last:border-0">
            <span className="w-20 text-sm font-medium">{label}</span>
            {dayIntervals.length === 0 && <span className="text-sm text-slate-400">Fechado</span>}
            {dayIntervals.map(({ interval, index }) => (
              <span key={index} className="flex items-center gap-1 text-sm">
                <input
                  aria-label={`${label} início`}
                  type="time"
                  value={interval.start}
                  className="rounded-md px-2 py-1 ring-1 ring-slate-300"
                  onChange={(e) =>
                    edit(intervals.map((it, i) => (i === index ? { ...it, start: e.target.value } : it)))
                  }
                />
                –
                <input
                  aria-label={`${label} fim`}
                  type="time"
                  value={interval.end}
                  className="rounded-md px-2 py-1 ring-1 ring-slate-300"
                  onChange={(e) => edit(intervals.map((it, i) => (i === index ? { ...it, end: e.target.value } : it)))}
                />
                <button
                  type="button"
                  aria-label={`Remover intervalo de ${label}`}
                  className="px-1 text-slate-400 hover:text-red-600"
                  onClick={() => edit(intervals.filter((_, i) => i !== index))}
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              className="text-sm font-medium text-brand-600 hover:underline"
              onClick={() => edit([...intervals, { weekday, start: '09:00', end: '18:00' }])}
            >
              + intervalo
            </button>
          </div>
        )
      })}
      {save.isError && <Alert>{save.error.message}</Alert>}
      {save.isSuccess && !draft && <Alert tone="success">Expediente salvo.</Alert>}
      <div className="flex gap-2">
        <Button onClick={() => save.mutate()} disabled={!draft || save.isPending}>
          Salvar expediente
        </Button>
        {draft && (
          <Button variant="ghost" onClick={() => setDraft(undefined)}>
            Descartar
          </Button>
        )}
      </div>
    </Card>
  )
}

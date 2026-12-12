import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { Alert, Button, Card, Choice, Field, Spinner } from '../components/ui'
import { Logo } from '../components/Logo'
import { ApiError, api, type Availability, type PublicBusiness, type Slot } from '../lib/api'
import { formatDuration, formatLongDate, formatPhone, formatPrice, nextDays, toIsoDate } from '../lib/format'

interface Booked {
  id: string
  startsAt: string
}

const DAYS_SHOWN = 14
const weekdayShort = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })

export function BookingPage() {
  const { slug = '' } = useParams()
  const queryClient = useQueryClient()
  const [serviceId, setServiceId] = useState<string>()
  const [date, setDate] = useState(() => toIsoDate(new Date()))
  const [slot, setSlot] = useState<Slot>()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [booked, setBooked] = useState<Booked>()

  const business = useQuery({
    queryKey: ['public-business', slug],
    queryFn: () => api<PublicBusiness>(`/public/businesses/${slug}`),
  })

  const availability = useQuery({
    queryKey: ['availability', slug, serviceId, date],
    queryFn: () => api<Availability>(`/public/businesses/${slug}/availability?serviceId=${serviceId}&date=${date}`),
    enabled: Boolean(serviceId),
  })

  const book = useMutation({
    mutationFn: () =>
      api<Booked>(`/public/businesses/${slug}/appointments`, {
        method: 'POST',
        json: { serviceId, startsAt: slot?.startsAt, customerName: name, customerPhone: phone },
      }),
    onSuccess: setBooked,
    onError: (error) => {
      // Alguém reservou antes: atualiza a grade para o cliente escolher outro horário.
      if (error instanceof ApiError && error.status === 409) {
        setSlot(undefined)
        void queryClient.invalidateQueries({ queryKey: ['availability', slug, serviceId, date] })
      }
    },
  })

  if (business.isPending)
    return (
      <Centered>
        <Spinner />
      </Centered>
    )
  if (business.isError) {
    return (
      <Centered>
        <Alert>
          {business.error instanceof ApiError && business.error.status === 404
            ? 'Estabelecimento não encontrado. Confira o link.'
            : 'Não foi possível carregar a página. Tente novamente.'}
        </Alert>
      </Centered>
    )
  }

  const { timezone, services } = business.data
  const service = services.find((s) => s.id === serviceId)

  if (booked && service) {
    return (
      <Centered>
        <Card className="text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-emerald-100 text-2xl" aria-hidden>
            ✓
          </div>
          <h1 className="mt-4 text-xl font-bold">Agendamento confirmado!</h1>
          <p className="mt-2 text-slate-600">
            {service.name} em <strong>{business.data.name}</strong>
            <br />
            {formatLongDate(booked.startsAt, timezone)} às {slot?.time}
          </p>
        </Card>
      </Centered>
    )
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    book.mutate()
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Logo />
      <h1 className="mt-6 text-2xl font-bold">{business.data.name}</h1>
      <p className="text-slate-600">Escolha o serviço, o dia e o horário.</p>

      <section className="mt-8" aria-labelledby="step-service">
        <h2 id="step-service" className="mb-3 font-semibold">
          1. Serviço
        </h2>
        {services.length === 0 && <Alert tone="info">Nenhum serviço disponível no momento.</Alert>}
        <div className="grid gap-2 sm:grid-cols-2">
          {services.map((s) => (
            <Choice
              key={s.id}
              selected={s.id === serviceId}
              onClick={() => {
                setServiceId(s.id)
                setSlot(undefined)
              }}
              className="flex justify-between p-4 text-left"
            >
              <span className="font-medium">{s.name}</span>
              <span className="text-xs opacity-80">
                {formatDuration(s.durationMinutes)} · {formatPrice(s.priceInCents)}
              </span>
            </Choice>
          ))}
        </div>
      </section>

      {service && (
        <section className="mt-8" aria-labelledby="step-date">
          <h2 id="step-date" className="mb-3 font-semibold">
            2. Dia
          </h2>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {nextDays(DAYS_SHOWN).map((day) => {
              const iso = toIsoDate(day)
              return (
                <Choice
                  key={iso}
                  selected={iso === date}
                  onClick={() => {
                    setDate(iso)
                    setSlot(undefined)
                  }}
                  aria-label={day.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
                  className="flex min-w-16 flex-col items-center"
                >
                  <span className="text-xs capitalize opacity-80">{weekdayShort.format(day).replace('.', '')}</span>
                  <span className="text-lg font-semibold">{day.getDate()}</span>
                </Choice>
              )
            })}
          </div>
        </section>
      )}

      {service && (
        <section className="mt-8" aria-labelledby="step-time">
          <h2 id="step-time" className="mb-3 font-semibold">
            3. Horário
          </h2>
          {book.isError && !slot && (
            <div className="mb-3">
              <Alert>{book.error.message}</Alert>
            </div>
          )}
          {availability.isPending && <Spinner label="Buscando horários" />}
          {availability.isError && <Alert>{availability.error.message}</Alert>}
          {availability.data?.slots.length === 0 && (
            <Alert tone="info">Sem horários livres neste dia. Tente outra data.</Alert>
          )}
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {availability.data?.slots.map((s) => (
              <Choice
                key={s.startsAt}
                selected={s.startsAt === slot?.startsAt}
                onClick={() => {
                  book.reset()
                  setSlot(s)
                }}
              >
                {s.time}
              </Choice>
            ))}
          </div>
        </section>
      )}

      {slot && (
        <Card className="mt-8">
          <form onSubmit={submit} className="space-y-4" aria-labelledby="step-details">
            <h2 id="step-details" className="font-semibold">
              4. Seus dados
            </h2>
            <Field
              id="name"
              label="Nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              autoComplete="name"
            />
            <Field
              id="phone"
              label="Celular (WhatsApp)"
              value={formatPhone(phone)}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              inputMode="tel"
              placeholder="(11) 98765-4321"
              required
              autoComplete="tel"
            />
            {book.isError && <Alert>{book.error.message}</Alert>}
            <Button type="submit" className="w-full" disabled={book.isPending}>
              {book.isPending ? 'Confirmando…' : `Confirmar ${slot.time}`}
            </Button>
          </form>
        </Card>
      )}
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto grid min-h-screen max-w-md place-items-center px-4">{children}</div>
}

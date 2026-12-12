import { Link } from 'react-router'
import { Logo } from '../components/Logo'

const features = [
  ['Link próprio de agendamento', 'Seus clientes escolhem serviço, dia e horário sem precisar te chamar no WhatsApp.'],
  ['Sem horário duplicado', 'Duas pessoas nunca reservam o mesmo horário, mesmo clicando ao mesmo tempo.'],
  ['Agenda do dia no painel', 'Veja quem vem hoje, cancele quando precisar e o horário volta a ficar livre.'],
]

export function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <Logo />
        <Link to="/entrar" className="text-sm font-semibold text-slate-700 hover:text-brand-600">
          Entrar
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-6 pb-24 pt-12">
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          Agenda online para o seu negócio, pronta em 2 minutos.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-slate-600">
          Para barbearias, salões, estúdios e consultórios que ainda marcam horário no papel ou no WhatsApp.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/cadastro"
            className="rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Criar minha agenda grátis
          </Link>
          <Link
            to="/barbearia-demo"
            className="rounded-lg bg-white px-5 py-3 text-sm font-semibold ring-1 ring-slate-300 hover:bg-slate-50"
          >
            Ver demonstração
          </Link>
        </div>
        <ul className="mt-20 grid gap-6 sm:grid-cols-3">
          {features.map(([title, text]) => (
            <li key={title} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-slate-600">{text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}

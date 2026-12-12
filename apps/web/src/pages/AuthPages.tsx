import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Alert, Button, Card, Field } from '../components/ui'
import { Logo } from '../components/Logo'
import { api, type AuthResponse } from '../lib/api'
import { useAuth } from '../lib/auth-context'

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

function AuthLayout({
  title,
  children,
  footer,
}: {
  title: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <Logo />
      <Card className="mt-6">
        <h1 className="mb-6 text-xl font-bold">{title}</h1>
        {children}
      </Card>
      <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
    </div>
  )
}

export function LoginPage() {
  const { token, signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const login = useMutation({
    mutationFn: () => api<AuthResponse>('/auth/login', { method: 'POST', json: { email, password } }),
    onSuccess: (data) => {
      signIn(data.accessToken)
      void navigate('/painel')
    },
  })

  if (token) return <Navigate to="/painel" replace />

  function submit(event: FormEvent) {
    event.preventDefault()
    login.mutate()
  }

  return (
    <AuthLayout
      title="Entrar no painel"
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link className="font-semibold text-brand-600" to="/cadastro">
            Cadastre-se
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field
          id="email"
          label="E-mail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
        <Field
          id="password"
          label="Senha"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />
        {login.isError && <Alert>{login.error.message}</Alert>}
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Entrando…' : 'Entrar'}
        </Button>
        <p className="text-center text-xs text-slate-500">Demo: demo@agendai.dev / demo12345</p>
      </form>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const { token, signIn } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ businessName: '', slug: '', name: '', email: '', password: '' })
  const [slugEdited, setSlugEdited] = useState(false)

  const register = useMutation({
    mutationFn: () => api<AuthResponse>('/auth/register', { method: 'POST', json: form }),
    onSuccess: (data) => {
      signIn(data.accessToken)
      void navigate('/painel')
    },
  })

  if (token) return <Navigate to="/painel" replace />

  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value
    setForm((current) => ({
      ...current,
      [field]: value,
      // Sugere o endereço a partir do nome do negócio até o usuário editá-lo manualmente.
      ...(field === 'businessName' && !slugEdited ? { slug: slugify(value) } : {}),
    }))
    if (field === 'slug') setSlugEdited(true)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    register.mutate()
  }

  return (
    <AuthLayout
      title="Crie a agenda do seu negócio"
      footer={
        <>
          Já tem conta?{' '}
          <Link className="font-semibold text-brand-600" to="/entrar">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field
          id="businessName"
          label="Nome do negócio"
          value={form.businessName}
          onChange={update('businessName')}
          required
          minLength={2}
        />
        <Field
          id="slug"
          label="Endereço da sua página"
          value={form.slug}
          onChange={update('slug')}
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          hint={`agendai.app/${form.slug || 'seu-negocio'}`}
        />
        <Field
          id="name"
          label="Seu nome"
          value={form.name}
          onChange={update('name')}
          required
          minLength={2}
          autoComplete="name"
        />
        <Field
          id="reg-email"
          label="E-mail"
          type="email"
          value={form.email}
          onChange={update('email')}
          required
          autoComplete="email"
        />
        <Field
          id="reg-password"
          label="Senha"
          type="password"
          value={form.password}
          onChange={update('password')}
          required
          minLength={8}
          hint="Mínimo de 8 caracteres"
          autoComplete="new-password"
        />
        {register.isError && <Alert>{register.error.message}</Alert>}
        <Button type="submit" className="w-full" disabled={register.isPending}>
          {register.isPending ? 'Criando…' : 'Criar conta'}
        </Button>
      </form>
    </AuthLayout>
  )
}

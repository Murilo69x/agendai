import type { RouteObject } from 'react-router'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import { BookingPage } from './pages/BookingPage'
import { DashboardPage } from './pages/DashboardPage'
import { HomePage } from './pages/HomePage'

export const routes: RouteObject[] = [
  { path: '/', element: <HomePage /> },
  { path: '/entrar', element: <LoginPage /> },
  { path: '/cadastro', element: <RegisterPage /> },
  { path: '/painel', element: <DashboardPage /> },
  { path: '/:slug', element: <BookingPage /> },
]

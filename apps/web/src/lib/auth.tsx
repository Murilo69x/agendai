import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { tokenStorage } from './api'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() => tokenStorage.get())

  const signIn = useCallback((value: string) => {
    tokenStorage.set(value)
    setToken(value)
  }, [])

  const signOut = useCallback(() => {
    tokenStorage.clear()
    setToken(null)
  }, [])

  const value = useMemo(() => ({ token, signIn, signOut }), [token, signIn, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

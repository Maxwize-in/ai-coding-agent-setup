import { createContext, useContext, useState, type ReactNode } from 'react'

// Demo-only sign-in. There is no backend; the session lives in sessionStorage.
export const DEMO_EMAIL = 'demo@ironpulse.test'
export const DEMO_PASSWORD = 'demo1234'
const SESSION_KEY = 'ironpulse-session'

type Auth = {
  user: { name: string; email: string } | null
  login: (email: string, password: string) => boolean
  logout: () => void
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Auth['user']>(() => {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Auth['user']) : null
  })

  function login(email: string, password: string) {
    if (email.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) return false
    const next = { name: 'Gym Owner', email: DEMO_EMAIL }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next))
    setUser(next)
    return true
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}

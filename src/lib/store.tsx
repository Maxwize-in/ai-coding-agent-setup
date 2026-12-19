import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { createSeed } from '@/data/seed'
import { isoDate } from './dates'
import type { GymData, Plan, Settings } from './types'

const STORAGE_KEY = 'ironpulse-data-v1'

type Saved = { seededOn: string; data: GymData }

// Demo data is relative to today, so a new day starts from a fresh seed.
function load(): Saved {
  const today = isoDate(new Date())
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Saved
      if (saved.seededOn === today && saved.data) return saved
    }
  } catch {
    // Corrupt data: fall through to a fresh seed.
  }
  return { seededOn: today, data: createSeed() }
}

type Store = {
  data: GymData
  updateSettings: (settings: Settings) => void
  updatePlan: (plan: Plan) => void
  resetData: () => void
}

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(load)
  const [data, setData] = useState<GymData>(initial.data)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ seededOn: initial.seededOn, data }))
  }, [data, initial.seededOn])

  const updateSettings = useCallback((settings: Settings) => setData((d) => ({ ...d, settings })), [])
  const updatePlan = useCallback(
    (plan: Plan) => setData((d) => ({ ...d, plans: d.plans.map((p) => (p.id === plan.id ? plan : p)) })),
    [],
  )
  const resetData = useCallback(() => setData(createSeed()), [])

  return (
    <StoreContext.Provider value={{ data, updateSettings, updatePlan, resetData }}>{children}</StoreContext.Provider>
  )
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}

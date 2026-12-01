import { createContext, useContext, useEffect, useState } from 'react'
import { inDesktop } from './desktop'
import { errorText, personalRead, type PersonalChange, type PersonalData, type ResourceKind, type Travel } from './personal'

export const emptyTravel: Travel = { places: [], visits: [], events: [] }

export const PersonalDataContext = createContext<{
  revision: number
  refresh: (travelChanged?: boolean) => void
  travel: Travel
  travelReady: boolean
  travelError: string | null
  write: (change: PersonalChange) => Promise<string>
} | null>(null)

export function usePersonalData() {
  const current = useContext(PersonalDataContext)
  if (!current) throw new Error('Missing personal data context')
  return current
}

export function usePersonalResource<K extends ResourceKind>(kind: K, revision: number, id?: string) {
  const [result, setResult] = useState<{ id?: string; data?: PersonalData[K]; error?: string }>()
  const enabled = inDesktop && (kind !== 'project' || id !== undefined)
  useEffect(() => {
    if (!enabled) return
    let active = true
    personalRead(kind, id).then(
      (data) => { if (active) setResult({ id, data }) },
      (error) => { if (active) setResult({ id, error: errorText(error) }) },
    )
    return () => { active = false }
  }, [kind, id, enabled, revision])
  const current = result?.id === id ? result : undefined
  return { data: current?.data, error: current?.error, loading: enabled && !current }
}

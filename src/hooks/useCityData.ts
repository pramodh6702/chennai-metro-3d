import { useEffect, useState } from 'react'
import type { CityData } from '../types'

let cache: CityData | null = null
let pending: Promise<CityData> | null = null

export function useCityData(): { city: CityData | null; error: string | null } {
  const [city, setCity] = useState<CityData | null>(cache)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (cache) return
    if (!pending) {
      pending = fetch(`${import.meta.env.BASE_URL}data/chennai-city.json`).then((r) => {
        if (!r.ok) throw new Error(`Failed to load city data (${r.status})`)
        return r.json()
      })
    }
    let alive = true
    pending
      .then((d) => {
        cache = d
        if (alive) setCity(d)
      })
      .catch((e) => alive && setError(String(e)))
    return () => {
      alive = false
    }
  }, [])
  return { city, error }
}

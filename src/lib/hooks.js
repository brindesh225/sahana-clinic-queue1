import { useEffect, useState } from 'react'
import { rpc } from './supabase.js'

/** Public clinic info (available dates, now-serving token). Refreshes automatically. */
export function usePublicInfo(pollMs = 15000) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    const load = () => rpc('public_info').then((d) => alive && (setInfo(d), setError(''))).catch((e) => alive && setError(e.message))
    load()
    const t = pollMs ? setInterval(load, pollMs) : null
    return () => { alive = false; if (t) clearInterval(t) }
  }, [pollMs])
  return { info, error }
}

/** Re-renders every second (for countdowns). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

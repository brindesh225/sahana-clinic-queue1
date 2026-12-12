export const TZ = 'Asia/Kolkata'

export const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ })

export const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ }) : '—'

export const fmtDate = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—'

export const fmtShortDate = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })

export function fmtWait(min) {
  if (min == null) return '—'
  if (min <= 0) return 'Any moment now'
  if (min < 60) return `~${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return m ? `~${h} hr ${m} min` : `~${h} hr`
}

export function fmtCountdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export const cleanMobile = (v) => v.replace(/\D/g, '').slice(-10)

export const STATUS = {
  waiting:           { label: 'Waiting',           cls: 'bg-sky-100 text-sky-800' },
  emergency_pending: { label: 'Emergency — awaiting doctor', cls: 'bg-red-100 text-red-700' },
  called:            { label: 'Called — please come in',     cls: 'bg-amber-100 text-amber-800' },
  consulting:        { label: 'In consultation',   cls: 'bg-indigo-100 text-indigo-800' },
  completed:         { label: 'Completed',         cls: 'bg-emerald-100 text-emerald-800' },
  cancelled:         { label: 'Cancelled',         cls: 'bg-slate-200 text-slate-700' },
  no_show:           { label: 'No-show',           cls: 'bg-orange-100 text-orange-800' },
  rejected:          { label: 'Emergency not accepted', cls: 'bg-slate-200 text-slate-700' },
}

export const URGENCY = {
  critical: 'Critical — next patient',
  urgent: 'Urgent — after next patient',
  standard: 'Standard — end of queue',
}

/** Remember the last patient/token on this device to prefill forms. */
export const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode */ } },
}

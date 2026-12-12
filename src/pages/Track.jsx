import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PauseCircle, BellRing } from 'lucide-react'
import { rpc } from '../lib/supabase.js'
import { fmtCountdown, store } from '../lib/format.js'
import { useNow } from '../lib/hooks.js'
import { Alert, PageHeader } from '../components/ui.jsx'
import TokenForm from '../components/TokenForm.jsx'
import AppointmentCard from '../components/AppointmentCard.jsx'

function Message({ a }) {
  const now = useNow()
  if (a.status === 'called') {
    const left = new Date(a.called_at).getTime() + a.grace_minutes * 60000 - now
    return (
      <Alert kind="warn">
        <p className="flex items-center gap-2 font-bold"><BellRing className="h-4 w-4" />It is your turn — please go to the doctor now.</p>
        <p className="mt-1">{left > 0 ? <>You have <b>{fmtCountdown(left)}</b> before the doctor may mark you as No-show.</> : 'The grace period has ended. Please hurry — the doctor may move to the next patient.'}</p>
      </Alert>
    )
  }
  const text = {
    consulting: ['info', 'You are with the doctor now.'],
    completed: ['success', 'Your consultation is complete. Take care!'],
    cancelled: ['info', 'This appointment was cancelled. You can book a new one any time.'],
    no_show: ['warn', 'You were marked as No-show. If you have arrived, please tell the clinic staff — the doctor can restore your turn.'],
    emergency_pending: ['warn', 'The doctor has been alerted and will review your emergency request. Your place in the queue is decided by the doctor.'],
    rejected: ['info', 'The doctor could not accept this as an emergency. Please book a normal appointment or call the clinic.'],
  }[a.status]
  return (
    <>
      {text && <Alert kind={text[0]}>{text[1]}</Alert>}
      {a.status === 'waiting' && a.is_paused && <Alert kind="warn"><span className="flex items-center gap-2"><PauseCircle className="h-4 w-4" />The doctor has paused the queue briefly. Waiting times may be longer than shown.</span></Alert>}
    </>
  )
}

export default function Track() {
  const saved = store.get('sc_token')
  const [query, setQuery] = useState(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [updated, setUpdated] = useState(null)

  useEffect(() => {
    if (!query) return
    let alive = true
    const load = (first) => {
      if (first) setBusy(true)
      rpc('track_appointment', { p_token: query.token, p_mobile: query.mobile })
        .then((d) => { if (alive) { setData(d); setError(''); setUpdated(new Date()) } })
        .catch((e) => { if (alive) { if (first) setData(null); setError(e.message) } })
        .finally(() => alive && setBusy(false))
    }
    load(true)
    const t = setInterval(() => load(false), 8000)   // automatic refresh
    return () => { alive = false; clearInterval(t) }
  }, [query])

  const submit = (q) => { store.set('sc_token', q); setError(''); setData(null); setQuery({ ...q }) }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PageHeader title="Check queue status" subtitle="Enter your token number and registered mobile number. This page refreshes by itself." />
      <TokenForm initial={saved} onSubmit={submit} busy={busy} label="Show my status" />
      <div className="mt-5 space-y-4">
        <Alert kind="error">{error}</Alert>
        {data && (
          <>
            <Message a={data} />
            <AppointmentCard a={data} />
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Last updated {updated?.toLocaleTimeString('en-IN')}</span>
              {['waiting', 'emergency_pending', 'called'].includes(data.status) && <Link to="/cancel" className="font-semibold text-red-600 hover:underline">Cancel this appointment</Link>}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

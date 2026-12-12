import { useState } from 'react'
import { Link } from 'react-router-dom'
import { rpc } from '../lib/supabase.js'
import { store } from '../lib/format.js'
import { Alert, PageHeader, Spinner } from '../components/ui.jsx'
import TokenForm from '../components/TokenForm.jsx'
import AppointmentCard from '../components/AppointmentCard.jsx'

export default function Cancel() {
  const [query, setQuery] = useState(null)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [cancelled, setCancelled] = useState(false)

  async function verify(q) {
    setError(''); setData(null); setCancelled(false); setConfirming(false); setBusy(true)
    try { setData(await rpc('track_appointment', { p_token: q.token, p_mobile: q.mobile })); setQuery(q) }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function cancel() {
    setError(''); setBusy(true)
    try {
      setData(await rpc('cancel_appointment', { p_token: query.token, p_mobile: query.mobile }))
      setCancelled(true); setConfirming(false)
      const saved = store.get('sc_token'); if (saved?.token === query.token) localStorage.removeItem('sc_token')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const canCancel = data && ['waiting', 'emergency_pending', 'called'].includes(data.status)
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PageHeader title="Cancel appointment" subtitle="Verify with your token and registered mobile number. Cancelling frees your place for other patients." />
      <TokenForm initial={store.get('sc_token')} onSubmit={verify} busy={busy && !data} label="Find my appointment" />
      <div className="mt-5 space-y-4">
        <Alert kind="error">{error}</Alert>
        {cancelled && <Alert kind="success">Your appointment has been cancelled. The queue has been updated for everyone else.</Alert>}
        {data && <AppointmentCard a={data} />}
        {data && !cancelled && !canCancel && <Alert kind="info">This appointment cannot be cancelled because it is already {data.status.replace('_', ' ')}.</Alert>}
        {canCancel && !confirming && <button className="btn-danger-soft w-full" onClick={() => setConfirming(true)}>Cancel this appointment</button>}
        {canCancel && confirming && (
          <div className="card space-y-3 !border-red-200">
            <p className="font-semibold">Cancel token {data.token_no}? This cannot be undone.</p>
            <div className="flex gap-3">
              <button className="btn-danger flex-1" onClick={cancel} disabled={busy}>{busy && <Spinner />}Yes, cancel it</button>
              <button className="btn-outline flex-1" onClick={() => setConfirming(false)} disabled={busy}>Keep appointment</button>
            </div>
          </div>
        )}
        {cancelled && <Link to="/book" className="btn-primary w-full">Book a new appointment</Link>}
      </div>
    </div>
  )
}

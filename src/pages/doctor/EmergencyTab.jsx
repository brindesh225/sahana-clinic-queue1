import { useState } from 'react'
import { Siren, Check, X } from 'lucide-react'
import { rpc } from '../../lib/supabase.js'
import { useNow } from '../../lib/hooks.js'
import { fmtTime, URGENCY } from '../../lib/format.js'
import { StatusBadge } from '../../components/ui.jsx'

const LEVELS = [
  ['critical', 'Critical', 'See next — ahead of everyone waiting'],
  ['urgent', 'Urgent', 'See after the next patient'],
  ['standard', 'Standard', 'Add to the end of the queue'],
]

function Request({ a, run }) {
  const now = useNow(15000)
  const [level, setLevel] = useState('')
  const [dur, setDur] = useState(a.duration_min)
  const p = a.patients
  const mins = Math.max(0, Math.round((now - new Date(a.created_at).getTime()) / 60000))
  return (
    <div className="card !border-2 !border-red-300 bg-red-50/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold text-red-700"><Siren className="h-4 w-4" />Emergency request · token {a.token_no} · {mins} min ago ({fmtTime(a.created_at)})</p>
          <p className="mt-1 text-xl font-bold">{p.full_name} <span className="text-base font-normal text-slate-500">· {p.age} yrs · {p.gender}</span></p>
          <p className="text-sm text-slate-600">{p.mobile} · {p.patient_code} · {p.address}</p>
        </div>
      </div>
      <p className="mt-3 rounded-xl bg-white p-3 text-sm"><b>Complaint:</b> {a.complaint}</p>

      <fieldset className="mt-4">
        <legend className="label">Clinical urgency — decide the priority</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {LEVELS.map(([v, t, d]) => (
            <label key={v} className={`cursor-pointer rounded-xl border p-3 text-sm transition ${level === v ? 'border-red-500 bg-white ring-2 ring-red-200' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
              <input type="radio" name={`lvl-${a.id}`} className="sr-only" checked={level === v} onChange={() => setLevel(v)} />
              <span className="block font-semibold">{t}</span><span className="text-xs text-slate-500">{d}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor={`d-${a.id}`}>Consultation time (min)</label>
          <input id={`d-${a.id}`} type="number" min={1} max={180} className="input !w-28" value={dur} onChange={(e) => setDur(e.target.value)} />
        </div>
        <button className="btn-danger" disabled={!level} onClick={() => run(() => rpc('doctor_accept_emergency', { p_id: a.id, p_urgency: level, p_duration: Number(dur) || null }), 'Emergency accepted and placed in the queue')}><Check className="h-4 w-4" />Accept &amp; prioritise</button>
        <button className="btn-outline" onClick={() => confirm('Decline this emergency request?') && run(() => rpc('doctor_reject_emergency', { p_id: a.id }), 'Emergency request declined')}><X className="h-4 w-4" />Decline</button>
      </div>
    </div>
  )
}

export default function EmergencyTab({ appts, run }) {
  const pending = appts.filter((a) => a.status === 'emergency_pending')
  const handled = appts.filter((a) => a.type === 'emergency' && a.status !== 'emergency_pending')
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-3 text-xl font-bold">Pending emergency requests <span className="text-base font-normal text-slate-500">({pending.length})</span></h2>
        {pending.length === 0 && <div className="card text-center text-slate-500">No emergency requests waiting. New requests appear here instantly.</div>}
        <div className="space-y-4">{pending.map((a) => <Request key={a.id} a={a} run={run} />)}</div>
      </section>
      {handled.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">Handled today</h2>
          <ul className="space-y-2">
            {handled.map((a) => (
              <li key={a.id} className="card flex flex-wrap items-center justify-between gap-2 !p-4 text-sm">
                <span className="font-semibold">Token {a.token_no} · {a.patients.full_name}</span>
                <span className="text-slate-600">{a.urgency ? URGENCY[a.urgency] : '—'}</span>
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

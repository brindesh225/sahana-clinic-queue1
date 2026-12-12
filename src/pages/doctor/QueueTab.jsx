import { PhoneCall, Play, CheckCircle2, UserX, Minus, Plus, Pencil, XCircle, RotateCcw, Siren, PauseCircle } from 'lucide-react'
import { rpc, supabase, db } from '../../lib/supabase.js'
import { useNow } from '../../lib/hooks.js'
import { fmtCountdown, fmtTime, fmtWait, URGENCY } from '../../lib/format.js'
import { StatusBadge } from '../../components/ui.jsx'

const setDuration = (run, a, v) =>
  run(() => db(supabase.from('appointments').update({ duration_min: Math.min(180, Math.max(5, v)) }).eq('id', a.id)))

function PatientLine({ a }) {
  const p = a.patients
  return (
    <div className="min-w-0">
      <p className="truncate text-lg font-bold">{p.full_name} <span className="text-sm font-normal text-slate-500">· {p.age} yrs · {p.gender}</span></p>
      <p className="text-sm text-slate-600">{p.mobile} · {p.patient_code}</p>
      {a.complaint && <p className="mt-1 text-sm text-slate-700">Reason: {a.complaint}</p>}
    </div>
  )
}

function Stepper({ a, run }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200" title="Estimated consultation time">
      <button className="p-2 text-slate-600 hover:bg-slate-50" onClick={() => setDuration(run, a, a.duration_min - 5)} aria-label="Decrease by 5 minutes"><Minus className="h-4 w-4" /></button>
      <span className="min-w-[3.5rem] text-center text-sm font-semibold">{a.duration_min} min</span>
      <button className="p-2 text-slate-600 hover:bg-slate-50" onClick={() => setDuration(run, a, a.duration_min + 5)} aria-label="Increase by 5 minutes"><Plus className="h-4 w-4" /></button>
    </div>
  )
}

function NowServing({ current, waiting, paused, settings, run, onEdit }) {
  const now = useNow()
  if (!current) {
    return (
      <div className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">Currently consulting</p>
          <p className="font-display text-2xl font-bold">No patient right now</p>
          {paused && <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-amber-700"><PauseCircle className="h-4 w-4" />Queue is paused — resume to call patients</p>}
        </div>
        <button className="btn-primary btn-lg" disabled={paused || waiting.length === 0} onClick={() => run(() => rpc('doctor_call_next'), 'Next patient called')}>
          <PhoneCall className="h-5 w-5" />Call next patient
        </button>
      </div>
    )
  }
  const called = current.status === 'called'
  const graceMs = (settings?.grace_minutes ?? 5) * 60000
  const left = called ? new Date(current.called_at).getTime() + graceMs - now : 0
  const elapsed = !called && current.started_at ? now - new Date(current.started_at).getTime() : 0
  const pct = Math.min(100, (elapsed / (current.duration_min * 60000)) * 100)
  return (
    <div className="card !border-sky-300 bg-gradient-to-br from-sky-50 to-white">
      <div className="flex flex-wrap items-start gap-5">
        <div className="text-center">
          <p className="text-xs font-medium text-slate-500">Token</p>
          <p className="font-display text-7xl font-extrabold leading-none text-sky-600">{current.token_no}</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <StatusBadge status={current.status} />
            {current.type === 'emergency' && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">EMERGENCY</span>}
          </div>
          <PatientLine a={current} />
        </div>
      </div>

      {called ? (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {left > 0 ? <>Waiting for the patient to arrive — grace period ends in <b>{fmtCountdown(left)}</b>.</> : <b>Grace period over — you can mark this patient as No-show.</b>}
        </p>
      ) : (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-sky-100"><div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1 text-xs text-slate-500">{fmtCountdown(elapsed)} elapsed of {current.duration_min} min estimated</p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {called && <button className="btn-primary" onClick={() => run(() => rpc('doctor_start_consultation', { p_id: current.id }), 'Consultation started')}><Play className="h-4 w-4" />Start consultation</button>}
        <button className={called ? 'btn-soft' : 'btn-primary'} onClick={() => run(() => rpc('doctor_complete', { p_id: current.id }), 'Consultation completed')}><CheckCircle2 className="h-4 w-4" />Mark completed</button>
        {called && <button className="btn-danger-soft" disabled={left > 0} onClick={() => run(() => rpc('doctor_no_show', { p_id: current.id }), 'Marked as No-show')}><UserX className="h-4 w-4" />No-show{left > 0 ? ` (in ${fmtCountdown(left)})` : ''}</button>}
        <Stepper a={current} run={run} />
        <button className="btn-outline" onClick={() => onEdit(current)}><Pencil className="h-4 w-4" />Edit</button>
      </div>
    </div>
  )
}

export default function QueueTab({ appts, eta, paused, settings, run, onEdit }) {
  const current = appts.find((a) => ['called', 'consulting'].includes(a.status))
  const waiting = appts.filter((a) => a.status === 'waiting')
  const noShows = appts.filter((a) => a.status === 'no_show')
  return (
    <div className="space-y-6">
      <NowServing current={current} waiting={waiting} paused={paused} settings={settings} run={run} onEdit={onEdit} />

      <section>
        <h2 className="mb-3 text-xl font-bold">Waiting queue <span className="text-base font-normal text-slate-500">({waiting.length})</span></h2>
        {waiting.length === 0 && <div className="card text-center text-slate-500">Nobody is waiting.</div>}
        <ol className="space-y-3">
          {waiting.map((a, i) => {
            const e = eta[a.id]
            return (
              <li key={a.id} className={`card flex flex-wrap items-center gap-4 !p-4 ${a.type === 'emergency' ? '!border-red-300 bg-red-50/40' : ''}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 font-bold text-sky-800" title="Queue position">{i + 1}</span>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate font-semibold">Token {a.token_no} · {a.patients.full_name} <span className="font-normal text-slate-500">({a.patients.age}, {a.patients.gender[0]})</span></p>
                  <p className="text-sm text-slate-600">
                    {a.type === 'emergency' && <span className="mr-2 inline-flex items-center gap-1 font-semibold text-red-700"><Siren className="h-3.5 w-3.5" />{URGENCY[a.urgency]?.split(' — ')[0]}</span>}
                    Est. {fmtTime(e?.est_time)} · wait {fmtWait(e?.wait_min)}
                  </p>
                </div>
                <Stepper a={a} run={run} />
                <div className="flex gap-1">
                  <button className="btn-outline !px-3" onClick={() => onEdit(a)} aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button className="btn-danger-soft !px-3" aria-label="Cancel appointment" onClick={() => confirm(`Cancel token ${a.token_no} (${a.patients.full_name})?`) && run(() => rpc('doctor_set_status', { p_id: a.id, p_status: 'cancelled' }), 'Appointment cancelled')}><XCircle className="h-4 w-4" /></button>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      {noShows.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">No-show patients <span className="text-base font-normal text-slate-500">({noShows.length})</span></h2>
          <ul className="space-y-3">
            {noShows.map((a) => (
              <li key={a.id} className="card flex flex-wrap items-center justify-between gap-3 !p-4">
                <p className="font-semibold">Token {a.token_no} · {a.patients.full_name} <span className="font-normal text-slate-500">· {a.patients.mobile}</span></p>
                <button className="btn-soft" onClick={() => run(() => rpc('doctor_override_no_show', { p_id: a.id }), 'Patient restored to the front of the queue')}><RotateCcw className="h-4 w-4" />Patient arrived — restore</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

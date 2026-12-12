import { useState } from 'react'
import { rpc, supabase, db } from '../../lib/supabase.js'
import { Field, Modal, Spinner } from '../../components/ui.jsx'
import { STATUS } from '../../lib/format.js'

const CHOICES = ['waiting', 'called', 'consulting', 'completed', 'cancelled', 'no_show']

export default function EditModal({ appt, onClose, run }) {
  const p = appt.patients
  const [f, setF] = useState({ status: appt.status, duration: appt.duration_min, complaint: appt.complaint || '', notes: appt.notes || '' })
  const [busy, setBusy] = useState(false)
  const locked = !CHOICES.includes(appt.status)   // emergency_pending / rejected are handled in the Emergency tab

  async function save() {
    setBusy(true)
    const ok = await run(async () => {
      const dur = Math.min(180, Math.max(1, Number(f.duration) || 10))
      await db(supabase.from('appointments').update({ duration_min: dur, complaint: f.complaint || null, notes: f.notes || null }).eq('id', appt.id))
      if (!locked && f.status !== appt.status) await rpc('doctor_set_status', { p_id: appt.id, p_status: f.status })
    }, 'Appointment updated')
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Modal title={`Token ${appt.token_no} — edit`} onClose={onClose}>
      <div className="mb-4 rounded-xl bg-sky-50 p-3 text-sm">
        <p className="font-semibold">{p.full_name} <span className="font-normal text-slate-500">· {p.age} yrs · {p.gender} · {p.patient_code}</span></p>
        <p className="text-slate-600">{p.mobile}{p.email ? ` · ${p.email}` : ''}</p>
        <p className="text-slate-600">{p.address}</p>
      </div>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" htmlFor="es">
            {locked
              ? <p className="input bg-slate-50">{STATUS[appt.status]?.label}</p>
              : <select id="es" className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{CHOICES.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}</select>}
          </Field>
          <Field label="Consultation time (minutes)" htmlFor="ed"><input id="ed" className="input" type="number" min={1} max={180} value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value })} /></Field>
        </div>
        <Field label="Reason for visit" htmlFor="ec"><textarea id="ec" className="input" rows={2} value={f.complaint} onChange={(e) => setF({ ...f, complaint: e.target.value })} /></Field>
        <Field label="Doctor's notes (private)" htmlFor="en"><textarea id="en" className="input" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <div className="flex gap-3">
          <button className="btn-primary flex-1" onClick={save} disabled={busy}>{busy && <Spinner />}Save changes</button>
          <button className="btn-outline" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  )
}

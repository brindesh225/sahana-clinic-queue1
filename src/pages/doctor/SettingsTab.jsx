import { useEffect, useState } from 'react'
import { supabase, db } from '../../lib/supabase.js'
import { Field, Spinner } from '../../components/ui.jsx'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function SettingsTab({ settings, run }) {
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (settings) setF({ ...settings, clinic_start: settings.clinic_start.slice(0, 5) }) }, [settings])
  if (!f) return null
  const num = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const toggle = (i) => setF({ ...f, closed_weekdays: f.closed_weekdays.includes(i) ? f.closed_weekdays.filter((d) => d !== i) : [...f.closed_weekdays, i] })

  async function save(e) {
    e.preventDefault(); setBusy(true)
    await run(() => db(supabase.from('clinic_settings').update({
      clinic_start: f.clinic_start, daily_limit: Number(f.daily_limit), advance_days: Number(f.advance_days),
      default_duration: Number(f.default_duration), grace_minutes: Number(f.grace_minutes), closed_weekdays: f.closed_weekdays,
    }).eq('id', 1)), 'Settings saved')
    setBusy(false)
  }

  return (
    <form onSubmit={save} className="card max-w-2xl space-y-5">
      <h2 className="text-xl font-bold">Clinic settings</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Consultations start at" htmlFor="s1"><input id="s1" type="time" className="input" required value={f.clinic_start} onChange={num('clinic_start')} /></Field>
        <Field label="Default consultation time (min)" htmlFor="s2" hint="Used for every new booking. Change per patient from the queue."><input id="s2" type="number" min={1} max={180} className="input" required value={f.default_duration} onChange={num('default_duration')} /></Field>
        <Field label="Appointments per day" htmlFor="s3"><input id="s3" type="number" min={1} className="input" required value={f.daily_limit} onChange={num('daily_limit')} /></Field>
        <Field label="Book up to (days ahead)" htmlFor="s4"><input id="s4" type="number" min={0} max={60} className="input" required value={f.advance_days} onChange={num('advance_days')} /></Field>
        <Field label="No-show grace period (min)" htmlFor="s5" hint="Time a called patient has to arrive."><input id="s5" type="number" min={1} max={60} className="input" required value={f.grace_minutes} onChange={num('grace_minutes')} /></Field>
      </div>
      <fieldset>
        <legend className="label">Clinic closed on</legend>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((d, i) => (
            <button type="button" key={d} aria-pressed={f.closed_weekdays.includes(i)} onClick={() => toggle(i)}
              className={`rounded-xl border px-4 py-2 text-sm font-medium ${f.closed_weekdays.includes(i) ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{d}</button>
          ))}
        </div>
      </fieldset>
      <button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save settings</button>
    </form>
  )
}

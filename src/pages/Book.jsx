import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarCheck, Phone, Siren, UserRound } from 'lucide-react'
import { rpc } from '../lib/supabase.js'
import { usePublicInfo } from '../lib/hooks.js'
import { cleanMobile, fmtShortDate, fmtTime, store } from '../lib/format.js'
import { CLINIC } from '../config.js'
import { Alert, Field, PageHeader, Spinner } from '../components/ui.jsx'
import AppointmentCard from '../components/AppointmentCard.jsx'

export default function Book() {
  const [params] = useSearchParams()
  const [tab, setTab] = useState(params.get('type') === 'emergency' ? 'emergency' : 'normal')
  const { info, error: infoError } = usePublicInfo(0)
  const saved = store.get('sc_patient')
  const [mobile, setMobile] = useState(saved?.mobile ?? '')
  const [patients, setPatients] = useState(null)
  const [code, setCode] = useState(saved?.code ?? '')
  const [date, setDate] = useState('')
  const [complaint, setComplaint] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  async function find(m = mobile) {
    setError(''); setPatients(null)
    const clean = cleanMobile(m)
    if (!/^[6-9]\d{9}$/.test(clean)) return setError('Enter a valid 10-digit mobile number')
    setBusy(true)
    try {
      const list = await rpc('lookup_patients', { p_mobile: clean })
      setPatients(list)
      if (list.length === 1) setCode(list[0].patient_code)
      else if (!list.some((p) => p.patient_code === code)) setCode('')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  useEffect(() => { if (saved?.mobile) find(saved.mobile) /* eslint-disable-next-line */ }, [])
  useEffect(() => { if (info && !date && info.available_dates[0]) setDate(info.available_dates[0].date) }, [info, date])

  async function book(e) {
    e.preventDefault(); setError('')
    if (!code) return setError('Select the patient you are booking for')
    if (tab === 'normal' && !date) return setError('Select an appointment date')
    setBusy(true)
    try {
      const res = await rpc('book_appointment', { p_patient_code: code, p_mobile: cleanMobile(mobile), p_date: tab === 'emergency' ? null : date, p_type: tab, p_complaint: complaint || null })
      store.set('sc_patient', { code, mobile: cleanMobile(mobile) })
      store.set('sc_token', { token: res.token_no, mobile: cleanMobile(mobile) })
      setResult(res)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  if (result) {
    const emergency = result.type === 'emergency'
    return (
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-10">
        <div className={`rounded-3xl p-6 text-center text-white ${emergency ? 'bg-red-600' : 'bg-sky-600'}`}>
          <CalendarCheck className="mx-auto h-10 w-10" />
          <h1 className="mt-2 text-2xl font-bold">{emergency ? 'Emergency request sent to the doctor' : 'Appointment confirmed'}</h1>
          <p className="mt-4 text-sm opacity-90">Your token number</p>
          <p className="font-display text-7xl font-extrabold leading-none">{result.token_no}</p>
          <p className="mt-4 text-sm opacity-95">
            {emergency
              ? 'The doctor will review your request and decide your place in the queue. Keep this page or note your token.'
              : <>Estimated consultation time: <b>{fmtTime(result.est_time)}</b> ({fmtShortDate(result.date)})</>}
          </p>
        </div>
        <AppointmentCard a={result} />
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link to="/track" className="btn-primary flex-1">Track my queue status</Link>
          <button className="btn-outline flex-1" onClick={() => { setResult(null); setComplaint('') }}>Book another</button>
        </div>
      </div>
    )
  }

  const emergency = tab === 'emergency'
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PageHeader title="Book an appointment" subtitle="Registered patients only. New here? Register first — it takes a minute." />
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-sky-50 p-1.5" role="tablist">
        <button role="tab" aria-selected={!emergency} onClick={() => setTab('normal')} className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${!emergency ? 'bg-white text-sky-800 shadow-soft' : 'text-slate-600'}`}>Normal appointment</button>
        <button role="tab" aria-selected={emergency} onClick={() => setTab('emergency')} className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${emergency ? 'bg-red-600 text-white shadow-soft' : 'text-red-700'}`}><Siren className="h-4 w-4" />Emergency</button>
      </div>

      {emergency && (
        <div className="mb-5 space-y-3 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-bold">For life-threatening problems, call 108 / 112 or go to the nearest hospital now.</p>
          <p>This form alerts the doctor. The doctor reviews every request and decides priority — you are not placed ahead automatically.</p>
          <a href={`tel:${CLINIC.phone}`} className="btn-danger-soft !bg-white"><Phone className="h-4 w-4" />Call the clinic: {CLINIC.phone}</a>
        </div>
      )}

      <form onSubmit={book} className={`card space-y-5 ${emergency ? '!border-red-200' : ''}`}>
        <Field label="Registered mobile number" htmlFor="bm">
          <div className="flex gap-2">
            <input id="bm" className="input" type="tel" inputMode="numeric" required value={mobile} onChange={(e) => { setMobile(e.target.value); setPatients(null); setCode('') }} />
            <button type="button" className="btn-soft shrink-0" onClick={() => find()} disabled={busy}>Find</button>
          </div>
        </Field>

        {patients && patients.length === 0 && (
          <Alert kind="warn">No patient is registered with this number. <Link to="/register" className="font-semibold underline">Register now</Link></Alert>
        )}
        {patients && patients.length > 0 && (
          <fieldset>
            <legend className="label">Who is this appointment for?</legend>
            <div className="space-y-2">
              {patients.map((p) => (
                <label key={p.patient_code} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${code === p.patient_code ? 'border-sky-600 bg-sky-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <input type="radio" name="patient" className="accent-sky-600" checked={code === p.patient_code} onChange={() => setCode(p.patient_code)} />
                  <UserRound className="h-4 w-4 text-sky-600" />
                  <span className="font-semibold tracking-wider">{p.masked_name}</span>
                  <span className="ml-auto text-slate-500">{p.patient_code}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!emergency && (
          <fieldset>
            <legend className="label">Available dates</legend>
            {infoError && <Alert kind="error">{infoError}</Alert>}
            {info && info.available_dates.length === 0 && <Alert kind="warn">No dates are open right now. Please call the clinic.</Alert>}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {info?.available_dates.map((d) => (
                <button type="button" key={d.date} onClick={() => setDate(d.date)} aria-pressed={date === d.date}
                  className={`rounded-xl border p-3 text-left text-sm transition ${date === d.date ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-200' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className="block font-semibold">{d.date === info.today ? 'Today' : fmtShortDate(d.date)}</span>
                  <span className="text-xs text-slate-500">{d.remaining} slots left</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <Field label={emergency ? 'What is the emergency?' : 'Reason for visit (optional)'} htmlFor="complaint">
          <textarea id="complaint" className="input" rows={3} required={emergency} value={complaint} onChange={(e) => setComplaint(e.target.value)}
            placeholder={emergency ? 'Describe symptoms so the doctor can judge urgency' : 'e.g. fever for two days'} />
        </Field>

        <Alert kind="error">{error}</Alert>
        <button className={`${emergency ? 'btn-danger' : 'btn-primary'} btn-lg w-full`} disabled={busy || !code}>
          {busy && <Spinner />}{emergency ? 'Send emergency request' : 'Confirm appointment'}
        </button>
      </form>
    </div>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { rpc } from '../lib/supabase.js'
import { cleanMobile, store } from '../lib/format.js'
import { Alert, Field, PageHeader, Spinner } from '../components/ui.jsx'

const EMPTY = { name: '', age: '', gender: '', mobile: '', address: '', email: '' }

export default function Register() {
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    const mobile = cleanMobile(f.mobile)
    if (!/^[6-9]\d{9}$/.test(mobile)) return setError('Enter a valid 10-digit mobile number')
    if (!f.gender) return setError('Please select your gender')
    setBusy(true)
    try {
      const res = await rpc('register_patient', {
        p_name: f.name, p_age: Number(f.age), p_gender: f.gender, p_mobile: mobile, p_address: f.address, p_email: f.email || null,
      })
      store.set('sc_patient', { code: res.patient_code, mobile })
      setDone({ ...res, mobile })
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <div className="card text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <h1 className="mt-3 text-2xl font-bold">{done.status === 'created' ? 'You are registered' : 'You are already registered'}</h1>
          <p className="mt-1 text-slate-600">{done.full_name}</p>
          <div className="mx-auto mt-5 max-w-xs rounded-2xl bg-sky-50 p-4">
            <p className="text-sm text-slate-500">Your Patient ID</p>
            <p className="font-display text-3xl font-extrabold text-sky-700">{done.patient_code}</p>
          </div>
          <p className="mt-3 text-sm text-slate-500">Keep this ID. Your registered mobile number is used to verify bookings.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/book" className="btn-primary">Book an appointment</Link>
            <button className="btn-outline" onClick={() => { setDone(null); setF(EMPTY) }}>Register another family member</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <PageHeader title="Patient registration" subtitle="Register once. Next time you only need your mobile number to book." />
      <form onSubmit={submit} className="card space-y-5" noValidate={false}>
        <Field label="Full name" htmlFor="name"><input id="name" className="input" required minLength={2} autoComplete="name" value={f.name} onChange={set('name')} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Age" htmlFor="age"><input id="age" className="input" type="number" inputMode="numeric" min={0} max={120} required value={f.age} onChange={set('age')} /></Field>
          <Field label="Gender">
            <div className="flex gap-2" role="radiogroup" aria-label="Gender">
              {['Male', 'Female', 'Other'].map((g) => (
                <label key={g} className={`flex-1 cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm font-medium transition ${f.gender === g ? 'border-sky-600 bg-sky-50 text-sky-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                  <input type="radio" name="gender" value={g} checked={f.gender === g} onChange={set('gender')} className="sr-only" />{g}
                </label>
              ))}
            </div>
          </Field>
        </div>
        <Field label="Mobile number" htmlFor="mobile" hint="10 digits. Used to verify your bookings and queue status.">
          <input id="mobile" className="input" type="tel" inputMode="numeric" autoComplete="tel" required placeholder="98XXXXXXXX" value={f.mobile} onChange={set('mobile')} />
        </Field>
        <Field label="Address" htmlFor="address"><textarea id="address" className="input" rows={3} required value={f.address} onChange={set('address')} /></Field>
        <Field label="Email (optional)" htmlFor="email"><input id="email" className="input" type="email" autoComplete="email" value={f.email} onChange={set('email')} /></Field>
        <Alert kind="error">{error}</Alert>
        <button className="btn-primary btn-lg w-full" disabled={busy}>{busy && <Spinner />}Register</button>
      </form>
    </div>
  )
}

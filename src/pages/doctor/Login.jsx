import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { supabase } from '../../lib/supabase.js'
import { Alert, Field, Logo, Spinner } from '../../components/ui.jsx'

export default function DoctorLogin() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (err) throw new Error('Incorrect email or password')
      const { data: doc } = await supabase.from('doctor_accounts').select('id').eq('id', data.user.id).maybeSingle()
      if (!doc) { await supabase.auth.signOut(); throw new Error('This account is not authorised as a doctor account') }
      nav('/doctor', { replace: true })
    } catch (e2) { setError(e2.message) } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card">
        <div className="flex items-center gap-3"><Logo /><div><h1 className="text-2xl font-bold">Doctor login</h1><p className="text-sm text-slate-500">Authorised staff only</p></div></div>
        <form onSubmit={submit} className="mt-6 space-y-5">
          <Field label="Email" htmlFor="de"><input id="de" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Password" htmlFor="dp"><input id="dp" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Alert kind="error">{error}</Alert>
          <button className="btn-primary btn-lg w-full" disabled={busy}>{busy ? <Spinner /> : <Lock className="h-4 w-4" />}Sign in</button>
        </form>
      </div>
    </div>
  )
}

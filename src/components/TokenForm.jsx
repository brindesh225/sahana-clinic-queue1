import { useState } from 'react'
import { cleanMobile } from '../lib/format.js'
import { Field, Spinner } from './ui.jsx'

/** Token number + registered mobile number form (used by Track and Cancel). */
export default function TokenForm({ initial, onSubmit, busy, label }) {
  const [token, setToken] = useState(initial?.token ?? '')
  const [mobile, setMobile] = useState(initial?.mobile ?? '')
  return (
    <form className="card space-y-5" onSubmit={(e) => { e.preventDefault(); onSubmit({ token: Number(token), mobile: cleanMobile(mobile) }) }}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Token number" htmlFor="token"><input id="token" className="input" type="number" inputMode="numeric" min={1} required value={token} onChange={(e) => setToken(e.target.value)} /></Field>
        <Field label="Registered mobile number" htmlFor="tmobile"><input id="tmobile" className="input" type="tel" inputMode="numeric" required pattern="[0-9 +\-]{10,14}" value={mobile} onChange={(e) => setMobile(e.target.value)} /></Field>
      </div>
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}{label}</button>
    </form>
  )
}

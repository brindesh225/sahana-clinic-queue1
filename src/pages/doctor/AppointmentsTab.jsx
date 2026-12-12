import { useEffect, useState } from 'react'
import { Pencil, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase.js'
import { fmtTime, todayIST } from '../../lib/format.js'
import { Alert, StatusBadge } from '../../components/ui.jsx'

const FILTERS = [
  ['all', 'All'], ['waiting', 'Waiting'], ['live', 'In consultation'], ['completed', 'Completed'],
  ['cancelled', 'Cancelled'], ['no_show', 'No-show'], ['emergency', 'Emergency'],
]
const match = (a, f) =>
  f === 'all' ? true : f === 'live' ? ['called', 'consulting'].includes(a.status)
  : f === 'emergency' ? a.type === 'emergency' : a.status === f

export default function AppointmentsTab({ filter, setFilter, version, onEdit }) {
  const [date, setDate] = useState(todayIST())
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.from('appointments').select('*, patients(*)').eq('appointment_date', date).order('token_no')
      .then(({ data, error: e }) => { if (e) setError(e.message); else { setRows(data); setError('') } })
  }, [date, version])

  const shown = rows.filter((a) => match(a, filter)).filter((a) => {
    const s = q.trim().toLowerCase(); if (!s) return true
    return [a.patients.full_name, a.patients.mobile, a.patients.patient_code, String(a.token_no)].some((v) => v.toLowerCase().includes(s))
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input type="date" className="input !w-auto" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input className="input !pl-9" placeholder="Search name, mobile, token…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${filter === k ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-800 hover:bg-sky-100'}`}>
            {l} <span className="opacity-70">{rows.filter((a) => match(a, k)).length}</span>
          </button>
        ))}
      </div>
      <Alert kind="error">{error}</Alert>
      {shown.length === 0 && <div className="card text-center text-slate-500">No appointments found.</div>}
      <div className="grid gap-3 lg:grid-cols-2">
        {shown.map((a) => (
          <div key={a.id} className="card !p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">Token {a.token_no} · {a.patients.full_name}</p>
                <p className="text-sm text-slate-600">{a.patients.age} yrs · {a.patients.gender} · {a.patients.mobile}</p>
                <p className="text-sm text-slate-500">{a.patients.address}{a.patients.email ? ` · ${a.patients.email}` : ''}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusBadge status={a.status} />
                {a.type === 'emergency' && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">EMERGENCY</span>}
              </div>
            </div>
            {a.complaint && <p className="mt-2 text-sm">Reason: {a.complaint}</p>}
            {a.notes && <p className="mt-1 text-sm text-slate-600">Notes: {a.notes}</p>}
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>{a.duration_min} min · booked {fmtTime(a.created_at)}{a.status === 'cancelled' && a.cancelled_by ? ` · cancelled by ${a.cancelled_by}` : ''}</span>
              <button className="btn-outline !px-3 !py-1.5" onClick={() => onEdit(a)}><Pencil className="h-3.5 w-3.5" />Edit</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

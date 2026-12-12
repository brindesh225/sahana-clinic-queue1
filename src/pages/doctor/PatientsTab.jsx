import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { supabase } from '../../lib/supabase.js'
import { Alert } from '../../components/ui.jsx'

export default function PatientsTab({ version }) {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    supabase.from('patients').select('*').order('created_at', { ascending: false }).limit(1000)
      .then(({ data, error: e }) => { if (e) setError(e.message); else { setRows(data); setError('') } })
  }, [version])
  const s = q.trim().toLowerCase()
  const shown = rows.filter((p) => !s || [p.full_name, p.mobile, p.patient_code, p.address].some((v) => v.toLowerCase().includes(s)))
  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input className="input !pl-9" placeholder="Search by name, mobile, patient ID or address…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Alert kind="error">{error}</Alert>
      <p className="text-sm text-slate-500">{shown.length} registered patient{shown.length === 1 ? '' : 's'}</p>
      <div className="hidden overflow-x-auto rounded-2xl border border-sky-100 md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-sky-50 text-slate-600"><tr>{['ID', 'Name', 'Age / Gender', 'Mobile', 'Address', 'Email'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-sky-50">
            {shown.map((p) => (
              <tr key={p.id}><td className="px-4 py-3 font-semibold text-sky-800">{p.patient_code}</td><td className="px-4 py-3">{p.full_name}</td><td className="px-4 py-3">{p.age} · {p.gender}</td><td className="px-4 py-3">{p.mobile}</td><td className="px-4 py-3">{p.address}</td><td className="px-4 py-3">{p.email || '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {shown.map((p) => (
          <div key={p.id} className="card !p-4 text-sm">
            <p className="font-semibold">{p.full_name} <span className="text-sky-700">· {p.patient_code}</span></p>
            <p className="text-slate-600">{p.age} yrs · {p.gender} · {p.mobile}</p>
            <p className="text-slate-500">{p.address}{p.email ? ` · ${p.email}` : ''}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

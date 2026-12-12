import { CalendarDays, Clock, Hash, Megaphone, Users, Hourglass } from 'lucide-react'
import { StatusBadge } from './ui.jsx'
import { fmtDate, fmtTime, fmtWait } from '../lib/format.js'

function Tile({ icon: Icon, label, value, big }) {
  return (
    <div className="rounded-xl bg-sky-50/70 p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><Icon className="h-3.5 w-3.5" />{label}</p>
      <p className={`mt-1 font-display font-bold ${big ? 'text-3xl text-sky-700' : 'text-lg'}`}>{value}</p>
    </div>
  )
}

/** Shows the 6 tracking fields. `a` is the JSON returned by track/book/cancel functions. */
export default function AppointmentCard({ a }) {
  const active = a.status === 'waiting'
  const pending = a.status === 'emergency_pending'
  const waitText = active ? fmtWait(a.wait_min) : pending ? 'After doctor approval' : '—'
  return (
    <div className="card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm text-slate-500">Patient</p>
          <p className="text-lg font-semibold">{a.patient_name} <span className="text-sm font-normal text-slate-500">({a.patient_code})</span></p>
        </div>
        <div className="flex items-center gap-2">
          {a.type === 'emergency' && <span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">EMERGENCY</span>}
          <StatusBadge status={a.status} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile icon={Hash} label="Your token" value={a.token_no} big />
        <Tile icon={Megaphone} label="Now serving" value={a.current_token ?? '—'} />
        <Tile icon={Users} label="Patients ahead" value={active || a.status === 'called' ? (a.ahead ?? 0) : '—'} />
        <Tile icon={Hourglass} label="Estimated wait" value={waitText} />
        <Tile icon={Clock} label="Estimated time" value={active ? fmtTime(a.est_time) : '—'} />
        <Tile icon={CalendarDays} label="Appointment date" value={fmtDate(a.date)} />
      </div>
      <p className="mt-3 text-xs text-slate-500">Waiting times are estimates and change as the doctor finishes consultations.</p>
    </div>
  )
}

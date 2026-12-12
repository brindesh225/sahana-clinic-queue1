import { Phone, MapPin, Stethoscope, CheckCircle2, Clock, ExternalLink } from 'lucide-react'
import { CLINIC } from '../config.js'
import { usePublicInfo } from '../lib/hooks.js'
import { PageHeader } from '../components/ui.jsx'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function About() {
  const { info } = usePublicInfo(0)
  const open = info ? DAYS.filter((_, i) => !info.closed_weekdays.includes(i)) : []
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <PageHeader title={`About ${CLINIC.name}`} subtitle="Caring, unhurried consultations — with a queue system that respects your time." />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="text-xl font-bold">Clinic introduction</h2>
          <p className="mt-3 text-slate-600">
            {CLINIC.name} serves families in and around Bantwal. Patients can register once, book a token for any available day,
            and follow the queue live from their phone — so you can wait at home and arrive when it is almost your turn.
          </p>
          <h2 className="mt-8 text-xl font-bold">Clinic services</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {CLINIC.services.map((s) => (
              <li key={s} className="flex items-center gap-2 text-slate-700"><CheckCircle2 className="h-4 w-4 shrink-0 text-sky-600" />{s}</li>
            ))}
          </ul>
        </div>
        <div className="space-y-5">
          <div className="card">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700"><Stethoscope className="h-6 w-6" /></span>
            <h2 className="mt-3 text-xl font-bold">{CLINIC.doctor}</h2>
            <p className="text-sm text-slate-600">Consulting doctor, {CLINIC.name}</p>
          </div>
          <div className="card space-y-3 text-sm">
            <h2 className="text-xl font-bold">Contact &amp; address</h2>
            <a href={`tel:${CLINIC.phone}`} className="flex items-center gap-3 font-semibold text-sky-800"><Phone className="h-5 w-5" />{CLINIC.phone}</a>
            <p className="flex items-start gap-3 text-slate-700"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />{CLINIC.address}</p>
            {info && (
              <p className="flex items-start gap-3 text-slate-700"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
                Consultations from {info.clinic_start.slice(0, 5)} · {open.map((d) => d.slice(0, 3)).join(', ')}</p>
            )}
            <a href={CLINIC.mapsUrl} target="_blank" rel="noreferrer" className="btn-soft w-full"><ExternalLink className="h-4 w-4" />Open in Google Maps</a>
          </div>
        </div>
      </div>
    </div>
  )
}

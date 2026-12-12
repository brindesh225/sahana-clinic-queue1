import { Link } from 'react-router-dom'
import { UserPlus, CalendarPlus, ListOrdered, Siren, Phone, MapPin, Stethoscope, ArrowRight, PauseCircle } from 'lucide-react'
import { CLINIC } from '../config.js'
import { usePublicInfo } from '../lib/hooks.js'
import { configured } from '../lib/supabase.js'
import { Alert } from '../components/ui.jsx'

function NowServing() {
  const { info, error } = usePublicInfo()
  return (
    <div className="rounded-3xl border border-sky-200 bg-white p-6 shadow-soft sm:p-8">
      <p className="text-sm font-medium text-slate-500">Now serving at the clinic</p>
      <p className="mt-2 font-display text-8xl font-extrabold leading-none text-sky-600 sm:text-9xl" aria-live="polite">
        {info ? (info.current_token ?? '—') : '…'}
      </p>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
        <span><b className="text-ink">{info?.waiting_count ?? '—'}</b> waiting today</span>
        {info?.is_paused && <span className="inline-flex items-center gap-1 font-semibold text-amber-700"><PauseCircle className="h-4 w-4" />Queue paused</span>}
        {info && info.current_token == null && !info.is_paused && <span>Consultations have not started</span>}
      </div>
      {error && <p className="mt-3 text-xs text-red-600">Live status unavailable: {error}</p>}
      <Link to="/track" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-sky-700 hover:underline">
        Check my own token <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  )
}

const ACTIONS = [
  { to: '/register', icon: UserPlus, title: 'Patient registration', text: 'First visit? Register once and get your Patient ID.', btn: 'btn-primary' },
  { to: '/book', icon: CalendarPlus, title: 'Book appointment', text: 'Pick a date and get your token. No waiting at the counter.', btn: 'btn-primary' },
  { to: '/track', icon: ListOrdered, title: 'Check queue status', text: 'See who is being served and how long is left for you.', btn: 'btn-primary' },
]

export default function Home() {
  return (
    <>
      <section className="bg-gradient-to-b from-sky-50 via-white to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-12 pt-10 lg:grid-cols-[1.1fr_.9fr] lg:pb-16 lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-3 py-1 text-sm font-medium text-sky-800">
              <Stethoscope className="h-4 w-4" /> {CLINIC.doctor} · Bantwal
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] sm:text-6xl">
              Welcome to {CLINIC.name}.<br />Spend less time waiting.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-slate-600">
              Register, book your token and watch the queue from your phone. Come to the clinic when your turn is near.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary btn-lg"><UserPlus className="h-5 w-5" />Patient registration</Link>
              <Link to="/book" className="btn-soft btn-lg"><CalendarPlus className="h-5 w-5" />Book appointment</Link>
              <Link to="/track" className="btn-outline btn-lg"><ListOrdered className="h-5 w-5" />Check queue status</Link>
            </div>
            <Link to="/book?type=emergency" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100">
              <Siren className="h-4 w-4" /> Emergency? Request an emergency appointment
            </Link>
          </div>
          <NowServing />
        </div>
      </section>

      {!configured && (
        <div className="mx-auto max-w-6xl px-4"><Alert kind="warn">Supabase is not connected yet. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (see README).</Alert></div>
      )}

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-4 md:grid-cols-3">
          {ACTIONS.map(({ to, icon: Icon, title, text }) => (
            <Link key={to} to={to} className="card group transition hover:-translate-y-0.5 hover:border-sky-300">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700"><Icon className="h-5 w-5" /></span>
              <h2 className="mt-4 text-lg font-bold">{title}</h2>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-sky-100 bg-sky-50/50">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold">About the clinic</h2>
            <p className="mt-3 text-slate-600">
              {CLINIC.name} is a neighbourhood clinic in Bantwal run by <b>{CLINIC.doctor}</b>. Our online token system keeps visits
              short and predictable for patients and easier to manage for the doctor.
            </p>
            <Link to="/about" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-sky-700 hover:underline">Read more <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="card space-y-3">
            <h2 className="text-xl font-bold">Contact</h2>
            <a href={`tel:${CLINIC.phone}`} className="flex items-center gap-3 font-semibold text-sky-800"><Phone className="h-5 w-5" />{CLINIC.phone}</a>
            <a href={CLINIC.mapsUrl} target="_blank" rel="noreferrer" className="flex items-start gap-3 text-slate-700 hover:text-sky-800"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />{CLINIC.address}</a>
          </div>
        </div>
      </section>
    </>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Activity, Users, Stethoscope, CheckCircle2, XCircle, UserX, Siren, PauseCircle, PlayCircle, LogOut } from 'lucide-react'
import { supabase, rpc } from '../../lib/supabase.js'
import { useNow } from '../../lib/hooks.js'
import { fmtDate, todayIST } from '../../lib/format.js'
import { Alert, Spinner } from '../../components/ui.jsx'
import { useDoctor } from './useDoctor.js'
import QueueTab from './QueueTab.jsx'
import EmergencyTab from './EmergencyTab.jsx'
import AppointmentsTab from './AppointmentsTab.jsx'
import PatientsTab from './PatientsTab.jsx'
import SettingsTab from './SettingsTab.jsx'
import EditModal from './EditModal.jsx'

const TITLE = document.title

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(ctx.destination)
    o.start(); o.stop(ctx.currentTime + 0.35)
  } catch { /* audio blocked until the first click */ }
}

function Console({ doctor }) {
  const nav = useNavigate()
  useNow(30000)                                   // re-check the date at midnight
  const today = todayIST()
  const [tab, setTab] = useState('queue')
  const [filter, setFilter] = useState('all')
  const [appts, setAppts] = useState([])
  const [eta, setEta] = useState({})
  const [paused, setPaused] = useState(false)
  const [settings, setSettings] = useState(null)
  const [version, setVersion] = useState(0)
  const [live, setLive] = useState(false)
  const [toast, setToast] = useState(null)
  const [editing, setEditing] = useState(null)
  const [loadError, setLoadError] = useState('')
  const prevPending = useRef(null)

  const load = useCallback(async () => {
    try {
      const [a, e, q, s] = await Promise.all([
        supabase.from('appointments').select('*, patients(*)').eq('appointment_date', today).order('sort_order').order('token_no'),
        supabase.rpc('doctor_eta', { p_date: today }),
        supabase.from('queue_state').select('is_paused').eq('queue_date', today).maybeSingle(),
        supabase.from('clinic_settings').select('*').eq('id', 1).single(),
      ])
      for (const r of [a, e, q, s]) if (r.error) throw new Error(r.error.message)
      setAppts(a.data)
      setEta(Object.fromEntries((e.data || []).map((r) => [r.appointment_id, r])))
      setPaused(Boolean(q.data?.is_paused))
      setSettings(s.data)
      setLoadError('')
    } catch (err) { setLoadError(err.message) }
  }, [today])

  // Real-time: any change to appointments / queue / patients refreshes the dashboard.
  useEffect(() => {
    load()
    let timer
    const bump = () => { clearTimeout(timer); timer = setTimeout(() => { load(); setVersion((v) => v + 1) }, 200) }
    const ch = supabase.channel('clinic-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, bump)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queue_state' }, bump)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'patients' }, bump)
      .subscribe((s) => setLive(s === 'SUBSCRIBED'))
    const poll = setInterval(bump, 30000)         // safety net + keeps estimated times fresh
    return () => { clearTimeout(timer); clearInterval(poll); supabase.removeChannel(ch) }
  }, [load])

  const count = (...s) => appts.filter((a) => s.includes(a.status)).length
  const pending = count('emergency_pending')

  // Notify the doctor of new emergency requests (sound + tab title + banner).
  useEffect(() => {
    if (prevPending.current !== null && pending > prevPending.current) beep()
    prevPending.current = pending
    document.title = pending ? `(${pending}) EMERGENCY — Sahana Clinic` : TITLE
    return () => { document.title = TITLE }
  }, [pending])

  const flash = (kind, text) => { setToast({ kind, text }); setTimeout(() => setToast(null), 4500) }
  /** Runs an action, shows a message, refreshes data. Returns true on success. */
  const run = useCallback(async (fn, ok) => {
    try { await fn(); if (ok) flash('success', ok); await load(); setVersion((v) => v + 1); return true }
    catch (e) { flash('error', e.message); return false }
  }, [load])

  async function togglePause() {
    await run(() => rpc('doctor_set_paused', { p_paused: !paused }), paused ? 'Queue resumed' : 'Queue paused')
  }
  async function signOut() { await supabase.auth.signOut(); nav('/doctor/login', { replace: true }) }
  const go = (t, f = 'all') => { setTab(t); setFilter(f) }

  const stats = [
    { label: 'Total today', value: appts.filter((a) => a.status !== 'rejected').length, icon: Activity, tone: 'sky', onClick: () => go('appointments') },
    { label: 'Waiting', value: count('waiting'), icon: Users, tone: 'sky', onClick: () => go('queue') },
    { label: 'Consulting now', value: count('called', 'consulting'), icon: Stethoscope, tone: 'indigo', onClick: () => go('queue') },
    { label: 'Completed', value: count('completed'), icon: CheckCircle2, tone: 'emerald', onClick: () => go('appointments', 'completed') },
    { label: 'Cancelled', value: count('cancelled'), icon: XCircle, tone: 'slate', onClick: () => go('appointments', 'cancelled') },
    { label: 'No-show', value: count('no_show'), icon: UserX, tone: 'orange', onClick: () => go('appointments', 'no_show') },
    { label: 'Emergency requests', value: pending, icon: Siren, tone: 'red', hot: pending > 0, onClick: () => go('emergency') },
  ]
  const TONES = { sky: 'bg-sky-50 text-sky-700', indigo: 'bg-indigo-50 text-indigo-700', emerald: 'bg-emerald-50 text-emerald-700', slate: 'bg-slate-100 text-slate-600', orange: 'bg-orange-50 text-orange-700', red: 'bg-red-100 text-red-700' }
  const TABS = [['queue', "Today's queue"], ['emergency', 'Emergency'], ['appointments', 'Appointments'], ['patients', 'Patients'], ['settings', 'Settings']]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Doctor dashboard</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">
            {doctor.full_name} · {fmtDate(today)}
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${live ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${live ? 'bg-emerald-500' : 'bg-slate-400'}`} />{live ? 'Live' : 'Connecting…'}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <button className={paused ? 'btn-primary' : 'btn-soft'} onClick={togglePause}>
            {paused ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}{paused ? 'Resume queue' : 'Pause queue'}
          </button>
          <button className="btn-outline" onClick={signOut}><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </div>

      {paused && <Alert kind="warn" className="mb-4"><b>Queue is paused.</b> No new patient will be called automatically until you resume.</Alert>}
      {loadError && <Alert kind="error" className="mb-4">{loadError}</Alert>}
      {pending > 0 && tab !== 'emergency' && (
        <button onClick={() => go('emergency')} className="mb-4 flex w-full animate-pulse items-center gap-3 rounded-2xl bg-red-600 p-4 text-left font-semibold text-white">
          <Siren className="h-5 w-5" />{pending} emergency request{pending > 1 ? 's' : ''} waiting for your decision — tap to review
        </button>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {stats.map(({ label, value, icon: Icon, tone, hot, onClick }) => (
          <button key={label} onClick={onClick} className={`card !p-4 text-left transition hover:border-sky-300 ${hot ? '!border-red-400 ring-2 ring-red-200' : ''}`}>
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${TONES[tone]}`}><Icon className="h-4 w-4" /></span>
            <p className="mt-3 font-display text-3xl font-extrabold">{value}</p>
            <p className="text-xs text-slate-500">{label}</p>
          </button>
        ))}
      </div>

      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-sky-100" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${tab === k ? 'border-sky-600 text-sky-800' : 'border-transparent text-slate-500 hover:text-sky-800'}`}>
            {l}{k === 'emergency' && pending > 0 && <span className="ml-2 rounded-full bg-red-600 px-1.5 py-0.5 text-xs text-white">{pending}</span>}
          </button>
        ))}
      </div>

      {tab === 'queue' && <QueueTab appts={appts} eta={eta} paused={paused} settings={settings} run={run} onEdit={setEditing} />}
      {tab === 'emergency' && <EmergencyTab appts={appts} run={run} />}
      {tab === 'appointments' && <AppointmentsTab filter={filter} setFilter={setFilter} version={version} onEdit={setEditing} />}
      {tab === 'patients' && <PatientsTab version={version} />}
      {tab === 'settings' && <SettingsTab settings={settings} run={run} />}

      {editing && <EditModal appt={editing} onClose={() => setEditing(null)} run={run} />}
      {toast && (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md shadow-xl"><Alert kind={toast.kind}>{toast.text}</Alert></div>
      )}
    </div>
  )
}

export default function Dashboard() {
  const { loading, doctor } = useDoctor()
  if (loading) return <div className="flex justify-center py-24 text-sky-600"><Spinner className="!h-8 !w-8" /></div>
  if (!doctor) return <Navigate to="/doctor/login" replace />
  return <Console doctor={doctor} />
}

import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu, Phone, MapPin, X, Siren } from 'lucide-react'
import { CLINIC } from '../config.js'
import { Logo } from './ui.jsx'

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/register', label: 'Register' },
  { to: '/book', label: 'Book appointment' },
  { to: '/track', label: 'Queue status' },
  { to: '/cancel', label: 'Cancel' },
  { to: '/about', label: 'About us' },
]

export default function Layout() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const link = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-sky-100 text-sky-900' : 'text-slate-600 hover:bg-sky-50 hover:text-sky-900'}`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-sky-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
            <Logo />
            <span className="leading-tight">
              <span className="block font-display text-lg font-bold">{CLINIC.name}</span>
              <span className="block text-xs text-slate-500">{CLINIC.doctor}</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {LINKS.map((l) => <NavLink key={l.to} {...l} className={link}>{l.label}</NavLink>)}
            <Link to="/doctor" className="btn-outline ml-2 !py-2">Doctor login</Link>
          </nav>
          <button className="rounded-lg p-2 text-sky-800 hover:bg-sky-50 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-sky-100 bg-white px-4 pb-4 pt-2 lg:hidden" aria-label="Mobile">
            <div className="flex flex-col gap-1">
              {LINKS.map((l) => <NavLink key={l.to} {...l} className={link} onClick={() => setOpen(false)}>{l.label}</NavLink>)}
              <Link to="/doctor" className="btn-outline mt-2" onClick={() => setOpen(false)}>Doctor login</Link>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1"><Outlet key={pathname} /></main>

      <footer className="border-t border-sky-100 bg-sky-50/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-base font-bold text-ink">{CLINIC.name}</p>
            <p className="mt-1 flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />{CLINIC.address}</p>
          </div>
          <div className="flex flex-col gap-1 sm:items-end">
            <a href={`tel:${CLINIC.phone}`} className="flex items-center gap-2 font-semibold text-sky-800"><Phone className="h-4 w-4" />{CLINIC.phone}</a>
            <p className="flex items-center gap-2 text-xs"><Siren className="h-4 w-4 text-red-500" />Life-threatening emergency? Call 108 or 112.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

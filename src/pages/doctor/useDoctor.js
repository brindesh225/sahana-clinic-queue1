import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

/** Current session + whether it belongs to a row in doctor_accounts. */
export function useDoctor() {
  const [state, setState] = useState({ loading: true, doctor: null })
  useEffect(() => {
    let alive = true
    const check = async (session) => {
      if (!session) return alive && setState({ loading: false, doctor: null })
      const { data } = await supabase.from('doctor_accounts').select('*').eq('id', session.user.id).maybeSingle()
      if (alive) setState({ loading: false, doctor: data })
    }
    supabase.auth.getSession().then(({ data }) => check(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { setTimeout(() => check(session), 0) })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])
  return state
}

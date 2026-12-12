import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const configured = Boolean(url && key)
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key')

/** Call a Postgres function; throws Error(message) with the friendly DB message. */
export async function rpc(name, args = {}) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(error.message)
  return data
}

/** Await a supabase-js query builder and throw on error. */
export async function db(query) {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data
}

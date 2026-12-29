import { useSyncExternalStore } from 'react'
import { supabase } from './supabase'

const LLAVE = 'mc_ciudad'
const oyentes = new Set<() => void>()

function leer(): boolean {
  try { return localStorage.getItem(LLAVE) !== 'no' } catch { return true }
}

let ve = leer()

function poner(v: boolean) {
  if (v === ve) return
  ve = v
  try { localStorage.setItem(LLAVE, v ? 'si' : 'no') } catch { }
  oyentes.forEach((f) => f())
}

let espera: ReturnType<typeof setTimeout> | undefined

export function cambiarVerCiudad(v: boolean, enUsuario: boolean) {
  poner(v)
  if (!enUsuario) return
  clearTimeout(espera)
  espera = setTimeout(() => { void supabase.auth.updateUser({ data: { ctl_ciudad: v } }) }, 600)
}

export function verCiudadDelUsuario(v: unknown) {
  if (typeof v === 'boolean') poner(v)
}

export function useVerCiudad(): boolean {
  return useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f) } }, () => ve)
}

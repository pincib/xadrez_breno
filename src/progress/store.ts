import { useSyncExternalStore } from 'react'
import { apply, dayKey, EMPTY, levelInfo, type Event, type Progress } from './rules'

// Modo convidado: progresso no localStorage. A Fase 6 sincroniza com o Supabase (ver src/cloud).
const KEY = 'xm.progress'
let state: Progress = load()
const subs = new Set<() => void>()
export type Toast = { gained: number; newBadges: string[]; levelUp: boolean }
let toastListener: ((t: Toast) => void) | null = null

function load(): Progress {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return EMPTY
  }
}

export function setProgress(p: Progress) {
  state = p
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* sem storage: vale só nesta sessão */
  }
  subs.forEach((f) => f())
}

export const getProgress = () => state
export const useProgress = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), getProgress)
export const onToast = (f: (t: Toast) => void) => (toastListener = f)

export function record(e: Event) {
  const before = state
  const r = apply(state, e, dayKey())
  setProgress(r.p)
  const levelUp = levelInfo(r.p.xp).level > levelInfo(before.xp).level
  if (r.gained || r.newBadges.length) toastListener?.({ gained: r.gained, newBadges: r.newBadges, levelUp })
  return r
}

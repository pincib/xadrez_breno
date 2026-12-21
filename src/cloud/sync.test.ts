import { describe, expect, it, vi } from 'vitest'

let release!: () => void
const gate = new Promise<void>((r) => (release = r))

// Query encadeável e "thenable": a leitura de profiles espera o `gate`.
const query = (slow: boolean, data: unknown) => {
  const q: any = new Proxy({}, {
    get: (_, k) => {
      if (k === 'then') return (res: any) => (slow ? gate : Promise.resolve()).then(() => res({ data, error: null }))
      return () => q
    },
  })
  return q
}
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
    from: (t: string) => query(t === 'profiles', t === 'profiles' ? { xp: 100, streak_count: 1, last_active_date: '2020-01-01' } : []),
  }),
}))
vi.stubEnv('VITE_SUPABASE_URL', 'http://x')
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'k')

describe('sync', () => {
  it('não perde XP ganho durante a sincronização', async () => {
    const { sync } = await import('./sync')
    const { getProgress, setProgress } = await import('../progress/store')
    setProgress({ ...getProgress(), xp: 10, cloudBase: 0 })
    const p = sync()
    await new Promise((r) => setTimeout(r, 0))
    setProgress({ ...getProgress(), xp: getProgress().xp + 25 })
    release()
    await p
    expect(getProgress().xp).toBe(135) // nuvem 100 + local 10 + 25 novos
  })
})

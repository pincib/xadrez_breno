import type { User } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { setProgress } from '../progress/store'
import { EMPTY } from '../progress/rules'
import { supabase, sync } from './sync'

export function Account() {
  const [user, setUser] = useState<User | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const { data } = supabase.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase)
    return (
      <div className="card text-sm">
        <p className="font-display text-base font-extrabold text-navy">Conta na nuvem</p>
        <p className="text-ink/70">Modo convidado: seu progresso fica salvo neste aparelho. Para sincronizar entre aparelhos, configure o Supabase (veja o README).</p>
      </div>
    )

  async function run(f: () => Promise<unknown>, ok: string) {
    setBusy(true)
    setMsg('')
    try {
      await f()
      setMsg(ok)
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function auth(kind: 'in' | 'up') {
    const sb = supabase!
    const { error } = kind === 'in'
      ? await sb.auth.signInWithPassword({ email, password })
      : await sb.auth.signUp({ email, password })
    if (error) throw error
    if (kind === 'in') await sync()
  }

  // envia o pendente e limpa o aparelho: outra conta não herda este progresso
  async function signOut() {
    await sync()
    await supabase!.auth.signOut()
    setProgress(EMPTY)
  }

  return (
    <div className="card flex flex-col gap-2 text-sm">
      <p className="font-display text-base font-extrabold text-navy">Conta na nuvem</p>
      {user ? (
        <>
          <p>Conectado como <b>{user.email}</b>.</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-sky" disabled={busy} onClick={() => run(sync, 'Progresso sincronizado!')}>Sincronizar agora</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(signOut, 'Você saiu. Progresso salvo na conta.')}>Sair</button>
          </div>
        </>
      ) : (
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); run(() => auth('in'), 'Bem-vindo de volta! Progresso sincronizado.') }}>
          <p className="text-ink/70">Entre para guardar seu progresso na nuvem. O que você fez como convidado é somado à conta.</p>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e-mail" autoComplete="email"
            className="rounded-xl border-2 border-line px-3 py-2" aria-label="E-mail" />
          <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="senha" autoComplete="current-password"
            className="rounded-xl border-2 border-line px-3 py-2" aria-label="Senha" />
          <div className="flex gap-2">
            <button type="submit" className="btn btn-navy" disabled={busy}>Entrar</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => run(() => auth('up'), 'Conta criada! Confirme pelo e-mail e depois entre.')}>Criar conta</button>
          </div>
        </form>
      )}
      {msg && <p className="rounded-xl bg-sky/10 p-3">{msg}</p>}
    </div>
  )
}

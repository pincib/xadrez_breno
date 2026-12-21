import { lazy, Suspense, useState } from 'react'
import { askNvidia, DEFAULT_MODEL, getNvidiaConfig, saveNvidiaConfig } from '../ai/nvidia'
import { isSoundOn, setSoundOn } from '../game/sounds'
import { BadgeMedal } from '../components/BadgeMedal'
import { Icon } from '../components/Icon'
import { BADGES, currentStreak, dayKey, levelInfo, st } from '../progress/rules'
import { useProgress } from '../progress/store'

const Account = lazy(() => import('../cloud/Account').then((m) => ({ default: m.Account })))

export function Profile({ onReview }: { onReview: (pgn: string, color: 'w' | 'b') => void }) {
  const p = useProgress()
  const lv = levelInfo(p.xp)
  const s = st(p)
  const [sound, setSound] = useState(isSoundOn())

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 p-4 lg:p-8">
      <div className="card flex flex-wrap items-center gap-4">
        <span className="grid size-16 place-items-center rounded-2xl bg-navy text-gold"><Icon name="user" className="size-8" /></span>
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy">Perfil</h1>
          <p className="font-display font-bold text-ink/70">Nível {lv.level} — {lv.title} · {p.xp.toLocaleString('pt-BR')} XP</p>
        </div>
      </div>

      <section>
        <h2 className="mb-2 font-display text-xl font-extrabold text-navy">Estatísticas</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            ['pawn', 'Partidas', s.games], ['trophy', 'Vitórias', s.wins], ['crown', 'Vitórias por mate', s.mates],
            ['shield', 'Partidas sem Capivara', s.cleanGames], ['sparkles', 'Lances brilhantes', s.brilliants],
            ['robot', 'Bots vencidos', `${s.botWins.length}/5`], ['puzzle', 'Puzzles', p.puzzles.length], ['flame', 'Melhor ofensiva', Math.max(s.bestStreak, currentStreak(p, dayKey()))],
          ] as const).map(([icon, label, value]) => (
            <div key={label} className="card flex items-center gap-2">
              <Icon name={icon} className="size-6 text-sky-dark" />
              <div><p className="font-display text-xl font-extrabold leading-none text-navy">{value}</p><p className="text-xs text-ink/60">{label}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-display text-xl font-extrabold text-navy">Conquistas <span className="text-base text-ink/50">{p.badges.length}/{BADGES.length}</span></h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {BADGES.map((b) => {
            const has = p.badges.includes(b.id)
            return (
              <div key={b.id} className={`card flex flex-col items-center gap-1 text-center ${has ? 'border-gold bg-gold/10' : ''}`}>
                <BadgeMedal icon={b.icon} unlocked={has} />
                <div className={`font-display font-extrabold leading-tight ${has ? 'text-navy' : 'text-ink/50'}`}>{b.name}</div>
                <div className="text-xs text-ink/60">{b.desc}</div>
              </div>
            )
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-display text-xl font-extrabold text-navy">Histórico de partidas</h2>
        {p.games.length === 0 ? <p className="text-ink/60">Nenhuma partida ainda.</p> : (
          <div className="card flex flex-col divide-y divide-line">
            {p.games.slice(0, 20).map((g) => (
              <div key={g.id} className="flex items-center justify-between gap-2 py-2">
                <span>{new Date(g.date).toLocaleDateString('pt-BR')} · {g.mode === 'bot' ? `vs Bot ${g.botLevel}` : '2 jogadores'} · <b>{g.result}</b></span>
                <button type="button" className="btn btn-ghost text-sm" onClick={() => onReview(g.pgn, g.playerColor)}>Revisar</button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xl font-extrabold text-navy">Configurações</h2>
        <label className="card flex items-center gap-2 font-medium">
          <input type="checkbox" checked={sound} onChange={(e) => { setSoundOn(e.target.checked); setSound(e.target.checked) }} className="size-5 accent-navy" />
          Efeitos sonoros
        </label>
        <AiSettings />
        <Suspense fallback={null}><Account /></Suspense>
      </section>
    </div>
  )
}

/** Tutor com IA (opcional) — NVIDIA. O tutor da partida usa explainMove() com essa configuração. */
function AiSettings() {
  const cfg = getNvidiaConfig()
  const [key, setKey] = useState(cfg.key)
  const [model, setModel] = useState(cfg.model)
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)

  async function test() {
    saveNvidiaConfig(key, model)
    setBusy(true)
    try {
      setAnswer(await askNvidia('Diga em uma frase uma dica de xadrez para iniciantes.'))
    } catch (e) {
      setAnswer((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card flex flex-col gap-2 text-sm">
      <p className="font-display text-base font-extrabold text-navy">Tutor com IA (NVIDIA, opcional)</p>
      <p className="text-ink/70">Com a chave, aparece o botão "Explicar com IA" no tutor. A chave fica salva só neste aparelho e quem usar este navegador consegue lê-la.</p>
      <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="nvapi-..." autoComplete="off"
        className="rounded-xl border-2 border-line px-3 py-2" aria-label="Chave da API NVIDIA" />
      <input value={model} onChange={(e) => setModel(e.target.value)} placeholder={DEFAULT_MODEL}
        className="rounded-xl border-2 border-line px-3 py-2 font-mono" aria-label="Modelo" />
      <div className="flex gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => { saveNvidiaConfig(key, model); setAnswer('Salvo.') }}>Salvar</button>
        <button type="button" className="btn btn-sky" disabled={!key || busy} onClick={test}>{busy ? 'Testando…' : 'Testar'}</button>
      </div>
      {answer && <p className="rounded-xl bg-sky/10 p-3">{answer}</p>}
    </div>
  )
}

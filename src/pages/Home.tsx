import type { Page } from '../App'
import { BadgeMedal } from '../components/BadgeMedal'
import { Icon, type IconName } from '../components/Icon'
import { tipOfDay } from '../content/tips'
import { LESSONS } from '../lessons/lessons'
import { BADGES, currentStreak, dayKey, levelInfo, MISSIONS, st } from '../progress/rules'
import { useProgress } from '../progress/store'
import { PUZZLES } from '../puzzles/puzzles'

export function Home({ go }: { go: (p: Page) => void }) {
  const p = useProgress()
  const today = dayKey()
  const lv = levelInfo(p.xp)
  const stats = st(p)
  const daily = p.daily.date === today ? p.daily : { botGames: 0, cleanPuzzles: 0, lessons: 0, claimed: [] as string[], date: today }
  const progressOf = { bot: [daily.botGames, 1], puzzles: [daily.cleanPuzzles, 3], lesson: [daily.lessons, 1] } as const
  const missionIcon: Record<string, IconName> = { bot: 'robot', puzzles: 'puzzle', lesson: 'book' }
  const nextLesson = LESSONS.find((l) => !p.lessons.includes(l.id))
  const recentBadges = BADGES.filter((b) => p.badges.includes(b.id)).slice(-4)
  const nextBadge = BADGES.find((b) => !p.badges.includes(b.id))
  const winRate = stats.games ? Math.round((stats.wins / stats.games) * 100) : 0

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 p-4 lg:p-8">
      <div className="card flex flex-wrap items-center gap-4">
        <img src="/sprites/tutor_apresentando.svg" alt="" className="size-20" />
        <div className="min-w-48 flex-1">
          <p className="text-sm font-bold text-purple">Bem-vindo de volta!</p>
          <p className="font-display text-xl font-extrabold text-navy">Nível {lv.level} — {lv.title}</p>
          <div className="mt-1 h-4 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={lv.into} aria-valuemax={lv.need}>
            <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${(lv.into / lv.need) * 100}%` }} />
          </div>
          <p className="mt-1 text-sm text-ink/60">{lv.into}/{lv.need} XP para o próximo nível · {p.xp.toLocaleString('pt-BR')} XP no total</p>
        </div>
        <div className="flex gap-4 text-center">
          <div>
            <p className="inline-flex items-center gap-1 font-display text-3xl font-extrabold text-orange"><Icon name="flame" className="size-7" /> {currentStreak(p, today)}</p>
            <p className="text-xs text-ink/60">dias seguidos</p>
          </div>
          <div>
            <p className="inline-flex items-center gap-1 font-display text-3xl font-extrabold text-gold-dark"><Icon name="trophy" className="size-7" /> {Math.max(stats.bestStreak, currentStreak(p, today))}</p>
            <p className="text-xs text-ink/60">melhor ofensiva</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon="pawn" label="Partidas" value={stats.games} sub={`${winRate}% de vitórias`} />
        <Stat icon="puzzle" label="Puzzles" value={p.puzzles.length} sub={`de ${PUZZLES.length}`} />
        <Stat icon="book" label="Aulas" value={p.lessons.length} sub={`de ${LESSONS.length}`} />
        <Stat icon="medal" label="Conquistas" value={p.badges.length} sub={`de ${BADGES.length}`} />
      </div>

      <section>
        <h2 className="mb-2 font-display text-xl font-extrabold text-navy">Missões do dia</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {MISSIONS.map((m) => {
            const [have, need] = progressOf[m.id as keyof typeof progressOf]
            const done = daily.claimed.includes(m.id)
            return (
              <div key={m.id} className={`card flex flex-col gap-2 ${done ? 'border-success bg-success/10' : ''}`}>
                <div className="flex items-center gap-2">
                  <span className={`grid size-9 place-items-center rounded-xl text-white ${done ? 'bg-success' : 'bg-navy'}`}><Icon name={done ? 'check' : missionIcon[m.id]} /></span>
                  <p className="font-medium leading-tight">{m.text}</p>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-success" style={{ width: `${Math.min(1, have / need) * 100}%` }} />
                </div>
                <p className="text-sm font-bold text-gold-dark">{done ? 'Concluída' : `${Math.min(have, need)}/${need} · +${m.xp} XP`}</p>
              </div>
            )
          })}
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        <button type="button" onClick={() => go(nextLesson ? 'Aulas' : 'Puzzles')}
          className="card flex items-center gap-4 border-b-4 border-navy-dark bg-navy text-left text-white hover:bg-navy-light">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15"><Icon name={nextLesson?.icon ?? 'puzzle'} className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-gold">Continuar aprendendo</span>
            <span className="block font-display text-lg font-extrabold leading-tight">{nextLesson ? nextLesson.title : 'Treine com puzzles'}</span>
            <span className="block text-sm text-white/70">{nextLesson ? nextLesson.summary : 'Você concluiu todas as aulas!'}</span>
          </span>
          <Icon name="arrowRight" />
        </button>
        <div className="card flex gap-3 border-gold bg-gold/10">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gold text-navy"><Icon name="bulb" className="size-6" /></span>
          <div>
            <p className="text-sm font-bold text-gold-dark">Dica do dia</p>
            <p className="font-medium">{tipOfDay()}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Shortcut icon="robot" title="Jogar vs Bot" text="5 níveis, do Aprendiz ao Mestre" onClick={() => go('Jogar')} />
        <Shortcut icon="puzzle" title="Puzzles" text="180 táticas em 6 temas" onClick={() => go('Puzzles')} />
        <Shortcut icon="users" title="2 Jogadores" text="Na mesma tela, com coach" onClick={() => go('Jogar')} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-display text-lg font-extrabold text-navy">Últimas partidas</h2>
          {p.games.length === 0 ? <p className="text-sm text-ink/60">Nenhuma partida ainda. Que tal começar contra o Aprendiz?</p> : (
            <ul className="flex flex-col gap-1 text-sm">
              {p.games.slice(0, 5).map((g) => {
                const won = (g.result === '1-0' && g.playerColor === 'w') || (g.result === '0-1' && g.playerColor === 'b')
                const draw = g.result === '1/2-1/2'
                return (
                  <li key={g.id} className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${won ? 'bg-success' : draw ? 'bg-ink/40' : 'bg-coral'}`} />
                    <span className="flex-1">{g.mode === 'bot' ? `vs Bot ${g.botLevel}` : '2 jogadores'}</span>
                    <span className="text-ink/60">{new Date(g.date).toLocaleDateString('pt-BR')}</span>
                    <b>{g.mode === 'local' ? g.result : won ? 'Vitória' : draw ? 'Empate' : 'Derrota'}</b>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <section className="card">
          <h2 className="mb-2 font-display text-lg font-extrabold text-navy">Conquistas</h2>
          <div className="flex flex-wrap gap-2">
            {recentBadges.map((b) => <span key={b.id} title={b.name}><BadgeMedal icon={b.icon} unlocked size="size-12" /></span>)}
            {recentBadges.length === 0 && <p className="text-sm text-ink/60">Nenhuma ainda.</p>}
          </div>
          {nextBadge && (
            <p className="mt-2 flex items-center gap-2 text-sm text-ink/70">
              <Icon name="target" className="size-4" /> Próxima: <b>{nextBadge.name}</b> — {nextBadge.desc}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

function Stat({ icon, label, value, sub }: { icon: IconName; label: string; value: number; sub: string }) {
  return (
    <div className="card flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky/15 text-sky-dark"><Icon name={icon} /></span>
      <div>
        <p className="font-display text-2xl font-extrabold leading-none text-navy">{value}</p>
        <p className="text-xs text-ink/60">{label} · {sub}</p>
      </div>
    </div>
  )
}

function Shortcut({ icon, title, text, onClick }: { icon: IconName; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="card flex items-center gap-3 border-b-4 text-left hover:border-sky">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-white"><Icon name={icon} /></span>
      <span>
        <span className="block font-display text-lg font-extrabold text-navy">{title}</span>
        <span className="block text-sm text-ink/60">{text}</span>
      </span>
    </button>
  )
}

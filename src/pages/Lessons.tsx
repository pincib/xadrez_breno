import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { useMemo, useState } from 'react'
import { Board } from '../components/Board'
import { Icon } from '../components/Icon'
import { playSound } from '../game/sounds'
import { LESSONS, TRACKS, matches, type Lesson } from '../lessons/lessons'
import { record, useProgress } from '../progress/store'

export function Lessons() {
  const progress = useProgress()
  const [open, setOpen] = useState<Lesson | null>(null)
  if (open) return <LessonView lesson={open} onExit={() => setOpen(null)} />

  const doneCount = LESSONS.filter((l) => progress.lessons.includes(l.id)).length
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy">Aulas</h1>
          <p className="text-ink/70">Lições curtas e práticas: você aprende jogando no tabuleiro. Cada aula concluída vale 30 XP.</p>
        </div>
        <p className="font-display font-extrabold text-purple">{doneCount}/{LESSONS.length} concluídas</p>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-purple transition-all" style={{ width: `${(doneCount / LESSONS.length) * 100}%` }} />
      </div>
      {TRACKS.map((t) => {
        const list = LESSONS.filter((l) => l.track === t.id)
        return (
          <section key={t.id} className="flex flex-col gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-navy">{t.title}</h2>
              <p className="text-ink/70">{t.summary} {list.filter((l) => progress.lessons.includes(l.id)).length}/{list.length} concluídas.</p>
            </div>
            <ol className="flex flex-col gap-3 border-l-4 border-line pl-4">
              {list.map((l, i) => {
                const done = progress.lessons.includes(l.id)
                // trilha: libera a aula quando a anterior da mesma trilha foi concluída
                const locked = !done && i > 0 && !progress.lessons.includes(list[i - 1].id)
                const tasks = l.steps.filter((s) => s.expect).length
                return (
                  <li key={l.id}>
                    <button type="button" onClick={() => setOpen(l)} disabled={locked}
                      className="card flex w-full items-start gap-4 border-b-4 text-left transition hover:border-purple disabled:opacity-50 disabled:hover:border-line">
                      <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-white ${done ? 'bg-success' : locked ? 'bg-ink/40' : 'bg-purple'}`}>
                        <Icon name={done ? 'check' : locked ? 'lock' : l.icon} className="size-7" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-purple">Etapa {i + 1} · {l.steps.length} passos · {tasks} exercícios{locked && ' · conclua a anterior'}</span>
                        <span className="block font-display text-lg font-extrabold leading-tight text-navy">{l.title}</span>
                        <span className="mt-1 block text-sm text-ink/70">{l.summary}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}

function LessonView({ lesson, onExit }: { lesson: Lesson; onExit: () => void }) {
  const [i, setI] = useState(0)
  const [fen, setFen] = useState(lesson.steps[0].fen)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [finished, setFinished] = useState<number | null>(null)
  const step = lesson.steps[i]
  const game = useMemo(() => new Chess(fen), [fen])
  const isTask = !!step?.expect
  const canContinue = !isTask || msg?.ok

  function onMove(from: Square, to: Square, promotion?: PieceSymbol) {
    if (matches(step, from + to)) {
      const g = new Chess(fen)
      g.move({ from, to, promotion })
      setFen(g.fen())
      playSound(g.isCheckmate() ? 'end' : 'move')
      setMsg({ ok: true, text: step.done ?? 'Muito bem!' })
    } else {
      playSound('capture')
      setMsg({ ok: false, text: 'Quase! Releia a instrução e tente de novo.' })
    }
  }

  function next() {
    if (i + 1 < lesson.steps.length) {
      setI(i + 1)
      setFen(lesson.steps[i + 1].fen)
      setMsg(null)
    } else {
      setFinished(record({ type: 'lesson', id: lesson.id, totalLessons: LESSONS.length }).gained)
    }
  }

  if (finished !== null)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 p-8 text-center">
        <img src="/sprites/tutor_joinha.svg" alt="" className="size-40" />
        <h2 className="font-display text-3xl font-extrabold text-navy">Aula concluída!</h2>
        {finished > 0 && <p className="text-lg font-bold text-gold-dark">+{finished} XP</p>}
        <button type="button" className="btn btn-navy" onClick={onExit}>Voltar às aulas</button>
      </div>
    )

  return (
    <div className="lg:grid lg:grid-cols-[1fr_380px]">
      <main className="mx-auto flex w-full max-w-[min(80vh,680px)] flex-col gap-3 p-3 lg:p-6">
        <div className="h-4 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-purple transition-all" style={{ width: `${(i / lesson.steps.length) * 100}%` }} />
        </div>
        <Board game={game} orientation="w" arrows={msg?.ok ? [] : step.arrows} disabled={!isTask || msg?.ok} onMove={onMove} />
      </main>
      <section className="flex flex-col gap-3 p-3 lg:p-6">
        <div className="card flex flex-col gap-3" aria-live="polite">
          <div className="flex items-center gap-3">
            <img src={`/sprites/tutor_${msg?.ok ? 'joinha' : msg ? 'pensando' : 'explicando'}.svg`} alt="" className="size-16" />
            <p className="text-sm font-bold text-purple">{lesson.title} · passo {i + 1}/{lesson.steps.length}</p>
          </div>
          <p className="text-lg">{step.text}</p>
          {msg && <p className={`rounded-xl p-3 font-medium ${msg.ok ? 'bg-success/15' : 'bg-coral/15'}`}>{msg.text}</p>}
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-navy" disabled={!canContinue} onClick={next}>
            {i + 1 < lesson.steps.length ? <span className="inline-flex items-center gap-1">Continuar <Icon name="arrowRight" className="size-4" /></span> : 'Concluir aula'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onExit}>Sair</button>
        </div>
      </section>
    </div>
  )
}

import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Board, type Arrow } from '../components/Board'
import { Icon } from '../components/Icon'
import { playSound } from '../game/sounds'
import { record, useProgress } from '../progress/store'
import { checkMove, playUci, PUZZLES, startFen, THEMES, type Puzzle, type Theme } from '../puzzles/puzzles'
import { pt } from '../tutor/tutor'

const SESSION = 5

export function Puzzles() {
  const progress = useProgress()
  const [theme, setTheme] = useState<Theme | 'all'>('all')
  const [session, setSession] = useState<Puzzle[] | null>(null)

  function start() {
    const pool = PUZZLES.filter((p) => theme === 'all' || p.theme === theme)
    // não resolvidos primeiro, embaralhados
    const shuffled = [...pool].sort(() => Math.random() - 0.5).sort((a, b) => +progress.puzzles.includes(a.id) - +progress.puzzles.includes(b.id))
    setSession(shuffled.slice(0, SESSION))
  }

  if (session) return <Session puzzles={session} onExit={() => setSession(null)} />

  const themes = Object.keys(THEMES) as Theme[]
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4 lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy">Puzzles Táticos</h1>
          <p className="text-ink/70">Posições reais de partidas (base do Lichess). O adversário faz um lance e você encontra a resposta. Séries de {SESSION}: 10 XP por acerto de primeira.</p>
        </div>
        <p className="font-display font-extrabold text-purple">{progress.puzzles.length}/{PUZZLES.length} resolvidos</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(['all', ...themes] as const).map((t) => {
          const list = PUZZLES.filter((p) => t === 'all' || p.theme === t)
          const solved = list.filter((p) => progress.puzzles.includes(p.id)).length
          const ratings = list.map((p) => p.rating)
          return (
            <button key={t} type="button" onClick={() => setTheme(t)} aria-pressed={theme === t}
              className={`card flex gap-3 text-left transition ${theme === t ? 'border-purple bg-purple/10' : 'hover:border-purple/50'}`}>
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-purple text-white">
                <Icon name={t === 'all' ? 'puzzle' : THEMES[t].icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-extrabold text-navy">{t === 'all' ? 'Todos os temas' : THEMES[t].name}</span>
                <span className="block text-sm text-ink/70">{t === 'all' ? 'Uma mistura de todos os temas.' : THEMES[t].tip}</span>
                <span className="mt-2 block h-2 overflow-hidden rounded-full bg-line">
                  <span className="block h-full rounded-full bg-success" style={{ width: `${(solved / list.length) * 100}%` }} />
                </span>
                <span className="mt-1 block text-xs text-ink/60">{solved}/{list.length} resolvidos · dificuldade {Math.min(...ratings)}–{Math.max(...ratings)}</span>
              </span>
            </button>
          )
        })}
      </div>
      <button type="button" className="btn btn-navy self-start text-lg" onClick={start}>Começar série de {SESSION}</button>
    </div>
  )
}

function Session({ puzzles, onExit }: { puzzles: Puzzle[]; onExit: () => void }) {
  const [index, setIndex] = useState(0)
  const [fen, setFen] = useState(puzzles[0].fen)
  const [step, setStep] = useState(0)
  const [state, setState] = useState<'playing' | 'wrong' | 'solved' | 'shown'>('playing')
  const [firstTry, setFirstTry] = useState(true)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [score, setScore] = useState({ xp: 0, clean: 0 })
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square }>()
  const game = useMemo(() => new Chess(fen), [fen])
  const p = puzzles[index]
  const done = index >= puzzles.length

  // o adversário faz o primeiro lance (formato Lichess), depois é a vez do jogador
  useEffect(() => {
    if (!p) return
    const t = setTimeout(() => {
      setFen(startFen(p))
      setLastMove({ from: p.setup.slice(0, 2) as Square, to: p.setup.slice(2, 4) as Square })
      playSound('move')
    }, 700)
    return () => clearTimeout(t)
  }, [p])

  function onMove(from: Square, to: Square, promotion?: PieceSymbol) {
    const uci = from + to + (promotion ?? '')
    const v = checkMove(p, step, fen, uci)
    if (v === 'wrong') {
      playSound('capture')
      setFirstTry(false)
      setState('wrong')
      return
    }
    const g = new Chess(fen)
    g.move({ from, to, promotion })
    setLastMove({ from, to })
    setArrows([])
    if (v === 'solved') {
      setFen(g.fen())
      playSound('end')
      setState('solved')
      const r = record({ type: 'puzzle', id: p.id, theme: p.theme, firstTry })
      setScore((s) => ({ xp: s.xp + r.gained, clean: s.clean + +firstTry }))
      return
    }
    playSound('move')
    setFen(g.fen())
    setState('playing')
    // resposta automática do oponente
    const reply = p.solution[step + 1]
    setTimeout(() => {
      playUci(g, reply)
      setLastMove({ from: reply.slice(0, 2) as Square, to: reply.slice(2, 4) as Square })
      playSound('move')
      setFen(g.fen())
      setStep(step + 2)
    }, 450)
  }

  function showSolution() {
    setFirstTry(false)
    setState('shown')
    const u = p.solution[step]
    setArrows([{ from: u.slice(0, 2) as Square, to: u.slice(2, 4) as Square, color: 'green' }])
  }

  function next() {
    const n = index + 1
    setIndex(n)
    if (n < puzzles.length) {
      setFen(puzzles[n].fen)
      setStep(0)
      setState('playing')
      setFirstTry(true)
      setArrows([])
      setLastMove(undefined)
    }
  }

  if (done)
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 p-8 text-center">
        <img src="/sprites/tutor_joinha.svg" alt="" className="size-40" />
        <h2 className="font-display text-3xl font-extrabold text-navy">Série concluída!</h2>
        <p className="text-lg">{score.clean} de {puzzles.length} de primeira · <b className="text-gold-dark">+{score.xp} XP</b></p>
        <button type="button" className="btn btn-navy" onClick={onExit}>Voltar aos temas</button>
      </div>
    )

  const turn = new Chess(p.fen).turn() === 'w' ? 'b' : 'w' // o jogador é quem responde ao lance inicial
  const waiting = game.fen() === new Chess(p.fen).fen()
  const solutionSan = (() => {
    const g = new Chess(startFen(p))
    return p.solution.map((u) => pt(playUci(g, u).san)).join(' ')
  })()

  return (
    <div className="lg:grid lg:grid-cols-[1fr_380px]">
      <main className="mx-auto flex w-full max-w-[min(80vh,680px)] flex-col gap-3 p-3 lg:p-6">
        <div className="h-4 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={index} aria-valuemax={puzzles.length}>
          <div className="h-full rounded-full bg-success transition-all" style={{ width: `${(index / puzzles.length) * 100}%` }} />
        </div>
        <Board game={game} orientation={turn} lastMove={lastMove} arrows={arrows} disabled={state === 'solved' || game.turn() !== turn} onMove={onMove} />
      </main>
      <section className="flex flex-col gap-3 p-3 lg:p-6">
        <div className={`card flex flex-col gap-2 ${state === 'solved' ? 'border-success bg-success/10' : state === 'wrong' ? 'border-coral bg-coral/10' : ''}`} aria-live="polite">
          <div className="flex items-center gap-3">
            <img src={`/sprites/tutor_${state === 'solved' ? 'joinha' : state === 'wrong' ? 'pensando' : 'explicando'}.svg`} alt="" className="size-16" />
            <div>
              <p className="text-sm font-bold text-purple">{THEMES[p.theme].name} · {index + 1}/{puzzles.length}</p>
              <p className="font-display text-xl font-extrabold text-navy">
                {state === 'solved' ? 'Correto!' : state === 'wrong' ? 'Não é esse…' : waiting ? 'Veja o lance do adversário…' : `${turn === 'w' ? 'Brancas' : 'Pretas'} jogam`}
              </p>
            </div>
          </div>
          <p>{state === 'wrong' ? 'Tente de novo ou veja a solução.' : state === 'solved' ? `Solução: ${solutionSan}` : THEMES[p.theme].tip}</p>
          {state === 'shown' && <p className="font-medium">Jogue o lance da seta verde para continuar.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {state === 'solved' ? (
            <button type="button" className="btn btn-navy" onClick={next}><span className="inline-flex items-center gap-1">Próximo <Icon name="arrowRight" className="size-4" /></span></button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={showSolution} disabled={waiting}>Ver solução</button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onExit}>Sair</button>
        </div>
      </section>
    </div>
  )
}

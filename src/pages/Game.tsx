import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { useEffect, useRef, useState } from 'react'
import { explainMove, getNvidiaConfig } from '../ai/nvidia'
import { Board, type Arrow } from '../components/Board'
import { ClsBadge, CLS_STYLE, CoachSections } from '../components/CoachPanel'
import { Icon } from '../components/Icon'
import { analyze, judgeMove, type Feedback } from '../engine/analysis'
import { BOT_LEVELS, botMove, pickMove } from '../engine/bot'
import { getEngine } from '../engine/engine'
import { material, openingName } from '../game/info'
import { playSound } from '../game/sounds'
import { statusText } from '../game/status'
import { cpText, lineText } from '../tutor/coach'
import { GOOD, hintText, pt, type Classification } from '../tutor/tutor'

export type GameResult = { mode: 'bot' | 'local'; result: string; pgn: string; playerColor: 'w' | 'b'; botLevel?: number; feedbacks: (Classification | undefined)[]; mate: boolean; moves: number }

function evalText(cp: number) {
  if (Math.abs(cp) >= 9000) return `${cp > 0 ? 'Brancas' : 'Pretas'} têm mate forçado`
  const p = Math.abs(cp) / 100
  if (p < 0.3) return 'Posição equilibrada'
  return `${cp > 0 ? 'Brancas' : 'Pretas'} com vantagem de ~${p.toFixed(1).replace('.', ',')} peão${p >= 1.5 ? 's' : ''}`
}

function EvalBar({ cp, vertical }: { cp: number; vertical?: boolean }) {
  const white = 50 + 50 * Math.tanh(cp / 600)
  return (
    <div title={evalText(cp)} aria-label={evalText(cp)} role="img"
      className={`relative overflow-hidden rounded-full bg-navy ${vertical ? 'w-4' : 'h-2.5 w-full'}`}>
      {/* posição absoluta: a altura em % funciona mesmo com o pai esticado pelo flex */}
      <div className="absolute bottom-0 left-0 bg-[#F7F0DA] transition-all duration-500"
        style={vertical ? { height: `${white}%`, width: '100%' } : { width: `${white}%`, height: '100%' }} />
    </div>
  )
}

function readPref(key: string, def: boolean) {
  try {
    const v = localStorage.getItem(key)
    return v === null ? def : v === '1'
  } catch {
    return def
  }
}

export function Game({ onFinish, onReview }: { onFinish?: (r: GameResult) => void; onReview?: (pgn: string, playerColor: 'w' | 'b') => void }) {
  const [game] = useState(() => new Chess())
  const gen = useRef(0) // invalida respostas assíncronas antigas após voltar/reiniciar
  const epoch = useRef(0) // só newGame/undo o incrementam (gen também sobe a cada lance)
  const [, rerender] = useState(0)
  const refresh = () => rerender((n) => n + 1)

  const [mode, setMode] = useState<'bot' | 'local'>('bot')
  const [level, setLevel] = useState(BOT_LEVELS[0])
  const [pickLevel, setPickLevel] = useState(BOT_LEVELS[0])
  const [player, setPlayer] = useState<'w' | 'b'>('w')
  const [pickColor, setPickColor] = useState<'w' | 'b' | 'r'>('w')
  const [tutorOn, setTutorOn] = useState(true)
  const [autoFlip, setAutoFlip] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [evalCp, setEvalCp] = useState(0)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [feedbacks, setFeedbacks] = useState<(Classification | undefined)[]>([])
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [resigned, setResigned] = useState(false)
  const [coachOpen, setCoachOpen] = useState(() => readPref('xm.coachOpen', true))

  const fen = game.fen()
  const history = game.history({ verbose: true })
  const over = game.isGameOver() || resigned
  const botTurn = mode === 'bot' && game.turn() !== player
  const orientation = mode === 'local' ? (autoFlip ? game.turn() : flipped ? 'b' : 'w') : flipped ? (player === 'w' ? 'b' : 'w') : player
  const mat = material(game)
  const opening = openingName(history.map((m) => m.san))

  const finished = useRef(false)
  const botFor = useRef('')
  useEffect(() => {
    if (!over || finished.current) return
    finished.current = true
    const result = resigned ? (player === 'w' ? '0-1' : '1-0') : game.isCheckmate() ? (game.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2'
    onFinish?.({ mode, result, pgn: game.pgn(), playerColor: player, botLevel: mode === 'bot' ? level.id : undefined, feedbacks, mate: game.isCheckmate(), moves: game.history().length })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só no instante em que a partida termina
  }, [over])

  // Avaliação da posição atual + lance do bot quando for a vez dele.
  useEffect(() => {
    const g = gen.current
    if (mode === 'bot' || tutorOn) analyze(fen).then((a) => g === gen.current && setEvalCp((c) => (c === a.cp ? c : a.cp)))
    if (!botTurn || over || botFor.current === `${g}:${fen}`) return
    botFor.current = `${g}:${fen}`
    setThinking(true)
    // motor travado (fila presa) não pode congelar a partida: após 8s cai no lance de reserva
    Promise.race([botMove(getEngine(), fen, level), new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]).then((uci) => {
      if (g !== gen.current) return
      setThinking(false)
      applyMove(uci.slice(0, 2) as Square, uci.slice(2, 4) as Square, uci[4] as PieceSymbol | undefined, false)
    }).catch(() => {
      setThinking(false)
      if (g !== gen.current) return
      const uci = pickMove(fen, level, []) // motor falhou: lance legal aleatório
      applyMove(uci.slice(0, 2) as Square, uci.slice(2, 4) as Square, uci[4] as PieceSymbol | undefined, false)
    })
    // thinking: newGame/undo o zeram e precisam religar o bot na mesma posição; applyMove só usa refs/setters no caminho do bot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, botTurn, over, level, mode, tutorOn, thinking])

  function applyMove(from: Square, to: Square, promotion: PieceSymbol | undefined, byHuman: boolean) {
    const fenBefore = game.fen()
    const m = game.move({ from, to, promotion })
    playSound(game.isGameOver() ? 'end' : game.inCheck() ? 'check' : m.captured ? 'capture' : 'move')
    setArrows([])
    gen.current++
    refresh()
    const g = gen.current, ep = epoch.current, idx = history.length
    if (byHuman && tutorOn) {
      setFeedback({ text: 'Analisando seu lance…' })
      judgeMove(fenBefore, m, game.fen()).then((f) => {
        if (ep !== epoch.current) return // Voltar/Nova partida: resultado obsoleto
        setFeedbacks((arr) => Object.assign([...arr], { [idx]: f.cls }))
        if (g === gen.current || (mode === 'bot' && g + 1 >= gen.current)) setFeedback(f)
      })
    }
  }

  function newGame() {
    game.reset()
    gen.current++
    epoch.current++
    finished.current = false
    setLevel(pickLevel)
    setResigned(false)
    setFeedback(null)
    setFeedbacks([])
    setArrows([])
    setThinking(false)
    setEvalCp(0)
    setPlayer(pickColor === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : pickColor)
    refresh()
  }

  function undo() {
    game.undo()
    if (mode === 'bot' && game.turn() !== player) game.undo() // desfaz o lance do bot e o seu
    gen.current++
    epoch.current++
    setThinking(false)
    setArrows([])
    setFeedback(null)
    setFeedbacks((f) => f.slice(0, game.history().length))
    refresh()
  }

  async function hint() {
    const fen = game.fen(), g = gen.current
    setFeedback({ text: 'Pensando numa dica…' })
    const a = await analyze(fen)
    if (g !== gen.current || !a.best) return
    setArrows([{ from: a.best.slice(0, 2) as Square, to: a.best.slice(2, 4) as Square, color: 'blue' }])
    const sign = game.turn() === 'w' ? 1 : -1
    setFeedback({
      text: hintText(fen, a.best),
      report: {
        headline: 'Dica: siga a seta azul.',
        sections: [
          { kind: 'better', title: 'Ideia', text: hintText(fen, a.best) },
          { kind: 'eval', title: 'Avaliação atual', text: `${cpText(a.cp * sign)} para você.` },
          ...(a.pv.length > 1 ? [{ kind: 'plan' as const, title: 'Sequência sugerida', text: lineText(fen, a.pv) }] : []),
        ],
      },
    })
  }

  async function askAI() {
    if (!feedback?.fenBefore || !feedback.san) return
    const f = feedback
    setFeedback({ ...f, ai: 'Perguntando à IA…' })
    let bestSan: string | undefined
    try { bestSan = f.best && new Chess(f.fenBefore).move({ from: f.best.slice(0, 2), to: f.best.slice(2, 4), promotion: f.best[4] }).san } catch { /* lance inválido: segue sem ele */ }
    const context = [f.facts, ...(f.report?.sections.map((s) => `${s.title}: ${s.text}`) ?? [])].filter(Boolean).join('\n')
    try {
      setFeedback({ ...f, ai: await explainMove(f.fenBefore!, pt(f.san!), bestSan && pt(bestSan), context) })
    } catch (e) {
      setFeedback({ ...f, ai: (e as Error).message })
    }
  }

  function toggleCoach() {
    setCoachOpen((o) => {
      try { localStorage.setItem('xm.coachOpen', o ? '0' : '1') } catch { /* sem storage */ }
      return !o
    })
  }

  const pairs = []
  for (let i = 0; i < history.length; i += 2) pairs.push([i, history[i], history[i + 1]] as const)
  const good = feedback?.cls && GOOD.includes(feedback.cls)
  const tutorImg = thinking ? 'pensando' : feedback?.cls ? (good ? 'joinha' : 'pensando') : feedback ? 'apresentando' : 'explicando'
  const status = resigned ? 'Você se rendeu. Bora a próxima!' : thinking ? `${level.name} está pensando…` : statusText(game)
  const showEval = mode === 'bot' || tutorOn
  const mine = feedbacks.filter((c, i) => c && (mode === 'local' || (i % 2 === 0) === (player === 'w')))
  const goodCount = mine.filter((c) => GOOD.includes(c!)).length
  const tagFor = (c: 'w' | 'b') => ({
    color: c,
    label: mode === 'bot' ? (c === player ? 'Você' : `${level.name} (${level.id})`) : c === 'w' ? 'Brancas' : 'Pretas',
    active: game.turn() === c && !over,
    captured: mat.capturedBy[c],
    plus: c === 'w' ? mat.diff : -mat.diff,
  })
  const top = orientation === 'w' ? 'b' : 'w'

  return (
    <div className="lg:grid lg:grid-cols-[1fr_400px]">
      <main className="mx-auto flex w-full max-w-[min(84vh,720px)] flex-col gap-2 p-3 lg:p-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink/70">
          <span className="inline-flex items-center gap-1"><Icon name="clock" className="size-4" /> Lance {Math.floor(history.length / 2) + 1}</span>
          <span className="inline-flex items-center gap-1"><Icon name="book" className="size-4" /> {opening ?? 'Abertura ainda não reconhecida'}</span>
          {showEval && <span className="inline-flex items-center gap-1" title={evalText(evalCp)}><Icon name="chart" className="size-4" /> {evalText(evalCp)}</span>}
        </div>
        {showEval && <div className="lg:hidden"><EvalBar cp={evalCp} /></div>}
        <PlayerTag {...tagFor(top)} />
        <div className="flex gap-2">
          {showEval && <div className="hidden lg:flex"><EvalBar cp={evalCp} vertical /></div>}
          <div className="flex-1">
            <Board game={game} orientation={orientation} lastMove={history.at(-1)} arrows={arrows}
              disabled={over || botTurn} onMove={(f, t, p) => applyMove(f, t, p, true)} />
          </div>
        </div>
        <PlayerTag {...tagFor(top === 'w' ? 'b' : 'w')} />
      </main>

      <section className="flex flex-col gap-3 p-3 lg:p-6">
        <div className="card flex flex-col gap-3" aria-live="polite">
          <div className="flex items-center gap-3">
            <img src={`/sprites/tutor_${tutorImg}.svg`} alt="Coach" className="size-20 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-purple">Coach</p>
              <p className="font-display text-lg font-extrabold leading-tight text-navy">{status}</p>
              {feedback?.cls && <div className="mt-1"><ClsBadge cls={feedback.cls} /></div>}
            </div>
          </div>
          {feedback?.report ? <CoachSections report={feedback.report} open={coachOpen} onToggle={toggleCoach} />
            : feedback ? <p>{feedback.text}</p>
            : <p className="text-ink/70">{history.length ? 'Faça seu lance: eu comento cada jogada sua.' : 'Escolha a partida abaixo e comece. A cada lance eu explico o que aconteceu, o que o adversário ameaça e qual era o melhor caminho.'}</p>}
          {feedback?.ai && (
            <div className="flex gap-2 rounded-xl bg-sky/10 p-3 text-sm"><Icon name="brain" className="size-5 text-sky-dark" /><p>{feedback.ai}</p></div>
          )}
          {feedback?.cls && (
            <div className="flex flex-wrap gap-2">
              {!good && feedback.best && (
                <button type="button" className="btn btn-ghost inline-flex items-center gap-1 text-sm"
                  onClick={() => setArrows([{ from: feedback.best!.slice(0, 2) as Square, to: feedback.best!.slice(2, 4) as Square, color: 'green' }])}>
                  <Icon name="eye" className="size-4" /> Ver melhor lance
                </button>
              )}
              {getNvidiaConfig().key && (
                <button type="button" className="btn btn-sky inline-flex items-center gap-1 text-sm" onClick={askAI}><Icon name="brain" className="size-4" /> Explicar com IA</button>
              )}
            </div>
          )}
        </div>

        {over && history.length > 0 && (
          <button type="button" className="btn btn-navy inline-flex items-center justify-center gap-2" onClick={() => onReview?.(game.pgn(), player)}>
            <Icon name="chart" /> Revisar partida
          </button>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
          <button type="button" className="btn btn-sky inline-flex items-center justify-center gap-1" onClick={hint} disabled={over || botTurn}><Icon name="bulb" /> Dica</button>
          <button type="button" className="btn btn-ghost inline-flex items-center justify-center gap-1" disabled={!history.length || thinking} onClick={undo}><Icon name="undo" /> Voltar</button>
          <button type="button" className="btn btn-ghost inline-flex items-center justify-center gap-1" onClick={() => setFlipped((f) => !f)} disabled={mode === 'local' && autoFlip}><Icon name="flip" /> Girar</button>
          {mode === 'bot' && <button type="button" className="btn btn-ghost inline-flex items-center justify-center gap-1" disabled={over} onClick={() => { gen.current++; setThinking(false); setResigned(true) }}><Icon name="flag" /> Render-se</button>}
        </div>

        <div className="card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="font-display font-extrabold text-navy">Lances</p>
            {tutorOn && mine.length > 0 && <p className="text-xs text-ink/60">{goodCount} de {mine.length} bons lances seus</p>}
          </div>
          <div className="max-h-44 overflow-auto font-mono text-sm">
            {pairs.length === 0 ? <p className="font-sans text-ink/60">Nenhum lance ainda.</p> : pairs.map(([i, w, b]) => (
              <div key={i} className="grid grid-cols-[2.5rem_1fr_1fr]">
                <span className="text-ink/50">{i / 2 + 1}.</span>
                <MoveCell san={w.san} cls={feedbacks[i]} />
                {b ? <MoveCell san={b.san} cls={feedbacks[i + 1]} /> : <span />}
              </div>
            ))}
          </div>
        </div>

        {mode === 'bot' && (
          <div className="card flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-white"><Icon name="robot" /></span>
            <div>
              <p className="font-display font-extrabold text-navy">Adversário: {level.name} · {level.id}</p>
              <p className="text-sm text-ink/70">{level.desc}</p>
            </div>
          </div>
        )}

        <details className="card" open={!history.length}>
          <summary className="cursor-pointer font-display font-extrabold text-navy">Nova partida</summary>
          <div className="mt-3 flex flex-col gap-3">
            <Choice value={mode} onChange={setMode} options={[['bot', 'Contra o Bot'], ['local', '2 Jogadores']]} />
            {mode === 'bot' ? (
              <>
                <Choice value={pickLevel.id} onChange={(id) => setPickLevel(BOT_LEVELS.find((l) => l.id === id)!)}
                  options={BOT_LEVELS.map((l) => [l.id, `${l.name} ${l.id}`] as const)} />
                <p className="text-sm text-ink/70">{pickLevel.desc}</p>
                <Choice value={pickColor} onChange={setPickColor} options={[['w', 'Brancas'], ['b', 'Pretas'], ['r', 'Aleatório']]} />
              </>
            ) : (
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" checked={autoFlip} onChange={(e) => setAutoFlip(e.target.checked)} className="size-5 accent-navy" />
                Girar o tabuleiro a cada turno
              </label>
            )}
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={tutorOn} onChange={(e) => setTutorOn(e.target.checked)} className="size-5 accent-navy" />
              Coach e barra de avaliação ligados
            </label>
            <button type="button" className="btn btn-navy" onClick={newGame}>Começar</button>
          </div>
        </details>
      </section>
    </div>
  )
}

function MoveCell({ san, cls }: { san: string; cls?: Classification }) {
  return (
    <span className="inline-flex items-center gap-1">
      {pt(san)}
      {cls && <Icon name={CLS_STYLE[cls].icon} className={`size-3.5 ${CLS_STYLE[cls].text}`} title={cls} />}
    </span>
  )
}

function Choice<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup">
      {options.map(([v, label]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)}
          className={`btn text-sm ${v === value ? 'btn-navy' : 'btn-ghost'}`}>{label}</button>
      ))}
    </div>
  )
}

function PlayerTag({ color, active, label, captured, plus }: { color: 'w' | 'b'; active: boolean; label: string; captured: PieceSymbol[]; plus: number }) {
  const enemy = color === 'w' ? 'b' : 'w'
  return (
    <div className={`flex min-h-9 items-center gap-2 font-display font-extrabold ${active ? 'text-navy' : 'text-ink/50'}`}>
      <img src={`/sprites/${color}K.svg`} alt="" className="size-8" />
      {label}
      {active && <span className="rounded-full bg-gold px-2 text-xs text-navy">vez</span>}
      <span className="ml-auto flex items-center" aria-label={`Capturou ${captured.length} peças`}>
        {captured.map((t, i) => <img key={i} src={`/sprites/${enemy}${t.toUpperCase()}.svg`} alt="" className="-ml-1.5 size-5 first:ml-0" />)}
        {plus > 0 && <span className="ml-1 text-sm text-ink/70">+{plus}</span>}
      </span>
    </div>
  )
}

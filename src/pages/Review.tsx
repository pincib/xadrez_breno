import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Board } from '../components/Board'
import { ClsBadge, CoachSections } from '../components/CoachPanel'
import { Icon } from '../components/Icon'
import { analyze, judgeMove, type Feedback } from '../engine/analysis'
import { getEngine } from '../engine/engine'
import { GOOD, LABEL, pt, type Classification } from '../tutor/tutor'

type Row = { move: Move; fb: Feedback; cpAfter: number }
const COLORS: Record<Classification, string> = {
  Brilhante: '#1CB0F6', Grande: '#1CB0F6', Livro: '#4B4B6B', Ótimo: '#58CC02', Bom: '#58CC02', Imprecisão: '#FF9600', Erro: '#FF9600', Capivara: '#FF4B4B',
}

export function Review(props: { pgn: string; playerColor: 'w' | 'b'; onExit: () => void }) {
  const { pgn, playerColor, onExit } = props
  const parsed = useMemo(() => {
    try {
      const g = new Chess()
      g.loadPgn(pgn)
      return g.history({ verbose: true })
    } catch { return null } // PGN corrompido
  }, [pgn])
  const moves = useMemo(() => parsed ?? [], [parsed])
  const [rows, setRows] = useState<Row[]>([])
  const [sel, setSel] = useState(-1)
  const [open, setOpen] = useState(true)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const out: Row[] = []
      for (const m of moves) {
        const fb = await judgeMove(m.before, m, m.after, 16) // sequencial: o motor faz uma busca por vez
        const cpAfter = (await analyze(m.after, 16)).cp
        if (!alive) return
        out.push({ move: m, fb, cpAfter })
        if (out.length % 4 === 0 || out.length === moves.length) setRows([...out]) // em lote: menos re-renders
      }
    })()
    return () => { alive = false; getEngine().cancel() }
  }, [moves])

  const mine = rows.filter((r) => r.move.color === playerColor && r.fb.cls)
  const count = (c: Classification[]) => mine.filter((r) => c.includes(r.fb.cls!)).length
  // shortcut: média simples das precisões por lance; o Lichess também pondera por volatilidade
  const accuracy = mine.length ? Math.round(mine.reduce((s, r) => s + (r.fb.acc ?? 0), 0) / mine.length) : 0
  const loading = !!parsed && rows.length < moves.length

  const current = sel >= 0 ? rows[sel] : undefined
  const game = useMemo(() => new Chess(current ? current.move.after : new Chess().fen()), [current])
  const showBest = current && current.fb.best && !GOOD.includes(current.fb.cls!)

  // gráfico: avaliação das Brancas, limitada a ±10 peões
  const W = 600, H = 120
  const pts = rows.map((r, i) => [((i + 1) / Math.max(1, moves.length)) * W, H / 2 - (Math.max(-1000, Math.min(1000, r.cpAfter)) / 1000) * (H / 2)])

  return (
    <div className="lg:grid lg:grid-cols-[1fr_420px]">
      <main className="mx-auto flex w-full max-w-[min(80vh,680px)] flex-col gap-3 p-3 lg:p-6">
        <Board game={game} orientation={playerColor} lastMove={current?.move} disabled onMove={() => {}}
          arrows={showBest ? [{ from: current.fb.best!.slice(0, 2) as Square, to: current.fb.best!.slice(2, 4) as Square, color: 'green' }] : []} />
        <div className="flex justify-center gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setSel(-1)} aria-label="Início"><Icon name="skipBack" /></button>
          <button type="button" className="btn btn-ghost" onClick={() => setSel((s) => Math.max(-1, s - 1))} aria-label="Lance anterior"><Icon name="chevronLeft" /></button>
          <button type="button" className="btn btn-ghost" onClick={() => setSel((s) => Math.min(rows.length - 1, s + 1))} aria-label="Próximo lance"><Icon name="chevronRight" /></button>
          <button type="button" className="btn btn-ghost" onClick={() => setSel(rows.length - 1)} aria-label="Fim"><Icon name="skipForward" /></button>
        </div>
      </main>

      <section className="flex flex-col gap-3 p-3 lg:p-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-extrabold text-navy">Revisão da partida</h1>
          <button type="button" className="btn btn-ghost text-sm" onClick={onExit}>Fechar</button>
        </div>
        <div className="card grid grid-cols-3 gap-2 text-center">
          <Stat label="Precisão" value={loading ? '…' : `${accuracy}%`} color="text-navy" />
          <Stat label="Bons lances" value={count(GOOD)} color="text-success-dark" />
          <Stat label="Capivaras" value={count(['Capivara'])} color="text-coral" />
          <Stat label="Imprecisões" value={count(['Imprecisão'])} color="text-orange" />
          <Stat label="Erros" value={count(['Erro'])} color="text-orange" />
          <Stat label="Lances" value={moves.length} color="text-ink" />
        </div>
        {!parsed && <p className="text-sm font-bold text-red-600">Não foi possível ler esta partida (PGN inválido).</p>}
        {loading && <p className="text-sm text-ink/60">Analisando lance {rows.length + 1} de {moves.length}…</p>}

        <svg viewBox={`0 0 ${W} ${H}`} className="card w-full p-1" role="img" aria-label="Gráfico da vantagem lance a lance (acima: Brancas melhor)">
          <rect width={W} height={H / 2} fill="#F7F0DA" />
          <rect y={H / 2} width={W} height={H / 2} fill="#1B2A5C" opacity=".15" />
          <polyline fill="none" stroke="#14214A" strokeWidth="2" points={[[0, H / 2], ...pts].map((p) => p.join(',')).join(' ')} />
          {rows.map((r, i) => r.move.color === playerColor && r.fb.cls && !GOOD.includes(r.fb.cls) && (
            <circle key={i} cx={pts[i][0]} cy={pts[i][1]} r={sel === i ? 7 : 5} fill={COLORS[r.fb.cls]} className="cursor-pointer" onClick={() => setSel(i)} />
          ))}
        </svg>

        {current?.fb.cls && (
          <div className="card flex flex-col gap-2" aria-live="polite">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-extrabold text-navy">{Math.floor(sel / 2) + 1}{current.move.color === 'w' ? '.' : '…'} {pt(current.move.san)}</span>
              <ClsBadge cls={current.fb.cls} />
            </div>
            {current.fb.report ? <CoachSections report={current.fb.report} open={open} onToggle={() => setOpen((o) => !o)} /> : <p>{current.fb.text}</p>}
          </div>
        )}

        <div className="card max-h-72 overflow-auto font-mono text-sm">
          {rows.map((r, i) => (
            <button key={i} type="button" onClick={() => setSel(i)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-0.5 text-left ${sel === i ? 'bg-sky/20' : ''}`}>
              <span className="w-10 text-ink/50">{Math.floor(i / 2) + 1}{r.move.color === 'w' ? '.' : '…'}</span>
              <span className="w-16">{pt(r.move.san)}</span>
              {r.fb.cls && <span className="font-sans text-xs font-bold" style={{ color: COLORS[r.fb.cls] }}>{LABEL[r.fb.cls]}</span>}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div>
      <div className={`font-display text-2xl font-extrabold ${color}`}>{value}</div>
      <div className="text-xs text-ink/60">{label}</div>
    </div>
  )
}

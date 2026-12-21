import type { Chess, PieceSymbol, Square } from 'chess.js'
import { useMemo, useRef, useState } from 'react'

export type Arrow = { from: Square; to: Square; color: 'blue' | 'green' | 'red' }

type Props = {
  game: Chess
  orientation: 'w' | 'b'
  lastMove?: { from: Square; to: Square }
  arrows?: Arrow[]
  disabled?: boolean
  onMove: (from: Square, to: Square, promotion?: PieceSymbol) => void
}

// Geometria de sprites/svg/tabuleiro.svg (1024px): moldura 32px, casa 120px.
const MARGIN = 32 / 1024
const CELL = 120 / 1024
const pct = (n: number) => `${n * 100}%`
const FILES = 'abcdefgh'
const NAMES: Record<PieceSymbol, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' }
const ARROW_COLORS = { blue: '#1CB0F6', green: '#58CC02', red: '#FF4B4B' }

export function Board({ game, orientation, lastMove, arrows = [], disabled, onMove }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<Square | null>(null)
  const [drag, setDrag] = useState<{ from: Square } | null>(null)
  const dragImg = useRef<HTMLImageElement | null>(null)
  const dragPos = useRef({ x: 0, y: 0 }) // posição do ponteiro sem re-render por frame
  const moveDrag = (x: number, y: number) => {
    dragPos.current = { x, y }
    if (dragImg.current) dragImg.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
  }
  const [promo, setPromo] = useState<{ from: Square; to: Square } | null>(null)

  // linha/coluna na tela -> casa, respeitando a orientação
  const toSquare = (row: number, col: number) =>
    (orientation === 'w' ? FILES[col] + (8 - row) : FILES[7 - col] + (row + 1)) as Square
  const toCell = (sq: Square) => {
    const f = FILES.indexOf(sq[0]), r = Number(sq[1])
    return orientation === 'w' ? { row: 8 - r, col: f } : { row: r - 1, col: 7 - f }
  }
  const center = (sq: Square) => {
    const { row, col } = toCell(sq)
    return { x: (MARGIN + (col + 0.5) * CELL) * 100, y: (MARGIN + (row + 0.5) * CELL) * 100 }
  }

  const fen = game.fen() // game é mutável: o fen é a chave de cache
  /* eslint-disable react-hooks/exhaustive-deps */
  const targets = useMemo(() => (selected ? game.moves({ square: selected, verbose: true }) : []), [fen, selected])
  const targetSquares = useMemo(() => new Set(targets.map((m) => m.to)), [targets])
  const checkSquare = useMemo(() => game.inCheck()
    ? game.board().flat().find((p) => p?.type === 'k' && p.color === game.turn())?.square
    : undefined, [fen])
  /* eslint-enable react-hooks/exhaustive-deps */

  function tryMove(to: Square) {
    const from = selected
    if (!from || !targetSquares.has(to)) return false
    if (targets.some((m) => m.to === to && m.promotion)) setPromo({ from, to })
    else onMove(from, to)
    setSelected(null)
    return true
  }

  function clickSquare(sq: Square) {
    if (disabled) return
    if (tryMove(sq)) return
    const p = game.get(sq)
    setSelected(p && p.color === game.turn() && sq !== selected ? sq : null)
  }

  function pointFromEvent(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width }
  }

  function squareAt(x: number, y: number, w: number) {
    const col = Math.floor((x / w - MARGIN) / CELL), row = Math.floor((y / w - MARGIN) / CELL)
    return row >= 0 && row < 8 && col >= 0 && col < 8 ? toSquare(row, col) : null
  }

  function onPointerDown(e: React.PointerEvent, sq: Square) {
    if (disabled || tryMove(sq)) return
    const p = game.get(sq)
    if (!p || p.color !== game.turn()) return setSelected(null)
    e.currentTarget.setPointerCapture(e.pointerId)
    const { x, y } = pointFromEvent(e)
    setSelected(sq)
    moveDrag(x, y)
    setDrag({ from: sq })
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!drag) return
    const { x, y, w } = pointFromEvent(e)
    const sq = squareAt(x, y, w)
    setDrag(null)
    if (sq && sq !== drag.from) tryMove(sq) // soltou na mesma casa = fica selecionada (clique)
  }

  const cells = []
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const sq = toSquare(row, col)
      const p = game.get(sq)
      const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq)
      const label = `${sq}${p ? `, ${NAMES[p.type]} ${p.color === 'w' ? 'branco' : 'preto'}` : ''}`
      cells.push(
        <button
          key={sq}
          type="button"
          aria-label={label}
          onClick={(e) => e.detail === 0 && clickSquare(sq)} // só teclado; mouse/toque vão por pointer events
          onPointerDown={(e) => onPointerDown(e, sq)}
          onPointerUp={onPointerUp}
          className={`absolute touch-none outline-none focus-visible:ring-4 focus-visible:ring-sky focus-visible:z-10 ${
            sq === checkSquare ? 'in-check rounded-full' : ''
          }`}
          style={{
            left: pct(MARGIN + col * CELL), top: pct(MARGIN + row * CELL), width: pct(CELL), height: pct(CELL),
            background: sq === selected ? 'rgb(28 176 246 / .45)' : isLast ? 'rgb(255 200 0 / .45)' : undefined,
          }}
        >
          {p && (
            <img
              src={`/sprites/${p.color}${p.type.toUpperCase()}.svg`}
              alt=""
              draggable={false}
              className="pointer-events-none size-full select-none"
              style={drag?.from === sq ? { opacity: 0.3 } : undefined}
            />
          )}
          {targetSquares.has(sq) && (
            <span
              className={`pointer-events-none absolute inset-0 m-auto rounded-full ${
                p ? 'size-full border-[6px] border-black/25' : 'size-1/3 bg-black/25'
              }`}
            />
          )}
        </button>,
      )
    }

  const dragPiece = drag && game.get(drag.from)

  return (
    <div ref={ref} className="relative aspect-square w-full select-none"
      onPointerMove={(e) => { if (drag) { const { x, y } = pointFromEvent(e); moveDrag(x, y) } }}>
      <img src="/sprites/tabuleiro.svg" alt="" className="absolute inset-0 size-full" draggable={false} />
      {cells}

      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full">
        <defs>
          {Object.entries(ARROW_COLORS).map(([k, c]) => (
            <marker key={k} id={`head-${k}`} markerWidth="4" markerHeight="4" refX="2" refY="2" orient="auto">
              <path d="M0,0 L4,2 L0,4Z" fill={c} />
            </marker>
          ))}
        </defs>
        {arrows.map((a, i) => {
          const s = center(a.from), t = center(a.to)
          return (
            <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke={ARROW_COLORS[a.color]} strokeWidth="2.2"
              strokeOpacity=".85" strokeLinecap="round" markerEnd={`url(#head-${a.color})`} />
          )
        })}
      </svg>

      {dragPiece && (
        <img
          src={`/sprites/${dragPiece.color}${dragPiece.type.toUpperCase()}.svg`}
          alt=""
          ref={(el) => { dragImg.current = el; if (el) moveDrag(dragPos.current.x, dragPos.current.y) }}
          className="pointer-events-none absolute left-0 top-0 z-20"
          style={{ width: pct(CELL * 1.15) }}
        />
      )}

      {promo && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-navy/60" role="dialog" aria-label="Escolha a promoção">
          <div className="card flex gap-2">
            {(['q', 'r', 'b', 'n'] as const).map((t) => (
              <button key={t} type="button" aria-label={`Promover a ${NAMES[t]}`} className="btn btn-ghost size-16 p-1"
                onClick={() => { onMove(promo.from, promo.to, t); setPromo(null) }}>
                <img src={`/sprites/${game.turn()}${t.toUpperCase()}.svg`} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

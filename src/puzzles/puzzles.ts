import { Chess } from 'chess.js'
import type { IconName } from '../components/Icon'
import data from '../data/puzzles.json'

/** Aplica um lance UCI. */
export function playUci(g: Chess, u: string) {
  return g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
}

/** `fen` é a posição antes do lance do adversário (`setup`); depois dele vem a `solution`. */
export type Puzzle = { id: string; theme: Theme; fen: string; setup: string; solution: string[]; accept: string[]; rating: number }
export type Theme = 'mateIn1' | 'mateIn2' | 'fork' | 'pin' | 'skewer' | 'hangingPiece'

// 30 por tema da base CC0 do Lichess (scripts/import_lichess.py, `npm run puzzles`).
export const PUZZLES = data as Puzzle[]

/** Posição em que o jogador começa (depois do lance do adversário). */
export function startFen(p: Puzzle) {
  const g = new Chess(p.fen)
  playUci(g, p.setup)
  return g.fen()
}

export const THEMES: Record<Theme, { name: string; tip: string; icon: IconName }> = {
  mateIn1: { icon: 'crown', name: 'Mate em 1', tip: 'Procure um xeque que o rei não consiga escapar.' },
  mateIn2: { icon: 'crown', name: 'Mate em 2', tip: 'Às vezes é preciso sacrificar uma peça para abrir caminho ao mate.' },
  fork: { icon: 'sword', name: 'Garfo (Ataque Duplo)', tip: 'Uma peça atacando duas ao mesmo tempo: o adversário só salva uma.' },
  pin: { icon: 'target', name: 'Cravada', tip: 'A peça cravada não pode sair sem expor uma peça mais valiosa (ou o rei).' },
  skewer: { icon: 'arrowRight', name: 'Espeto', tip: 'Ataque a peça valiosa da frente; quando ela sair, capture a de trás.' },
  hangingPiece: { icon: 'scale', name: 'Peça Desprotegida', tip: 'Alguma peça adversária está sem defesa. Capture de graça!' },
}

export type Verdict = 'correct' | 'solved' | 'wrong'

/** Confere o lance do jogador no passo `step` (índices pares são do jogador). */
export function checkMove(p: Puzzle, step: number, fen: string, uci: string): Verdict {
  const isMateTheme = p.theme === 'mateIn1' || p.theme === 'mateIn2'
  if (step === 0 && p.accept.includes(uci) && uci !== p.solution[0]) return 'solved' // alternativa tão boa quanto
  let ok = uci === p.solution[step]
  if (!ok && isMateTheme && step === p.solution.length - 1) {
    const g = new Chess(fen)
    try {
      playUci(g, uci)
      ok = g.isCheckmate()
    } catch {
      ok = false
    }
  }
  if (!ok) return 'wrong'
  return step + 1 >= p.solution.length ? 'solved' : 'correct'
}

import { Chess } from 'chess.js'
import type { Engine, SearchOpts } from './engine'

export type BotLevel = {
  id: number
  name: string
  search: SearchOpts
  /** chance de jogar um lance "humano" em vez do melhor */
  blunder: number
  desc: string
}

// Calibração do PRD (RF05). Ponto de partida: ajustar jogando contra cada nível.
export const BOT_LEVELS: BotLevel[] = [
  { id: 400, name: 'Aprendiz', search: { depth: 1, skill: 0 }, blunder: 0.35, desc: 'Está começando como você. Deixa peças sem defesa com frequência: ótimo para treinar capturas.' },
  { id: 700, name: 'Curioso', search: { depth: 2, skill: 3, multiPv: 4 }, blunder: 0.2, desc: 'Já conhece o básico, mas ainda se distrai e cai em táticas simples.' },
  { id: 1000, name: 'Tático', search: { depth: 4, skill: 7, multiPv: 3 }, blunder: 0.08, desc: 'Gosta de garfos e cravadas. Proteja suas peças e procure as táticas antes dele.' },
  { id: 1300, name: 'Clube', search: { depth: 8, elo: 1350 }, blunder: 0, desc: 'Joga como alguém de clube: sólido, raramente entrega material.' },
  { id: 1600, name: 'Mestre', search: { depth: 10, elo: 1600 }, blunder: 0, desc: 'O desafio final. Planeja bem e pune qualquer descuido.' },
]

/**
 * Decide o lance (UCI) do bot. Com chance `blunder`:
 * - se houve MultiPV, sorteia entre as linhas do motor;
 * - senão, sorteia um lance legal, com capturas valendo o dobro (deixa peças penduradas, mas não joga absurdos sempre).
 */
export function pickMove(fen: string, level: BotLevel, engineMoves: string[], rand = Math.random): string {
  if (rand() >= level.blunder && engineMoves.length) return engineMoves[0]
  if (engineMoves.length > 1) return engineMoves[Math.floor(rand() * engineMoves.length)]
  const legal = new Chess(fen).moves({ verbose: true })
  const pool = legal.flatMap((m) => (m.captured ? [m, m] : [m]))
  const m = pool[Math.floor(rand() * pool.length)]
  return m.from + m.to + (m.promotion ?? '')
}

export async function botMove(engine: Engine, fen: string, level: BotLevel) {
  const lines = await engine.search(fen, level.search)
  return pickMove(fen, level, lines.map((l) => l.move))
}

import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'
import { VALUE } from './tutor'

const NAME: Record<PieceSymbol, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' }
const val = (t: PieceSymbol) => (t === 'k' ? 100 : VALUE[t])
const sq = (f: number, r: number) => (String.fromCharCode(97 + f) + (r + 1)) as Square
const DIRS: Partial<Record<PieceSymbol, number[][]>> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
}

/**
 * Motivos táticos criados pelo lance `m` (geometria pura, sem motor): garfo, cravada,
 * espeto, ataque descoberto e peça sobrecarregada. Frases neutras (servem para os dois lados).
 */
export function tactics(fenBefore: string, m: Move): string[] {
  const before = new Chess(fenBefore)
  const g = new Chess(fenBefore)
  g.move(m)
  const me = m.color, foe = me === 'w' ? 'b' : 'w'
  const enemies = g.board().flat().filter((p) => p && p.color === foe)
  const out: string[] = []
  const who = `${NAME[m.piece]} em ${m.to}`

  // garfo: a peça movida ataca 2+ alvos que valem a pena (rei, mais valiosos ou sem defesa)
  const targets = enemies.filter((p) => g.attackers(p!.square, me).includes(m.to) &&
    (p!.type === 'k' || val(p!.type) > VALUE[m.piece] || !g.attackers(p!.square, foe).length))
  if (targets.length >= 2) out.push(`Garfo: o ${who} ataca ${targets.map((p) => `${NAME[p!.type]} (${p!.square})`).join(' e ')} ao mesmo tempo.`)

  // cravada / espeto: raio da peça movida passando por duas peças inimigas
  for (const [df, dr] of DIRS[m.piece] ?? []) {
    const hit: { type: PieceSymbol; square: Square; color: string }[] = []
    for (let f = m.to.charCodeAt(0) - 97 + df, r = Number(m.to[1]) - 1 + dr; f >= 0 && f < 8 && r >= 0 && r < 8 && hit.length < 2; f += df, r += dr) {
      const p = g.get(sq(f, r))
      if (p) hit.push({ ...p, square: sq(f, r) })
    }
    if (hit.length < 2 || hit[0].color !== foe || hit[1].color !== foe) continue
    const [a, b] = hit
    if (val(b.type) > val(a.type) && (a.type !== 'p' || b.type === 'k')) out.push(`Cravada: o ${NAME[a.type]} em ${a.square} não pode sair sem expor ${b.type === 'k' ? 'o rei' : `${NAME[b.type]} em ${b.square}`}.`)
    else if (val(a.type) > val(b.type) && a.type !== 'p') out.push(`Espeto: o ${who} ataca ${NAME[a.type]} em ${a.square}; quando sair, cai ${NAME[b.type]} em ${b.square}.`)
  }

  // ataque descoberto: outra peça nossa passa a atacar algo valioso porque a casa abriu
  for (const p of enemies) {
    const now = g.attackers(p!.square, me).filter((s) => s !== m.to)
    const fresh = now.filter((s) => !before.attackers(p!.square, me).includes(s))
    if (fresh.length && (p!.type === 'k' || val(p!.type) >= 3)) {
      out.push(`Ataque descoberto: ao sair de ${m.from}, ${NAME[g.get(fresh[0])!.type]} em ${fresh[0]} passa a atacar ${p!.type === 'k' ? 'o rei' : `${NAME[p!.type]} em ${p!.square}`}.`)
      break
    }
  }

  // sobrecarga: um defensor sozinho segurando 2+ peças atacadas
  const load = new Map<Square, Square[]>()
  for (const p of enemies) {
    if (p!.type === 'k' || !g.attackers(p!.square, me).length) continue
    const defs = g.attackers(p!.square, foe)
    if (defs.length === 1) load.set(defs[0], [...(load.get(defs[0]) ?? []), p!.square])
  }
  for (const [d, list] of load) if (list.length >= 2) out.push(`Peça sobrecarregada: ${NAME[g.get(d)!.type]} em ${d} é a única defesa de ${list.join(' e ')}.`)
  return out
}

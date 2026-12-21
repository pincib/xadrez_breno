import { Chess, type PieceSymbol } from 'chess.js'

// Aberturas mais comuns para iniciantes (lances em SAN inglês, como o chess.js devolve).
const OPENINGS: [string, string][] = [
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Giuoco Piano (Italiana)'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Defesa dos Dois Cavalos'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Abertura Italiana'],
  ['e4 e5 Nf3 Nc6 Bb5', 'Ruy López (Espanhola)'],
  ['e4 e5 Nf3 Nc6 d4', 'Abertura Escocesa'],
  ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Quatro Cavalos'],
  ['e4 e5 Nf3 Nf6', 'Defesa Petrov'],
  ['e4 e5 Nf3 d6', 'Defesa Philidor'],
  ['e4 e5 Nf3 Nc6', 'Abertura do Cavalo do Rei'],
  ['e4 e5 f4', 'Gambito do Rei'],
  ['e4 e5 Bc4', 'Abertura do Bispo'],
  ['e4 e5 Nc3', 'Abertura Vienense'],
  ['e4 e5 Qh5', 'Ataque Parham (dama cedo)'],
  ['e4 e5', 'Jogo Aberto'],
  ['e4 c5 Nf3 d6', 'Siciliana (Variante Principal)'],
  ['e4 c5', 'Defesa Siciliana'],
  ['e4 e6', 'Defesa Francesa'],
  ['e4 c6', 'Defesa Caro-Kann'],
  ['e4 d5', 'Defesa Escandinava'],
  ['e4 d6', 'Defesa Pirc'],
  ['e4 Nf6', 'Defesa Alekhine'],
  ['e4 g6', 'Defesa Moderna'],
  ['d4 d5 c4 e6', 'Gambito da Dama Recusado'],
  ['d4 d5 c4 dxc4', 'Gambito da Dama Aceito'],
  ['d4 d5 c4 c6', 'Defesa Eslava'],
  ['d4 d5 c4', 'Gambito da Dama'],
  ['d4 d5 Bf4', 'Sistema Londres'],
  ['d4 Nf6 Bf4', 'Sistema Londres'],
  ['d4 d5', 'Jogo Fechado'],
  ['d4 Nf6 c4 g6', 'Índia do Rei'],
  ['d4 Nf6 c4 e6', 'Defesa Nimzo/Índia da Dama'],
  ['d4 Nf6', 'Defesas Índias'],
  ['d4 f5', 'Defesa Holandesa'],
  ['c4', 'Abertura Inglesa'],
  ['Nf3', 'Abertura Réti'],
  ['e4', 'Abertura do Peão do Rei'],
  ['d4', 'Abertura do Peão da Dama'],
]

/** Nome da abertura pelo prefixo mais longo dos lances jogados. */
export function openingName(sans: string[]): string | null {
  const played = sans.join(' ')
  let best: string | null = null, len = -1
  for (const [moves, name] of OPENINGS)
    if ((played === moves || played.startsWith(moves + ' ')) && moves.length > len) [best, len] = [name, moves.length]
  return best
}

const key = (fen: string) => fen.split(' ').slice(0, 2).join(' ')
let book: Map<string, string> | null = null
/** Nome da abertura se a posição (peças + vez) está no livro; vale por transposição também. */
export function bookName(fen: string): string | null {
  if (!book) {
    book = new Map()
    const ends = new Set<string>()
    // Dh5 cedo tem nome, mas não é teoria recomendável: não ganha selo de "livro"
    for (const [moves, name] of OPENINGS.filter(([mv]) => !mv.includes('Qh5'))) {
      const g = new Chess()
      const sans = moves.split(' ')
      sans.forEach((san, i) => {
        g.move(san)
        const k = key(g.fen())
        const end = i === sans.length - 1
        if (end && !ends.has(k)) { book!.set(k, name); ends.add(k) } // posição final de uma linha: nome exato
        else if (!book!.has(k)) book!.set(k, name)
      })
    }
  }
  return book.get(key(fen)) ?? null
}

const START: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 }
const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/** Peças que cada lado já capturou (promoções podem deixar a conta negativa; ignoramos). */
export function material(g: Chess) {
  const count = { w: { ...START, p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { ...START, p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } }
  for (const p of g.board().flat()) if (p) count[p.color][p.type]++
  const captured = (c: 'w' | 'b') => // peças do adversário que `c` capturou
    (['q', 'r', 'b', 'n', 'p'] as PieceSymbol[]).flatMap((t) => Array(Math.max(0, START[t] - count[c === 'w' ? 'b' : 'w'][t])).fill(t) as PieceSymbol[])
  const points = (c: 'w' | 'b') => (Object.keys(VAL) as PieceSymbol[]).reduce((s, t) => s + VAL[t] * count[c][t], 0)
  return { capturedBy: { w: captured('w'), b: captured('b') }, diff: points('w') - points('b') }
}

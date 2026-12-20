import { Chess, type Move, type PieceSymbol } from 'chess.js'
import { describeGood, GOOD, hangingPieces, pt, VALUE, type Classification } from './tutor'

const NAME: Record<PieceSymbol, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' }
const FEM = new Set<PieceSymbol>(['r', 'q'])
const art = (t: PieceSymbol, def = false) => (def ? (FEM.has(t) ? 'a' : 'o') : FEM.has(t) ? 'sua' : 'seu')

export type CoachSection = { kind: 'move' | 'eval' | 'threat' | 'better' | 'plan' | 'tip'; title: string; text: string }
export type CoachReport = { headline: string; sections: CoachSection[] }

/** Avaliação em texto, do ponto de vista de quem jogou. */
export function cpText(cp: number) {
  if (Math.abs(cp) >= 9000) return cp > 0 ? 'mate a seu favor' : 'mate contra você'
  const v = (cp / 100).toFixed(1).replace('.', ',')
  return cp > 0 ? `+${v}` : v
}

function play(fen: string, uci: string): Move | null {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  } catch {
    return null
  }
}

/** Converte uma sequência UCI em notação portuguesa numerada a partir de `fen`. */
export function lineText(fen: string, pv: string[], max = 4) {
  const g = new Chess(fen)
  const out: string[] = []
  for (const u of pv.slice(0, max)) {
    const n = Number(g.fen().split(' ')[5])
    const white = g.turn() === 'w'
    let m: Move
    try {
      m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    } catch {
      break
    }
    out.push(white ? `${n}. ${pt(m.san)}` : out.length ? pt(m.san) : `${n}… ${pt(m.san)}`)
  }
  return out.join(' ')
}

/** O que um lance faz, em linguagem simples (neutro: vale para lance bom ou ruim). */
export function describeMove(fenBefore: string, m: Move): string {
  const after = new Chess(fenBefore)
  after.move(m)
  const who = `${art(m.piece, true).toUpperCase()} ${NAME[m.piece]}`
  if (after.isCheckmate()) return `${pt(m.san)} é xeque-mate. Fim de jogo!`
  if (m.isKingsideCastle()) return 'Você fez o roque pequeno: o rei foi para a ala do rei, atrás dos peões, e a torre ficou ativa.'
  if (m.isQueensideCastle()) return 'Você fez o roque grande: o rei foi para a ala da dama e a torre já olha para o centro.'
  if (m.isPromotion()) return `O peão chegou à última fileira e virou ${NAME[m.promotion!]}.`
  const parts: string[] = []
  if (m.captured) parts.push(`${who} capturou ${art(m.captured, true)} ${NAME[m.captured]} em ${m.to}`)
  else parts.push(`${who} foi de ${m.from} para ${m.to}`)
  if (after.inCheck()) parts.push('dando xeque')
  // o que a peça passou a atacar
  const attacked = new Chess(after.fen().replace(/ [wb] /, ` ${m.color} `)).moves({ square: m.to, verbose: true }).filter((x) => x.captured && x.captured !== 'k')
  if (attacked.length) {
    const best = attacked.sort((a, b) => VALUE[b.captured!] - VALUE[a.captured!])[0]
    parts.push(`e agora ataca ${art(best.captured!, true)} ${NAME[best.captured!]} em ${best.to}`)
  }
  return parts.join(', ') + '.'
}

const TIPS = {
  opening: [
    'Na abertura: controle o centro, desenvolva cavalos e bispos e faça o roque cedo.',
    'Evite mexer a mesma peça duas vezes na abertura sem motivo: cada lance deve colocar uma peça nova em jogo.',
    'Não saia com a dama muito cedo: ela vira alvo e você perde tempo fugindo.',
    'Cavalos antes dos bispos costuma ser uma boa regra: os cavalos sabem para onde ir mais cedo.',
  ],
  middlegame: [
    'Antes de cada lance, pergunte: o que o adversário ameaça com o último lance dele?',
    'Procure sempre xeques, capturas e ameaças — nessa ordem — para você e para o adversário.',
    'Peça sem defesa é peça em perigo. Confira se tudo está protegido antes de jogar.',
    'Torres gostam de colunas abertas; coloque-as onde não há peões no caminho.',
  ],
  endgame: [
    'No final, o rei vira uma peça de ataque: traga-o para o centro.',
    'Peão passado (sem peões adversários na frente) deve ser empurrado.',
    'Com vantagem de material, troque peças, não peões: o final fica mais fácil de ganhar.',
  ],
}

function phase(fen: string) {
  const g = new Chess(fen)
  const pieces = g.board().flat().filter((p) => p && p.type !== 'k' && p.type !== 'p').length
  if (Number(fen.split(' ')[5]) <= 10) return 'opening'
  return pieces <= 6 ? 'endgame' : 'middlegame'
}

/**
 * Relatório completo do coach para um lance. Coerente com o motor:
 * lance bom só recebe elogio/plano; lance ruim mostra ameaça e o melhor caminho.
 */
export function coach(
  fenBefore: string,
  played: Move,
  cls: Classification,
  before: { cp: number; best?: string; pv?: string[] }, // cp do ponto de vista de quem jogou
  after: { cp: number; best?: string; pv?: string[] }, // cp do ponto de vista de quem jogou
): CoachReport {
  const good = GOOD.includes(cls)
  const fenAfter = new Chess(fenBefore)
  fenAfter.move(played)
  const sections: CoachSection[] = [{ kind: 'move', title: 'Seu lance', text: describeMove(fenBefore, played) }]

  const delta = after.cp - before.cp
  const lost = Math.abs(delta) >= 30 && Math.abs(before.cp) < 9000 && Math.abs(after.cp) < 9000
  sections.push({
    kind: 'eval',
    title: 'Avaliação',
    text: `Antes: ${cpText(before.cp)} · Depois: ${cpText(after.cp)}` +
      (lost ? (delta < 0 ? ` — você perdeu cerca de ${cpText(-delta).replace('+', '')} peão(ões) de vantagem.` : ' — sua posição melhorou.') : ' — a posição se manteve.'),
  })

  if (good) {
    const why = describeGood(fenBefore, played)
    if (why) sections.push({ kind: 'better', title: 'Por que é bom', text: why })
    if (after.pv?.length) sections.push({ kind: 'plan', title: 'Como o jogo deve seguir', text: lineText(fenAfter.fen(), after.pv) })
  } else {
    // ameaça: melhor resposta do adversário depois do seu lance
    const reply = after.best ? play(fenAfter.fen(), after.best) : null
    const hanging = hangingPieces(fenAfter, played.color)[0]
    if (reply) {
      const g = new Chess(fenAfter.fen())
      g.move(reply)
      const what = g.isCheckmate() ? 'e dar xeque-mate'
        : reply.captured ? `capturando ${art(reply.captured, true)} ${NAME[reply.captured]} em ${reply.to}`
        : g.inCheck() ? 'com xeque' : null
      if (what) sections.push({ kind: 'threat', title: 'Ameaça do adversário', text: `Agora o adversário pode jogar ${pt(reply.san)}, ${what}.` })
      else if (hanging) sections.push({ kind: 'threat', title: 'Ameaça do adversário', text: `${art(hanging.type).replace(/^./, (c) => c.toUpperCase())} ${NAME[hanging.type]} em ${hanging.square} ficou sem proteção suficiente.` })
    }
    const best = before.best ? play(fenBefore, before.best) : null
    if (best) {
      const why = describeGood(fenBefore, best)
      sections.push({
        kind: 'better',
        title: 'O melhor era',
        text: `${pt(best.san)}${why ? ` — ${why.charAt(0).toLowerCase()}${why.slice(1)}` : '.'}` +
          (before.pv && before.pv.length > 1 ? ` Sequência provável: ${lineText(fenBefore, before.pv)}.` : ''),
      })
    }
  }

  const tips = TIPS[phase(fenBefore)]
  const hangingNow = !good && hangingPieces(fenAfter, played.color).length > 0
  sections.push({
    kind: 'tip',
    title: 'Dica de mestre',
    text: hangingNow ? TIPS.middlegame[2] : tips[Number(fenBefore.split(' ')[5]) % tips.length],
  })

  const headline = {
    Brilhante: 'Lance brilhante! Você viu algo que poucos veriam.',
    Grande: 'Grande lance! Era o único lance que mantinha a posição.',
    Livro: 'Lance de livro: teoria de abertura conhecida.',
    Ótimo: 'Excelente! Esse é o lance que um mestre jogaria.',
    Bom: 'Bom lance, sua posição continua saudável.',
    Imprecisão: 'Dava para fazer um pouco melhor.',
    Erro: 'Esse lance complicou sua vida.',
    Capivara: 'Opa! Esse lance entrega bastante coisa.',
  }[cls]
  return { headline, sections }
}

// "Dica do Dia": princípios clássicos (Staunton, Lasker, Réti) reescritos com palavras próprias.
export const TIPS = [
  'Antes de cada lance, pergunte: o que o último lance do adversário ameaça?',
  'Desenvolva primeiro os cavalos e os bispos; a dama entra no jogo depois.',
  'Faça o roque cedo: um rei no centro é um alvo fácil.',
  'Não mova o mesmo peão ou peça várias vezes na abertura sem motivo.',
  'Procure sempre xeques, capturas e ameaças, nessa ordem.',
  'Uma peça sem defesa é um convite para o adversário.',
  'Troque peças quando estiver com vantagem de material; evite trocas quando estiver atrás.',
  'Torres adoram colunas abertas e a sétima fileira do adversário.',
  'Cavalo na borda é cavalo triste: no centro ele alcança até 8 casas.',
  'Bispos gostam de diagonais longas e abertas.',
  'No final, o rei é uma peça forte: leve-o para o centro.',
  'Peão passado deve avançar, com o apoio do rei e das peças.',
  'Ao ganhar material, simplifique a posição e evite complicações.',
  'Cada lance deve ter um objetivo: atacar, defender ou melhorar uma peça.',
  'Se você não sabe o que fazer, melhore a sua pior peça.',
  'Lasker dizia que o plano nasce da posição: olhe para onde estão as fraquezas.',
  'Réti mostrou que dá para controlar o centro à distância, com peças, e não só com peões.',
  'Ao ser atacado, pense: posso fugir, defender, bloquear ou contra-atacar?',
  'Ganhar tempo (desenvolver com ameaça) vale muito na abertura.',
  'Não tenha pressa no ataque se o seu rei ainda não está seguro.',
]

/** Mesma dica o dia inteiro, troca a cada dia. */
export function tipOfDay(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5)
  return TIPS[day % TIPS.length]
}

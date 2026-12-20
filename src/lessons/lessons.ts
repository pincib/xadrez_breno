import type { Arrow } from '../components/Board'
import type { IconName } from '../components/Icon'

export type Step = {
  text: string
  fen: string
  arrows?: Arrow[]
  /** lances aceitos (UCI; prefixo de 4 letras aceita qualquer promoção). Sem `expect` = passo só de leitura. */
  expect?: string[]
  done?: string // elogio ao acertar
}
export type Lesson = { id: string; title: string; icon: IconName; summary: string; steps: Step[] }

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

// Textos próprios, inspirados nos princípios clássicos (Staunton, Lasker, Réti) — não são traduções.
export const LESSONS: Lesson[] = [
  {
    id: 'abertura', title: 'Os 3 Princípios da Abertura', icon: 'rocket', summary: 'Centro, desenvolvimento e rei seguro: o roteiro dos primeiros lances.',
    steps: [
      { text: 'No começo da partida, pense em 3 coisas: ocupar o CENTRO, DESENVOLVER as peças e deixar o REI SEGURO.', fen: START,
        arrows: [{ from: 'e2', to: 'e4', color: 'blue' }, { from: 'd2', to: 'd4', color: 'blue' }] },
      { text: 'Ocupe o centro: avance o peão do rei ou da dama duas casas.', fen: START, expect: ['e2e4', 'd2d4'],
        done: 'Isso! Peões no centro controlam casas importantes e abrem caminho para as peças.' },
      { text: 'Agora desenvolva um cavalo em direção ao centro (para f3 ou c3).', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        expect: ['g1f3', 'b1c3'], done: 'Cavalo no jogo! Cavalos no centro alcançam muito mais casas do que na borda.' },
      { text: 'Desenvolva o bispo para uma casa ativa, como c4 ou b5.', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        expect: ['f1c4', 'f1b5'], done: 'Ótimo! Agora o caminho entre o rei e a torre está livre.' },
      { text: 'Hora de proteger o rei: faça o roque pequeno (arraste o rei duas casas para a direita).',
        fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', expect: ['e1g1'],
        done: 'Roque feito! O rei está protegido pelos peões e a torre vai para o centro.' },
    ],
  },
  {
    id: 'regras', title: 'Regras Especiais', icon: 'sparkles', summary: 'Roque grande, en passant e promoção.',
    steps: [
      { text: 'Roque grande: o rei anda duas casas para a esquerda e a torre pula para o lado dele. Faça o roque grande!',
        fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', expect: ['e1c1'],
        done: 'Isso! Só pode rocar se o rei e a torre nunca se moveram e o rei não passa por casa atacada.' },
      { text: 'En passant: o peão preto acabou de andar duas casas e parou ao lado do seu. Capture-o "de passagem", indo para d6.',
        fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', arrows: [{ from: 'e5', to: 'd6', color: 'blue' }], expect: ['e5d6'],
        done: 'Perfeito! O en passant só vale no lance imediatamente seguinte.' },
      { text: 'Promoção: quando o peão chega na última fileira, vira outra peça. Avance e escolha a dama!',
        fen: '8/P6k/8/8/8/8/8/K7 w - - 0 1', expect: ['a7a8'], done: 'Promoveu! Quase sempre a dama é a melhor escolha.' },
    ],
  },
  {
    id: 'valores', title: 'Trocas Inteligentes e Valor das Peças', icon: 'scale', summary: 'Quanto vale cada peça e como não perder material.',
    steps: [
      { text: 'Valores aproximados: peão 1, cavalo 3, bispo 3, torre 5, dama 9. O rei não tem preço: perdê-lo é perder a partida.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
      { text: 'Seu peão pode capturar uma torre (5) ou um cavalo (3). Capture a peça mais valiosa!',
        fen: '4k3/8/8/2r1n3/3P4/8/8/4K3 w - - 0 1', expect: ['d4c5'], done: 'Isso! Sempre compare o valor do que você ganha e do que arrisca.' },
      { text: 'O cavalo em e4 está protegido pelo peão f5, mas o cavalo em c4 está sozinho. Capture a peça desprotegida.',
        fen: '4k3/8/8/5p2/2n1n3/8/8/2R1RK2 w - - 0 1', expect: ['c1c4'],
        done: 'Boa! Capturar o cavalo protegido seria trocar sua torre (5) por um cavalo (3).' },
    ],
  },
  {
    id: 'mates', title: 'Padrões Básicos de Xeque-Mate', icon: 'crown', summary: 'Mate do corredor, dama + rei e escadinha de torres.',
    steps: [
      { text: 'Mate do Corredor: o rei preto está preso atrás dos próprios peões. Dê mate na última fileira!',
        fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', expect: ['a1a8'], done: 'Xeque-mate! Por isso é bom deixar uma "janela" para o seu rei.' },
      { text: 'Dama + Rei: seu rei protege as casas de fuga. Encontre o mate com a dama.',
        fen: '7k/8/6K1/8/8/8/8/1Q6 w - - 0 1', expect: ['b1b8'], done: 'Mate! O rei branco tira as casas g7 e h7; a dama cuida da fileira.' },
      { text: 'Escadinha de Torres: uma torre corta a fuga, a outra dá o xeque. Primeiro, coloque a torre na 7ª fileira.',
        fen: '7k/8/8/8/8/8/R7/1R4K1 w - - 0 1', expect: ['b1b7'], done: 'Agora o rei só tem a 8ª fileira...' },
      { text: 'Termine a escadinha: xeque-mate com a outra torre!', fen: '6k1/1R6/8/8/8/8/R7/6K1 w - - 0 1', expect: ['a2a8'],
        done: 'Escadinha completa! Esse padrão funciona em qualquer lado do tabuleiro.' },
    ],
  },
  {
    id: 'taticas', title: 'Táticas Essenciais', icon: 'sword', summary: 'Garfo, cravada e espeto na prática.',
    steps: [
      { text: 'Garfo: uma peça ataca duas de uma vez. Pule com o cavalo para atacar o rei e a torre ao mesmo tempo!',
        fen: 'r3k3/pp6/8/3N4/8/8/PP6/4K3 w - - 0 1', expect: ['d5c7'], done: 'Garfo! O rei precisa sair do xeque e a torre fica para você.' },
      { text: 'Cravada: o cavalo preto não pode se mexer, senão o rei fica em xeque da sua torre. Ataque-o com um peão!',
        fen: '4k3/pp6/4n3/8/3P4/8/PP6/4RK2 w - - 0 1', arrows: [{ from: 'e1', to: 'e8', color: 'red' }], expect: ['d4d5'],
        done: 'Isso! A peça cravada não pode fugir, então você vai ganhá-la.' },
      { text: 'Espeto: dê xeque no rei; quando ele sair da frente, a dama atrás fica exposta.',
        fen: 'q3k3/8/8/8/8/8/8/4K2R w - - 0 1', expect: ['h1h8'], done: 'Espeto! Depois do rei sair, você captura a dama em a8.' },
    ],
  },
  {
    id: 'xeque', title: 'Xeque: as 3 Formas de Escapar', icon: 'shield', summary: 'Fugir com o rei, bloquear ou capturar quem dá o xeque.',
    steps: [
      { text: 'Quando seu rei está em xeque você PRECISA resolver na hora. Existem só três saídas: capturar a peça que dá o xeque, bloquear o caminho ou fugir com o rei.',
        fen: '4k3/8/8/8/8/8/3q4/2B1K3 w - - 0 1', arrows: [{ from: 'd2', to: 'e1', color: 'red' }] },
      { text: 'A dama preta dá xeque e está sem proteção. Capture a peça que dá o xeque!',
        fen: '4k3/8/8/8/8/8/3q4/2B1K3 w - - 0 1', expect: ['c1d2', 'e1d2'], done: 'Perfeito! Capturar o atacante resolve o xeque e ainda ganha material.' },
      { text: 'A torre dá xeque pela coluna e. Bloqueie colocando seu bispo no caminho.',
        fen: '4k3/4r3/8/8/8/8/3B4/4K3 w - - 0 1', arrows: [{ from: 'e7', to: 'e1', color: 'red' }], expect: ['d2e3'],
        done: 'Bloqueio feito! A peça no meio do caminho protege o rei.' },
      { text: 'Agora não dá para capturar nem bloquear: fuja com o rei para uma casa segura (fora da 1ª fileira).',
        fen: '4k3/8/8/8/8/8/8/r3K3 w - - 0 1', expect: ['e1d2', 'e1e2', 'e1f2'], done: 'Isso! A torre controla a fileira inteira, então o rei precisa subir.' },
    ],
  },
  {
    id: 'centro', title: 'Peões e a Luta pelo Centro', icon: 'target', summary: 'Como atacar, trocar e avançar peões com objetivo.',
    steps: [
      { text: 'As 4 casas centrais (d4, e4, d5, e5) são as mais importantes: peças ali alcançam o tabuleiro todo. Peões são os melhores "donos" do centro.',
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        arrows: [{ from: 'd2', to: 'd4', color: 'blue' }, { from: 'e2', to: 'e4', color: 'blue' }, { from: 'd7', to: 'd5', color: 'red' }, { from: 'e7', to: 'e5', color: 'red' }] },
      { text: 'O peão preto em d5 controla o centro. Desafie-o com o peão da coluna c (o Gambito da Dama).',
        fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2', expect: ['c2c4'],
        done: 'Isso! Atacar o peão central do adversário com um peão lateral é uma ideia clássica.' },
      { text: 'As pretas atacaram seu peão e4 com d5. Capture o peão central delas.',
        fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2', expect: ['e4d5'],
        done: 'Boa! Agora as pretas precisam gastar um lance para recuperar o peão.' },
      { text: 'Peão passado é aquele que não tem peões adversários à frente nem nas colunas vizinhas. Ele deve avançar!',
        fen: '8/5k2/8/3P4/8/8/5K2/8 w - - 0 1', expect: ['d5d6'], done: 'Isso! Cada passo deixa o peão mais perto de virar dama.' },
    ],
  },
  {
    id: 'finais', title: 'Finais de Rei e Peão', icon: 'pawn', summary: 'O rei vira peça de ataque e guia o peão até a promoção.',
    steps: [
      { text: 'No final, com poucas peças, o rei deixa de se esconder e passa a lutar. Regra de ouro: o rei vai NA FRENTE do próprio peão.',
        fen: '8/8/4k3/8/8/8/4P3/4K3 w - - 0 1', arrows: [{ from: 'e1', to: 'e3', color: 'blue' }] },
      { text: 'Comece a levar o rei para frente, ao lado ou na frente do peão.',
        fen: '8/8/4k3/8/8/8/4P3/4K3 w - - 0 1', expect: ['e1d2', 'e1f2'], done: 'Isso! O rei abre caminho e protege o peão.' },
      { text: 'Seu peão está a um passo da promoção e ninguém pode impedir. Promova!',
        fen: '4k3/1P6/8/8/8/8/8/4K3 w - - 0 1', expect: ['b7b8'], done: 'Promoveu! Agora é só dar mate com dama e rei.' },
    ],
  },
  {
    id: 'mate_torre', title: 'Mate com Rei e Torre', icon: 'castle', summary: 'Empurre o rei para a borda e finalize com a torre.',
    steps: [
      { text: 'Com rei e torre contra rei sozinho, o plano é: 1) cortar o rei adversário com a torre, 2) aproximar o seu rei, 3) dar mate na borda.',
        fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', arrows: [{ from: 'a1', to: 'a4', color: 'blue' }] },
      { text: 'Corte o rei preto: coloque a torre na 4ª fileira para ele não conseguir descer.',
        fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1', expect: ['a1a4'], done: 'Isso! Agora o rei preto está preso nas fileiras de cima.' },
      { text: 'O rei preto está na borda e seu rei o encara de frente. Dê o mate com a torre!',
        fen: '2k5/8/2K5/8/8/8/8/7R w - - 0 1', expect: ['h1h8'], done: 'Xeque-mate! O seu rei tira as casas da frente e a torre cuida da fileira.' },
    ],
  },
  {
    id: 'descoberto', title: 'Ataque Descoberto e Xeque Duplo', icon: 'eye', summary: 'Mova uma peça e revele o ataque de outra.',
    steps: [
      { text: 'Ataque descoberto: uma peça sai da frente de outra e "descobre" um ataque. O adversário costuma ver só a peça que se mexeu.',
        fen: '4k3/8/5q2/8/8/8/1N6/B3K3 w - - 0 1', arrows: [{ from: 'a1', to: 'f6', color: 'blue' }] },
      { text: 'O cavalo está tapando o bispo. Mova o cavalo e descubra o ataque do bispo contra a dama!',
        fen: '4k3/8/5q2/8/8/8/1N6/B3K3 w - - 0 1', expect: ['b2c4', 'b2d3', 'b2a4', 'b2d1'],
        done: 'Isso! O bispo agora ataca a dama em f6, e a jogada parecia só um lance de cavalo.' },
      { text: 'Xeque duplo: mova o cavalo dando xeque e revelando o xeque da torre ao mesmo tempo. Contra isso, só o rei pode fugir.',
        fen: '4k3/8/8/8/4N3/8/8/4RK2 w - - 0 1', expect: ['e4d6', 'e4f6'],
        done: 'Xeque duplo! Não dá para bloquear nem capturar duas peças de uma vez.' },
    ],
  },
]

export function matches(step: Step, uci: string) {
  return !!step.expect?.some((e) => uci.startsWith(e))
}

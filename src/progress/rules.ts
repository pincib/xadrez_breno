// Regras de gamificação (PRD §5.1) como funções puras.
import type { IconName } from '../components/Icon'

export type Stats = {
  games: number
  wins: number
  mates: number
  cleanGames: number // partidas com 10+ lances sem Capivara
  brilliants: number
  botWins: number[] // níveis de bot já vencidos
  themes: Record<string, number> // puzzles resolvidos por tema
  bestStreak: number
}
export type SavedGame = { id: string; date: string; mode: 'bot' | 'local'; botLevel?: number; playerColor: 'w' | 'b'; result: string; pgn: string; synced?: boolean }
export type Progress = {
  xp: number
  streak: number
  lastActive: string // YYYY-MM-DD
  freezeUsedWeek: string // semana em que o congelamento grátis foi usado
  lessons: string[]
  puzzles: string[]
  badges: string[]
  games: SavedGame[]
  daily: { date: string; botGames: number; cleanPuzzles: number; lessons: number; claimed: string[] }
  cloudBase?: number // XP da nuvem na última sincronização (Fase 6)
  stats: Stats
}

export const EMPTY: Progress = {
  xp: 0, streak: 0, lastActive: '', freezeUsedWeek: '', lessons: [], puzzles: [], badges: [], games: [],
  daily: { date: '', botGames: 0, cleanPuzzles: 0, lessons: 0, claimed: [] },
  stats: { games: 0, wins: 0, mates: 0, cleanGames: 0, brilliants: 0, botWins: [], themes: {}, bestStreak: 0 },
}

export const TITLES = ['Peão', 'Cavalo Curioso', 'Bispo Estrategista', 'Torre Firme', 'Dama Tática', 'Rei do Tabuleiro']

/** Nível n→n+1 custa 100×n XP. */
export function levelInfo(xp: number) {
  let level = 1, base = 0
  while (xp >= base + 100 * level) base += 100 * level++
  return { level, into: xp - base, need: 100 * level, title: TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 2))] }
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00') - Date.parse(a + 'T12:00')) / 864e5)
const weekKey = (day: string) => String(Math.floor((Date.parse(day + 'T12:00') / 864e5 + 3) / 7))

/** Atualiza a ofensiva para uma atividade em `today` (1 congelamento grátis por semana). */
export function touchStreak(p: Progress, today: string): Progress {
  if (p.lastActive === today) return p
  const gap = p.lastActive ? daysBetween(p.lastActive, today) : Infinity
  if (gap === 1) return { ...p, streak: p.streak + 1, lastActive: today }
  if (gap === 2 && p.freezeUsedWeek !== weekKey(today)) return { ...p, streak: p.streak + 1, lastActive: today, freezeUsedWeek: weekKey(today) }
  return { ...p, streak: 1, lastActive: today }
}

/** Ofensiva exibida hoje (zera se o dia anterior foi perdido sem congelamento possível). */
export function currentStreak(p: Progress, today: string) {
  if (!p.lastActive) return 0
  const gap = daysBetween(p.lastActive, today)
  return gap <= 1 || (gap === 2 && p.freezeUsedWeek !== weekKey(today)) ? p.streak : 0
}

function freshDaily(p: Progress, today: string): Progress {
  return p.daily.date === today ? p : { ...p, daily: { ...EMPTY.daily, date: today } }
}

export const MISSIONS = [
  { id: 'bot', text: 'Jogue 1 partida contra o Bot', xp: 50, done: (d: Progress['daily']) => d.botGames >= 1 },
  { id: 'puzzles', text: 'Resolva 3 puzzles sem errar', xp: 40, done: (d: Progress['daily']) => d.cleanPuzzles >= 3 },
  { id: 'lesson', text: 'Complete 1 aula rápida', xp: 30, done: (d: Progress['daily']) => d.lessons >= 1 },
]

type Badge = { id: string; name: string; desc: string; icon: IconName; test: (p: Progress, totalLessons: number) => boolean }
export const st = (p: Progress): Stats => ({ ...EMPTY.stats, ...p.stats })
const theme = (p: Progress, t: string) => st(p).themes[t] ?? 0
const beat = (lvl: number) => (p: Progress) => st(p).botWins.includes(lvl)

export const BADGES: Badge[] = [
  { id: 'first_game', name: 'Primeira Partida', desc: 'Termine uma partida', icon: 'pawn', test: (p) => st(p).games >= 1 },
  { id: 'first_win', name: 'Primeira Vitória', desc: 'Vença o bot pela primeira vez', icon: 'trophy', test: (p) => st(p).wins >= 1 },
  { id: 'first_mate', name: 'Primeiro Xeque-Mate', desc: 'Vença por xeque-mate', icon: 'crown', test: (p) => st(p).mates >= 1 },
  { id: 'zero_capivara', name: 'Zero Capivaras', desc: 'Partida de 10+ lances sem erro grave', icon: 'shield', test: (p) => st(p).cleanGames >= 1 },
  { id: 'clean_5', name: 'Mão Firme', desc: '5 partidas sem erro grave', icon: 'shield', test: (p) => st(p).cleanGames >= 5 },
  { id: 'brilliant', name: 'Lance Brilhante', desc: 'Faça um lance Brilhante', icon: 'sparkles', test: (p) => st(p).brilliants >= 1 },
  { id: 'games_10', name: 'Jogador Assíduo', desc: 'Termine 10 partidas', icon: 'calendar', test: (p) => st(p).games >= 10 },
  { id: 'beat_400', name: 'Venceu o Aprendiz', desc: 'Vença o bot 400', icon: 'robot', test: beat(400) },
  { id: 'beat_700', name: 'Venceu o Curioso', desc: 'Vença o bot 700', icon: 'robot', test: beat(700) },
  { id: 'beat_1000', name: 'Venceu o Tático', desc: 'Vença o bot 1000', icon: 'robot', test: beat(1000) },
  { id: 'beat_1300', name: 'Venceu o Clube', desc: 'Vença o bot 1300', icon: 'robot', test: beat(1300) },
  { id: 'beat_mestre', name: 'Venceu o Mestre', desc: 'Vença o bot 1600', icon: 'trophy', test: beat(1600) },
  { id: 'puzzles_10', name: '10 Puzzles', desc: 'Resolva 10 puzzles', icon: 'puzzle', test: (p) => p.puzzles.length >= 10 },
  { id: 'puzzles_50', name: '50 Puzzles', desc: 'Resolva 50 puzzles', icon: 'puzzle', test: (p) => p.puzzles.length >= 50 },
  { id: 'puzzles_100', name: '100 Puzzles', desc: 'Resolva 100 puzzles', icon: 'medal', test: (p) => p.puzzles.length >= 100 },
  { id: 'fork_hunter', name: 'Caçador de Garfos', desc: '10 puzzles de garfo', icon: 'sword', test: (p) => theme(p, 'fork') >= 10 },
  { id: 'pin_master', name: 'Mestre da Cravada', desc: '10 puzzles de cravada', icon: 'target', test: (p) => theme(p, 'pin') >= 10 },
  { id: 'mate_master', name: 'Mestre do Mate', desc: '20 puzzles de mate', icon: 'crown', test: (p) => theme(p, 'mateIn1') + theme(p, 'mateIn2') >= 20 },
  { id: 'first_lesson', name: 'Primeira Aula', desc: 'Conclua uma aula', icon: 'book', test: (p) => p.lessons.length >= 1 },
  { id: 'all_lessons', name: 'Formado', desc: 'Conclua todas as aulas', icon: 'graduation', test: (p, n) => p.lessons.length >= n },
  { id: 'streak_3', name: 'Esquentando', desc: '3 dias seguidos', icon: 'flame', test: (p) => p.streak >= 3 },
  { id: 'streak_7', name: 'Semana de Fogo', desc: '7 dias seguidos', icon: 'flame', test: (p) => p.streak >= 7 },
  { id: 'streak_30', name: 'Imparável', desc: '30 dias seguidos', icon: 'bolt', test: (p) => p.streak >= 30 },
  { id: 'level_5', name: 'Nível 5', desc: 'Chegue ao nível 5', icon: 'star', test: (p) => levelInfo(p.xp).level >= 5 },
]

export type Event =
  | { type: 'game'; game: SavedGame; moves: number; won: boolean; mate: boolean; goodMoves: number; capivaras: number; brilliants: number }
  | { type: 'puzzle'; id: string; theme: string; firstTry: boolean }
  | { type: 'lesson'; id: string; totalLessons: number }

/** Aplica um evento: XP (com anti-farm), ofensiva, missões, estatísticas e conquistas. Retorna o XP ganho e badges novas. */
export function apply(prev: Progress, e: Event, today: string, totalLessons = Infinity): { p: Progress; gained: number; newBadges: string[] } {
  let p = freshDaily(prev, today)
  let stats = st(p)
  let gained = 0

  if (e.type === 'game') {
    p = { ...p, games: [e.game, ...p.games].slice(0, 100) }
    if (e.game.mode === 'bot') p = { ...p, daily: { ...p.daily, botGames: p.daily.botGames + 1 } }
    const counts = e.moves >= 10 // anti-farm: partida curta não dá XP nem conta como "sem capivara"
    if (counts) gained += (e.game.mode === 'bot' ? (e.won ? 50 : 20) : 0) + 3 * e.goodMoves
    stats = {
      ...stats,
      games: stats.games + 1,
      wins: stats.wins + +e.won,
      mates: stats.mates + +(e.won && e.mate),
      cleanGames: stats.cleanGames + +(counts && e.capivaras === 0),
      brilliants: stats.brilliants + e.brilliants,
      botWins: e.won && e.game.botLevel && !stats.botWins.includes(e.game.botLevel) ? [...stats.botWins, e.game.botLevel] : stats.botWins,
    }
  } else if (e.type === 'puzzle') {
    if (!p.puzzles.includes(e.id)) {
      gained += e.firstTry ? 10 : 5
      p = { ...p, puzzles: [...p.puzzles, e.id] }
      stats = { ...stats, themes: { ...stats.themes, [e.theme]: (stats.themes[e.theme] ?? 0) + 1 } }
    }
    if (e.firstTry) p = { ...p, daily: { ...p.daily, cleanPuzzles: p.daily.cleanPuzzles + 1 } }
  } else {
    if (!p.lessons.includes(e.id)) {
      gained += 30
      p = { ...p, lessons: [...p.lessons, e.id] }
    }
    p = { ...p, daily: { ...p.daily, lessons: p.daily.lessons + 1 } }
    totalLessons = e.totalLessons
  }

  for (const m of MISSIONS)
    if (m.done(p.daily) && !p.daily.claimed.includes(m.id)) {
      gained += m.xp
      p = { ...p, daily: { ...p.daily, claimed: [...p.daily.claimed, m.id] } }
    }

  if (gained > 0) p = touchStreak(p, today)
  p = { ...p, xp: p.xp + gained, stats: { ...stats, bestStreak: Math.max(stats.bestStreak, p.streak) } }
  const newBadges = BADGES.filter((b) => !p.badges.includes(b.id) && b.test(p, totalLessons)).map((b) => b.id)
  return { p: { ...p, badges: [...p.badges, ...newBadges] }, gained, newBadges }
}

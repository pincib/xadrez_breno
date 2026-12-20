import type { Progress, SavedGame } from '../progress/rules'

export type Cloud = {
  xp: number
  streak: number
  lastActive: string
  lessons: string[]
  puzzles: string[]
  badges: string[]
  games: SavedGame[]
}

/**
 * Junta progresso local (convidado ou outro aparelho) com a nuvem sem duplicar XP.
 * `cloudBase` = XP da nuvem na última sincronização; só a diferença local desde então é somada.
 */
export function mergeProgress(local: Progress, cloud: Cloud): Progress {
  const localGain = Math.max(0, local.xp - (local.cloudBase ?? 0))
  const xp = cloud.xp + localGain
  const newer = local.lastActive > cloud.lastActive
  const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]
  const games = [...local.games, ...cloud.games.filter((g) => !local.games.some((l) => l.id === g.id))]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 100)
  return {
    ...local,
    xp,
    cloudBase: xp,
    streak: newer ? local.streak : cloud.streak,
    lastActive: newer ? local.lastActive : cloud.lastActive,
    lessons: union(local.lessons, cloud.lessons),
    puzzles: union(local.puzzles, cloud.puzzles),
    badges: union(local.badges, cloud.badges),
    games,
  }
}

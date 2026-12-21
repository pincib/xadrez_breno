import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { levelInfo } from '../progress/rules'
import { getProgress, setProgress } from '../progress/store'
import { PUZZLES } from '../puzzles/puzzles'
import { mergeProgress, type Cloud } from './merge'

// Configure em app/.env.local (veja .env.example). Sem isso o app fica no modo convidado.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null

async function pull(sb: SupabaseClient, uid: string): Promise<Cloud> {
  const [prof, les, puz, bad, games] = await Promise.all([
    sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
    sb.from('lesson_progress').select('lesson_id'),
    sb.from('puzzle_attempts').select('puzzle_id').eq('solved', true),
    sb.from('user_badges').select('badge_id'),
    sb.from('games').select('*').order('created_at', { ascending: false }).limit(100),
  ])
  for (const r of [prof, les, puz, bad, games]) if (r.error) throw r.error
  return {
    xp: prof.data?.xp ?? 0,
    streak: prof.data?.streak_count ?? 0,
    lastActive: prof.data?.last_active_date ?? '',
    lessons: les.data!.map((r) => r.lesson_id),
    puzzles: puz.data!.map((r) => r.puzzle_id),
    badges: bad.data!.map((r) => r.badge_id),
    games: games.data!.map((g) => ({
      id: g.id, date: g.created_at, mode: g.mode, botLevel: g.bot_level ?? undefined, playerColor: g.player_color, result: g.result, pgn: g.pgn, synced: true,
    })),
  }
}

/** Puxa da nuvem, junta com o local (sem duplicar XP) e envia o resultado. */
export async function sync() {
  const sb = supabase
  if (!sb) throw new Error('Supabase não configurado.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) throw new Error('Faça login primeiro.')

  const before = getProgress()
  const merged = mergeProgress(before, await pull(sb, user.id))
  const theme = (id: string) => PUZZLES.find((p) => p.id === id)?.theme ?? null
  const now = new Date().toISOString()
  const none = { error: null }
  const results = await Promise.all([
    sb.from('profiles').upsert({
      id: user.id, xp: merged.xp, level: levelInfo(merged.xp).level, streak_count: merged.streak, last_active_date: merged.lastActive || null,
    }),
    !merged.lessons.length ? none : sb.from('lesson_progress').upsert(merged.lessons.map((lesson_id) => ({ lesson_id })), { onConflict: 'user_id,lesson_id', ignoreDuplicates: true }),
    !merged.puzzles.length ? none : sb.from('puzzle_attempts').upsert(merged.puzzles.map((puzzle_id) => ({ puzzle_id, theme: theme(puzzle_id), solved: true, solved_at: now })), { onConflict: 'user_id,puzzle_id', ignoreDuplicates: true }),
    !merged.badges.length ? none : sb.from('user_badges').upsert(merged.badges.map((badge_id) => ({ badge_id })), { onConflict: 'user_id,badge_id', ignoreDuplicates: true }),
    !merged.games.some((g) => !g.synced) ? none : sb.from('games').upsert(merged.games.filter((g) => !g.synced).map((g) => ({
      id: g.id, mode: g.mode, bot_level: g.botLevel ?? null, player_color: g.playerColor, result: g.result, pgn: g.pgn, created_at: g.date,
    })), { ignoreDuplicates: true }),
  ])
  for (const r of results) if (r.error) throw r.error
  // shortcut: dois aparelhos sincronizando no mesmo instante podem perder XP de um deles; resolver com uma função RPC atômica se virar problema.
  // Relê o progresso atual: o jogador pode ter jogado durante a rede. Só o ganho desde `before` entra de novo.
  const sent = new Set(merged.games.map((g) => g.id))
  const final = mergeProgress({ ...getProgress(), cloudBase: before.xp }, merged)
  setProgress({ ...final, cloudBase: merged.xp, games: final.games.map((g) => (sent.has(g.id) ? { ...g, synced: true } : g)) })
}

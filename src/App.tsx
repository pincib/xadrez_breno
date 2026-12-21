import { lazy, Suspense, useEffect, useState } from 'react'
import { BadgeMedal } from './components/BadgeMedal'
import { Icon, type IconName } from './components/Icon'
import type { GameResult } from './pages/Game'
import { Home } from './pages/Home'
import { BADGES, currentStreak, dayKey } from './progress/rules'
import { onToast, record, useProgress, type Toast } from './progress/store'
import { GOOD } from './tutor/tutor'

const Game = lazy(() => import('./pages/Game').then((m) => ({ default: m.Game })))
const Lessons = lazy(() => import('./pages/Lessons').then((m) => ({ default: m.Lessons })))
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })))
const Puzzles = lazy(() => import('./pages/Puzzles').then((m) => ({ default: m.Puzzles })))
const Review = lazy(() => import('./pages/Review').then((m) => ({ default: m.Review })))

export type Page = 'Início' | 'Jogar' | 'Puzzles' | 'Aulas' | 'Perfil'
const NAV: [Page, IconName][] = [['Início', 'home'], ['Jogar', 'pawn'], ['Puzzles', 'puzzle'], ['Aulas', 'book'], ['Perfil', 'user']]

function saveGame(r: GameResult) {
  const won = r.mode === 'bot' && (r.result === '1-0') === (r.playerColor === 'w') && r.result !== '1/2-1/2'
  const mine = r.feedbacks.filter((c, i) => (i % 2 === 0) === (r.playerColor === 'w') && c)
  record({
    type: 'game',
    game: { id: crypto.randomUUID(), date: new Date().toISOString(), mode: r.mode, botLevel: r.botLevel, playerColor: r.playerColor, result: r.result, pgn: r.pgn },
    moves: r.moves, won, mate: r.mate,
    goodMoves: mine.filter((c) => GOOD.includes(c!)).length,
    capivaras: mine.filter((c) => c === 'Capivara').length,
    brilliants: mine.filter((c) => c === 'Brilhante').length,
  })
}

export default function App() {
  const [page, setPage] = useState<Page>('Início')
  const [review, setReview] = useState<{ pgn: string; color: 'w' | 'b' } | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const p = useProgress()

  useEffect(() => {
    onToast((t) => {
      setToast(t)
      setTimeout(() => setToast(null), 3500)
    })
  }, [])

  const go = (pg: Page) => { setReview(null); setPage(pg) }
  const openReview = (pgn: string, color: 'w' | 'b') => setReview({ pgn, color })

  return (
    <div className="min-h-dvh pb-20 lg:grid lg:grid-cols-[220px_1fr] lg:pb-0">
      <aside className="hidden flex-col gap-2 bg-navy p-4 text-white lg:flex">
        <div className="mb-4 flex items-center gap-2 font-display text-2xl font-extrabold">
          <img src="/sprites/wN.svg" alt="" className="size-10" /> XequeMestre
        </div>
        {NAV.map(([n, icon]) => (
          <button key={n} type="button" onClick={() => go(n)} aria-current={page === n}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-left font-display font-bold ${page === n ? 'bg-navy-light ring-2 ring-gold' : 'hover:bg-navy-light'}`}>
            <Icon name={icon} /> {n}
          </button>
        ))}
        <div className="mt-auto rounded-2xl bg-navy-light p-3 font-display font-bold">
          <div className="flex items-center gap-2"><Icon name="flame" className="size-5 text-orange" /> {currentStreak(p, dayKey())} {currentStreak(p, dayKey()) === 1 ? 'dia' : 'dias'}</div>
          <div className="flex items-center gap-2"><Icon name="bolt" className="size-5 text-gold" /> {p.xp.toLocaleString('pt-BR')} XP</div>
        </div>
      </aside>

      <div className="min-w-0">
        <Suspense fallback={<div className="p-6 font-display font-bold">Carregando…</div>}>
        {review ? <Review pgn={review.pgn} playerColor={review.color} onExit={() => setReview(null)} />
          : page === 'Início' ? <Home go={go} />
          : page === 'Puzzles' ? <Puzzles />
          : page === 'Aulas' ? <Lessons />
          : page === 'Perfil' ? <Profile onReview={openReview} />
          : null}
        {/* o jogo fica montado ao trocar de aba para não perder a partida em andamento */}
        <div hidden={!!review || page !== 'Jogar'}><Game onFinish={saveGame} onReview={openReview} /></div>
        </Suspense>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t-2 border-line bg-white py-1 lg:hidden">
        {NAV.map(([n, icon]) => (
          <button key={n} type="button" onClick={() => go(n)} aria-current={page === n}
            className={`flex flex-col items-center px-2 font-display text-xs font-bold ${page === n ? 'text-navy' : 'text-ink/40'}`}>
            <Icon name={icon} className="size-6" />{n}
          </button>
        ))}
      </nav>

      {toast && (
        <div role="status" className="toast-in fixed inset-x-0 top-4 z-50 mx-auto w-fit max-w-[90vw] rounded-2xl border-b-4 border-gold-dark bg-gold px-6 py-3 text-center font-display font-extrabold text-navy shadow-lg">
          {toast.levelUp && <div className="flex items-center justify-center gap-2 text-xl"><Icon name="star" /> Subiu de nível!</div>}
          {toast.gained > 0 && <div className="flex items-center justify-center gap-1"><Icon name="bolt" /> +{toast.gained} XP</div>}
          {toast.newBadges.map((id) => {
            const b = BADGES.find((x) => x.id === id)!
            return <div key={id} className="mt-1 flex items-center gap-2 text-left"><BadgeMedal icon={b.icon} unlocked size="size-10" /> Conquista: {b.name}</div>
          })}
        </div>
      )}
    </div>
  )
}

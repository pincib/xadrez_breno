import type { CoachReport, CoachSection } from '../tutor/coach'
import { LABEL, type Classification } from '../tutor/tutor'
import { Icon, type IconName } from './Icon'

export const CLS_STYLE: Record<Classification, { bg: string; text: string; icon: IconName }> = {
  Brilhante: { bg: 'bg-sky', text: 'text-sky-dark', icon: 'sparkles' },
  Grande: { bg: 'bg-sky', text: 'text-sky-dark', icon: 'crown' },
  Livro: { bg: 'bg-navy', text: 'text-navy', icon: 'book' },
  Ótimo: { bg: 'bg-success', text: 'text-success-dark', icon: 'star' },
  Bom: { bg: 'bg-success', text: 'text-success-dark', icon: 'check' },
  Imprecisão: { bg: 'bg-orange', text: 'text-orange', icon: 'info' },
  Erro: { bg: 'bg-orange', text: 'text-orange', icon: 'alert' },
  Capivara: { bg: 'bg-coral', text: 'text-coral', icon: 'alert' },
}

const SECTION: Record<CoachSection['kind'], { icon: IconName; color: string }> = {
  move: { icon: 'pawn', color: 'text-navy bg-navy/10' },
  eval: { icon: 'chart', color: 'text-navy bg-navy/10' },
  threat: { icon: 'alert', color: 'text-coral bg-coral/10' },
  better: { icon: 'target', color: 'text-success-dark bg-success/10' },
  plan: { icon: 'route', color: 'text-sky-dark bg-sky/10' },
  tip: { icon: 'bulb', color: 'text-gold-dark bg-gold/15' },
}

export function ClsBadge({ cls }: { cls: Classification }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 font-display text-sm font-extrabold text-white ${CLS_STYLE[cls].bg}`}>
      <Icon name={CLS_STYLE[cls].icon} className="size-4" /> {LABEL[cls]}
    </span>
  )
}

/** Explicação detalhada em seções; `compact` mostra só as 2 primeiras e um botão para expandir. */
export function CoachSections({ report, open, onToggle }: { report: CoachReport; open: boolean; onToggle: () => void }) {
  const list = open ? report.sections : report.sections.filter((s) => s.kind === 'threat' || s.kind === 'better' || s.kind === 'move').slice(0, 2)
  return (
    <div className="flex flex-col gap-2">
      <p className="font-display text-base font-extrabold text-navy">{report.headline}</p>
      {list.map((s) => (
        <div key={s.kind} className="flex gap-3">
          <span className={`grid size-8 shrink-0 place-items-center rounded-xl ${SECTION[s.kind].color}`}><Icon name={SECTION[s.kind].icon} className="size-4" /></span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-ink/50">{s.title}</p>
            <p className="text-[15px] leading-snug">{s.text}</p>
          </div>
        </div>
      ))}
      <button type="button" onClick={onToggle} className="self-start text-sm font-bold text-sky-dark underline-offset-2 hover:underline">
        {open ? 'Mostrar menos' : 'Ver explicação completa'}
      </button>
    </div>
  )
}

import { Icon, type IconName } from './Icon'

/** Medalha: hexágono dourado (desbloqueada) ou cinza com cadeado (bloqueada). */
export function BadgeMedal({ icon, unlocked, size = 'size-16' }: { icon: IconName; unlocked: boolean; size?: string }) {
  return (
    <span className={`relative inline-grid shrink-0 place-items-center ${size}`}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full" aria-hidden>
        <path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill={unlocked ? '#FFC800' : '#E5E5E5'} stroke={unlocked ? '#E5A400' : '#C9C9C9'} strokeWidth="3" />
        <path d="M32 11 50 21.5v21L32 53 14 42.5v-21z" fill={unlocked ? '#14214A' : '#F7F9FC'} />
      </svg>
      <Icon name={unlocked ? icon : 'lock'} className={`relative size-1/3 ${unlocked ? 'text-gold' : 'text-ink/40'}`} />
    </span>
  )
}

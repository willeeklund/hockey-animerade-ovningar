import type { Celebration as Kind } from '../game/progress'

const COLORS: Record<Kind, string[]> = {
  plain: [],
  confetti: ['#d62828', '#f8fafc', '#fde047'],
  gold: ['#fde047', '#eab308', '#fef9c3'],
  rainbow: ['#ef4444', '#f97316', '#fde047', '#22c55e', '#3b82f6', '#a855f7'],
}
const PIECES = 28

export function Celebration({ kind }: { kind: Kind }) {
  const colors = COLORS[kind]
  if (!colors.length) return null
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: PIECES }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 7) * 0.12}s`, animationDuration: `${1.6 + (i % 5) * 0.25}s` }} />
      ))}
    </div>
  )
}

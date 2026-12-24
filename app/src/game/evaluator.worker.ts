import type { Choice, LiveMatch } from './liveMatch'
import { judge, rate, type Option } from './evaluate'

export type Ask = { id: number; situation: LiveMatch } | { id: number; choice: Choice }

let current: { id: number; situation: LiveMatch; options: Option[] } | null = null

self.onmessage = (e: MessageEvent<Ask>) => {
  const a = e.data
  if ('situation' in a) current = { ...a, options: rate(a.situation) }
  else if (current?.id === a.id) self.postMessage({ id: a.id, verdict: judge(current.situation, a.choice, current.options) })
}

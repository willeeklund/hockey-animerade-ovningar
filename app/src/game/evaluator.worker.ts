import type { Choice, LiveMatch } from './liveMatch'
import { lessonStep } from './lesson'
import { judge, rate } from './evaluate'
import type { Option } from './roles/role'

export type Ask = { id: number; situation: LiveMatch } | { id: number; choice: Choice } | { id: number; lesson: LiveMatch; step: number }

let current: { id: number; situation: LiveMatch; options: Option[] } | null = null

self.onmessage = (e: MessageEvent<Ask>) => {
  const a = e.data
  if ('lesson' in a) self.postMessage({ id: a.id, step: lessonStep(a.lesson, a.step) })
  else if ('situation' in a) current = { ...a, options: rate(a.situation) }
  else if (current?.id === a.id) self.postMessage({ id: a.id, verdict: judge(current.situation, a.choice, current.options) })
}

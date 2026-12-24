import type { Verdict } from '../game/evaluate'
import { snapshot, type Choice, type LiveMatch, type PendingChoice } from '../game/liveMatch'

export interface Judged {
  verdict: Verdict
  situation: LiveMatch
}

export class Judge {
  private worker = new Worker(new URL('../game/evaluator.worker.ts', import.meta.url), { type: 'module' })
  private seen: PendingChoice | null = null
  private id = 0
  private waiting = new Map<number, { situation: LiveMatch; done: (j: Judged) => void }>()
  private situation: LiveMatch | null = null

  constructor() {
    this.worker.onmessage = (e: MessageEvent<{ id: number; verdict: Verdict }>) => {
      const w = this.waiting.get(e.data.id)
      this.waiting.delete(e.data.id)
      w?.done({ verdict: e.data.verdict, situation: w.situation })
    }
    this.worker.onerror = () => this.waiting.clear()
  }

  watch(m: LiveMatch) {
    if (!m.choice || m.choice === this.seen) return
    this.seen = m.choice
    this.situation = snapshot(m)
    this.worker.postMessage({ id: ++this.id, situation: this.situation })
  }

  decide(choice: Choice, done: (j: Judged) => void) {
    if (!this.situation) return
    this.waiting.set(this.id, { situation: this.situation, done })
    this.worker.postMessage({ id: this.id, choice })
  }

  get busy() {
    return this.waiting.size > 0
  }

  forget() {
    this.waiting.clear()
  }

  dispose() {
    this.worker.terminate()
  }
}

import { playByBots, type CupMatch } from './tournament'

self.onmessage = (e: MessageEvent<{ match: CupMatch; seed: number }>) => {
  self.postMessage({ id: e.data.match.id, score: playByBots(e.data.match, e.data.seed) })
}

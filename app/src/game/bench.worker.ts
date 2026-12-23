import { simulate } from '../engine/simulate'
import type { Scenario } from '../model/types'

const RUNS = 40
const SECONDS = 4

self.onmessage = (e: MessageEvent<Scenario>) => {
  const s = e.data
  const start = performance.now()
  for (let seed = 1; seed <= RUNS; seed++) simulate({ ...s, settings: { ...s.settings, autonomous: true, durationSec: SECONDS, seed } })
  self.postMessage(performance.now() - start)
}

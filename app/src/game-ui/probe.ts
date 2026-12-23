import type { Scenario } from '../model/types'
import type { Quality } from './GameStage'

const SETTLE_MS = 2000
const MEASURE_MS = 22000
const WORKER_TIMEOUT_MS = 60000

interface Fps {
  fps: number
  low: number
}

export interface ProbeResult {
  full: Fps
  light: Fps
  rolloutMs: number | null
  device: string
}

export interface Probe {
  frame: (ms: number) => void
  cancel: () => void
}

interface Callbacks {
  quality: (q: Quality) => void
  status: (text: string) => void
  done: (r: ProbeResult) => void
}

export function summarize(frames: number[]): Fps {
  if (!frames.length) return { fps: 0, low: 0 }
  const total = frames.reduce((a, b) => a + b, 0)
  const slowest = [...frames].sort((a, b) => b - a).slice(0, Math.max(1, Math.ceil(frames.length * 0.01)))
  return { fps: Math.round((frames.length * 1000) / total), low: Math.round((slowest.length * 1000) / slowest.reduce((a, b) => a + b, 0)) }
}

export function startProbe(scenario: Scenario, cb: Callbacks): Probe {
  let cancelled = false
  let sample: number[] | null = null
  let worker: Worker | null = null
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

  const measure = async (q: Quality, text: string) => {
    cb.quality(q)
    cb.status(text)
    await wait(SETTLE_MS)
    const frames: number[] = []
    sample = frames
    await wait(MEASURE_MS)
    sample = null
    return summarize(frames)
  }

  const rollouts = () =>
    new Promise<number | null>((resolve) => {
      worker = new Worker(new URL('../game/bench.worker.ts', import.meta.url), { type: 'module' })
      const timer = setTimeout(() => resolve(null), WORKER_TIMEOUT_MS)
      const finish = (ms: number | null) => {
        clearTimeout(timer)
        resolve(ms)
      }
      worker.onmessage = (e: MessageEvent<number>) => finish(e.data)
      worker.onerror = () => finish(null)
      worker.postMessage(scenario)
    })

  const run = async () => {
    const full = await measure('full', 'Mäter full grafik …')
    if (cancelled) return
    const light = await measure('light', 'Mäter lätt grafik …')
    if (cancelled) return
    cb.status('Räknar på val …')
    const rolloutMs = await rollouts()
    worker?.terminate()
    if (cancelled) return
    cb.done({ full, light, rolloutMs, device: `${screen.width} × ${screen.height}, ${devicePixelRatio}x` })
  }
  void run()

  return {
    frame: (ms) => sample?.push(ms),
    cancel: () => {
      cancelled = true
      worker?.terminate()
    },
  }
}

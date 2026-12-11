import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it } from 'vitest'
import { resolvePass } from '../src/editor/library'
import { simulate } from '../src/engine/simulate'
import type { Scenario, TrainingPassFile } from '../src/model/types'

const env = process.env
const file = env.FILE

function scenarioOf(path: string): Scenario {
  const data = JSON.parse(readFileSync(resolve(path), 'utf8'))
  if (!Array.isArray(data.scenarios)) return data as Scenario
  const pass = resolvePass(data as TrainingPassFile)
  const ex = env.EX ?? '0'
  return pass.scenarios.find((s) => s.id === ex) ?? pass.scenarios[Number(ex)]
}

describe.skipIf(!file)('inspect', () => {
  it('prints the timeline', () => {
    const s = scenarioOf(file!)
    const r = simulate(s)
    const frame = (t: number) => r.frames[Math.min(r.frames.length - 1, Math.max(0, Math.round(t / r.dt)))]
    const at = (t: number, id: string) => {
      const p = frame(t).players[id]
      return p ? `${p.x.toFixed(1)},${p.y.toFixed(1)}${p.q ? 'q' : ''}` : '-'
    }
    const out: string[] = [`SCENARIO ${s.id} (${s.settings.layout ?? 'full'}) ${r.duration.toFixed(1)} s`]
    out.push('EVENTS ' + r.events.map((e) => `${e.t.toFixed(1)} ${e.kind}${e.playerId ? ` ${e.playerId}@${at(e.t, e.playerId)}` : ''}`).join(' | '))
    const ids = env.IDS ? env.IDS.split(',') : s.players.filter((p) => p.role !== 'G').map((p) => p.id)
    const step = Number(env.STEP ?? 1)
    const t0 = Number(env.FROM ?? 0)
    const t1 = Number(env.TO ?? r.duration)
    for (let t = t0; t <= t1 + 1e-6; t += step) out.push(`${t.toFixed(2).padStart(6)}  ` + ids.map((id) => `${id} ${at(t, id)}`).join('  '))
    if (env.PUCKS) {
      for (let t = t0; t <= t1 + 1e-6; t += step) {
        const f = frame(t)
        out.push(`PUCK ${t.toFixed(2)} ` + Object.entries(f.pucks).filter(([, k]) => !k.s).map(([id, k]) => `${id} ${k.x.toFixed(1)},${k.y.toFixed(1)} ${k.c ?? 'free'}`).join('  '))
      }
    }
    const pairs = env.PAIRS ? env.PAIRS.split(';').map((x) => x.split(',')) : []
    for (const [a, b, from, to] of pairs) {
      let best = Infinity
      let when = 0
      for (const f of r.frames) {
        if (f.t < Number(from ?? 0) || f.t > Number(to ?? r.duration)) continue
        const p = f.players[a]
        const q = f.players[b]
        if (!p || !q) continue
        const d = Math.hypot(p.x - q.x, p.y - q.y)
        if (d < best) {
          best = d
          when = f.t
        }
      }
      out.push(`MIN ${a}-${b} ${best.toFixed(2)} m at ${when.toFixed(1)} s`)
    }
    console.log(out.join('\n'))
  })
})

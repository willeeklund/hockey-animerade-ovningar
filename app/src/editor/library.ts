import type { ExerciseRef, Layout, Scenario, TrainingPass, TrainingPassFile } from '../model/types'
import { buildOverview } from './overview'

const files = import.meta.glob<Scenario>('../../../ovningar/*.json', { eager: true, import: 'default' })

export const EXERCISES: Scenario[] = Object.values(files).sort((a, b) => a.name.localeCompare(b.name, 'sv'))

const byId = new Map(EXERCISES.map((s) => [s.id, s]))

export const exercise = (id: string) => byId.get(id)

const isRef = (s: Scenario | ExerciseRef): s is ExerciseRef => 'ref' in s

export function missingRefs(file: TrainingPassFile) {
  return file.scenarios.filter(isRef).filter((r) => !byId.has(r.ref)).map((r) => r.ref)
}

export function resolvePass(file: TrainingPassFile): TrainingPass {
  const scenarios = file.scenarios.flatMap((s) => {
    if (!isRef(s)) return [s]
    const base = byId.get(s.ref)
    if (!base) return []
    const copy = structuredClone(base)
    if (s.mirror) copy.settings.mirror = !copy.settings.mirror
    return [{ ...copy, ...(s.id ? { id: s.id } : {}), ...(s.name ? { name: s.name } : {}), ...(s.notes ? { notes: s.notes } : {}) }]
  })
  const overview = file.stations?.length ? [buildOverview(file.stations, scenarios)] : []
  return { name: file.name, notes: file.notes, scenarios: [...overview, ...scenarios] }
}

const BANK_GROUPS: { slug: string; name: string; layouts: (Layout | undefined)[] }[] = [
  { slug: 'horn', name: 'Hörnövningar', layouts: ['corner'] },
  { slug: 'zonspel', name: 'Zonspelsövningar', layouts: ['zone'] },
  { slug: 'mittzon', name: 'Mittzonsövningar', layouts: ['neutral'] },
  { slug: 'helplan', name: 'Helplansövningar', layouts: ['full', 'floorball', undefined] },
]

export const BANK_PASSES = BANK_GROUPS.map((g) => ({
  slug: g.slug,
  pass: {
    name: g.name,
    notes: 'Standardövningar som återanvänds i träningspassen. Öppna en övning och spara den för att bygga vidare på den.',
    scenarios: EXERCISES.filter((s) => g.layouts.includes(s.settings.layout)),
  } satisfies TrainingPass,
})).filter((g) => g.pass.scenarios.length > 0)

import type { TrainingPass, TrainingPassFile } from '../model/types'
import { BANK_PASSES, resolvePass } from './library'

export interface BuiltinPass {
  id: string
  course: string
  pass: TrainingPass
}

const own = import.meta.glob<TrainingPassFile>('../../../traningspass/*.json', { eager: true, import: 'default' })
const bu2 = import.meta.glob<TrainingPass>('../../../hockey-BU2-ovningar/*/traningspass.json', { eager: true, import: 'default' })

function slugOf(path: string) {
  const parts = path.split('/')
  const file = parts.at(-1)!.replace(/\.json$/, '')
  return (file === 'traningspass' ? parts.at(-2)! : file).toLowerCase()
}

function passesOf(slug: string, course: string, files: Record<string, TrainingPass>): BuiltinPass[] {
  return Object.entries(files)
    .map(([path, pass]) => ({ id: `${slug}/${slugOf(path)}`, course, pass }))
    .sort((a, b) => a.id.localeCompare(b.id, 'sv', { numeric: true }))
}

const ownResolved = Object.fromEntries(Object.entries(own).map(([path, file]) => [path, resolvePass(file)]))
const bank: BuiltinPass[] = BANK_PASSES.map((b) => ({ id: `ovningsbank/${b.slug}`, course: 'Övningsbank', pass: b.pass }))

export const BUILTIN_PASSES: BuiltinPass[] = [...passesOf('egna', 'Egna pass', ownResolved), ...bank, ...passesOf('bu2', 'BU2-kursen', bu2)]

export const builtinPass = (id: string) => BUILTIN_PASSES.find((p) => p.id === id)

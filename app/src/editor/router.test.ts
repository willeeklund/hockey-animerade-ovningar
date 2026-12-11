import { describe, expect, it } from 'vitest'
import { deckLabels } from './overview'
import { formatRoute, parseHash } from './router'

describe('länkar med översikt', () => {
  it('översikten får /oversikt och övningarna räknas utan den', () => {
    expect(formatRoute({ passId: 'egna/2026-12-01', overview: true, present: false })).toBe('#!/pass/egna/2026-12-01/oversikt')
    expect(parseHash('#!/pass/egna/2026-12-01/oversikt/helskarm')).toEqual({ passId: 'egna/2026-12-01', overview: true, present: true })
    expect(parseHash('#!/pass/egna/2026-12-01/ovning/1')).toEqual({ passId: 'egna/2026-12-01', exercise: 1, present: false })
  })

  it('listan numrerar övningarna från 1 efter översikten', () => {
    const deck = [{ id: 'oversikt', name: 'Översikt: alla stationer' }, { id: 'a', name: 'A' }, { id: 'b', name: 'B' }]
    expect(deckLabels(deck)).toEqual(['▦ Översikt', '1. A', '2. B'])
  })
})

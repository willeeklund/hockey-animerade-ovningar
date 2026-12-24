import { describe, expect, it } from 'vitest'
import { CLUBS, DEFAULT_MATCHUP, jerseys, validMatchup } from './teams'

describe('teams', () => {
  it('börjar med IK Göta som spelarens lag', () => {
    expect(DEFAULT_MATCHUP.home).toBe('gota')
  })

  it('låter en klubb möta sig själv i reservtröja', () => {
    expect(validMatchup({ home: 'gota', away: 'gota' })).toEqual({ home: 'gota', away: 'gota' })
    expect(jerseys({ home: 'gota', away: 'gota' })).toEqual({ home: 'red', away: 'white' })
  })

  it('ger lagen olika tröjor i alla möten', () => {
    for (const home of CLUBS) {
      for (const away of CLUBS) {
        const j = jerseys({ home: home.id, away: away.id })
        expect(j.home).not.toBe(j.away)
      }
    }
  })

  it('låter motståndaren byta till vitt i första hand', () => {
    expect(jerseys({ home: 'gota', away: 'brinken' })).toEqual({ home: 'red', away: 'white' })
    expect(jerseys({ home: 'brinken', away: 'jarfalla' })).toEqual({ home: 'red', away: 'white' })
    expect(jerseys({ home: 'brinken', away: 'gota' })).toEqual({ home: 'red', away: 'white' })
  })

  it('faller tillbaka på standardlagen när det sparade valet är trasigt', () => {
    for (const bad of [null, {}, 'x', { home: 'okänt', away: 'sde' }]) expect(validMatchup(bad)).toEqual(DEFAULT_MATCHUP)
  })
})

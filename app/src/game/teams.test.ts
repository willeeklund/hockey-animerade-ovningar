import { describe, expect, it } from 'vitest'
import { CLUBS, DEFAULT_MATCHUP, jerseys, pickClub, validMatchup } from './teams'

describe('teams', () => {
  it('börjar med IK Göta som spelarens lag', () => {
    expect(DEFAULT_MATCHUP.home).toBe('gota')
  })

  it('låter lagen byta plats i stället för att möta sig själva', () => {
    expect(pickClub({ home: 'gota', away: 'sde' }, 'home', 'sde')).toEqual({ home: 'sde', away: 'gota' })
    expect(pickClub({ home: 'gota', away: 'sde' }, 'away', 'brinken')).toEqual({ home: 'gota', away: 'brinken' })
  })

  it('ger lagen olika tröjor i alla möten', () => {
    for (const home of CLUBS) {
      for (const away of CLUBS) {
        if (home === away) continue
        const j = jerseys({ home: home.id, away: away.id })
        expect(j.home).not.toBe(j.away)
      }
    }
  })

  it('låter motståndaren byta till vitt i första hand', () => {
    expect(jerseys({ home: 'gota', away: 'brinken' })).toEqual({ home: 'red', away: 'white' })
    expect(jerseys({ home: 'brinken', away: 'jarfalla' })).toEqual({ home: 'red', away: 'white' })
    expect(jerseys({ home: 'brinken', away: 'gota' })).toEqual({ home: 'white', away: 'red' })
  })

  it('faller tillbaka på standardlagen när det sparade valet är trasigt', () => {
    for (const bad of [null, {}, 'x', { home: 'gota', away: 'gota' }, { home: 'okänt', away: 'sde' }]) expect(validMatchup(bad)).toEqual(DEFAULT_MATCHUP)
  })
})

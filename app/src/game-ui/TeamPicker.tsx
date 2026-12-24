import { CLUBS, jerseys, type Matchup } from '../game/teams'
import { TEAM_COLORS } from '../model/rink'
import type { Team } from '../model/types'
import { Crest } from './Crest'

const ROWS: { team: Team; label: string }[] = [
  { team: 'home', label: 'Ditt lag' },
  { team: 'away', label: 'Motståndare' },
]

export function TeamPicker({ matchup, onChange }: { matchup: Matchup; onChange: (m: Matchup) => void }) {
  return (
    <div className="picker">
      {ROWS.map(({ team, label }) => (
        <div key={team} role="group" aria-label={label}>
          <h2>{label}</h2>
          <div className="clubs">
            {CLUBS.map((c) => {
              const chosen = matchup[team] === c.id
              const color = TEAM_COLORS[jerseys(matchup)[team]]
              return (
                <button key={c.id} className="club" aria-pressed={chosen} style={chosen ? { background: color.fill, color: color.ink } : undefined} onClick={() => onChange({ ...matchup, [team]: c.id })}>
                  <Crest club={c.id} ink={chosen ? color.ink : '#fff'} />
                  {c.name}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

import { goalie, match, play, zone, type WorldDef } from './types'

export const goalkeeping: WorldDef = {
  id: 'v6',
  name: 'Målvakt',
  about: 'Peka på isen där målvakten ska stå.',
  levels: [
    zone(goalie('v6-1', 'Täck vinkeln', 'Kliv ut och följ pucken. Då blir målet mindre.', 'easy', [
        play('Skott från mitten', [[-16, 7]], [[-13, 0]]),
        play('Skott från sidan', [[-14, 0]], [[-17, -8]]),
        play('Nära och snett', [[-13, -3]], [[-19, 4]]),
      ])),
    goalie('v6-3', 'Friläge', 'Lagom långt ut. Annars åker de runt dig.', 'medium', [
        play('Rakt fram', [[2, 0]], [[-9, 1]]),
        play('Från kanten', [[0, 3]], [[-9, -7]]),
        play('Jagad av din back', [[-5, 6]], [[-10, 4]]),
      ]),
    goalie('v6-4', 'Två mot en', 'Tänk på passningen tvärs över.', 'medium', [
        play('Backen är med', [[-17, 1], [-13, -3]], [[-10, -5], [-11, 5]]),
        play('Nära målet', [[-19, -1]], [[-16, 6], [-18, -5]]),
        play('En rusar mot stolpen', [[-17, -2]], [[-12, -5], [-13, 5]], { moves: [{ who: 'a2', path: [[-19, 3.5]], speed: 'fast' }] }),
      ]),
    goalie('v6-5', 'Ur hörnet', 'Stå nära stolpen, men var redo.', 'medium', [
        play('En väntar framför', [[-20, 2], [-17, -5]], [[-23, -9], [-18, 4]]),
        play('Två väntar framför', [[-20, -1], [-18, 5]], [[-23.5, 8], [-19, -4], [-15, 1]]),
        play('Runt målet', [[-20, -3], [-21, 3]], [[-24.5, 5], [-18, -2]]),
      ]),
    goalie('v6-6', 'Snabba skott', 'Blandade lägen. Tre sekunder på dig!', 'hard', [
        play('Från mitten', [[-16, 7]], [[-13, 1]]),
        play('Från kanten', [[-14, 0]], [[-17, 8]]),
        play('Två mot en', [[-17, 0]], [[-10, 5], [-11, -5]]),
        play('Alldeles nära', [[-14, -4]], [[-20, -2]]),
        play('Ur hörnet', [[-20, -2]], [[-22.5, 7], [-17, -3]]),
      ], 3),
    match('match-i-mal', 'Match i målet', 'medium', 3, 90, { goal: 'Du är målvakt. Släpp in färre än de andra!', control: 'goalie' }),
  ],
}

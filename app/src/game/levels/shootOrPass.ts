import { attack, match, play, zone, type WorldDef } from './types'

const hole = play('Luckan är hos dig', [[18, 4]], [[9, 0]], { goalie: [24.7, -0.5] })
const backdoor = play('Fri vid stolpen', [[20, -6], [24.3, 1.5]], [[18, -1], [14, 3]])
const closed = play('Täckt vid stolpen', [[20.3, -3], [22.8, 3.8]], [[22.1, 2.3], [15, -5]], { goalie: [25.2, 0.45] })
const two = play('En på varje sida', [[16, -8], [22, 4], [14, 7]], [[19.5, -7.5], [15, 5]])

export const shootOrPass: WorldDef = {
  id: 'v1',
  name: 'Skjut eller passa',
  about: 'Se luckan i målet och kompisen som är fri.',
  levels: [
    zone(attack('v1-1', 'Öppet mål', 'Peka på målet och sikta i den tomma delen.', 'easy', [
        play('Målvakten är på fel sida', [[20, 3]], [], { goalie: [25.3, -0.5] }),
        play('Snett från kanten', [[21.5, -3]], [], { goalie: [25.3, 0.6] }),
        play('Rakt framifrån', [[20, 0]], [], { goalie: [25.3, 0.85] }),
      ])),
    zone(attack('v1-2', 'Hitta luckan', 'Var är den största luckan?', 'easy', [
        hole,
        play('Backen skymmer', [[17, -1]], [[20.5, -1.6]], { goalie: [25, -0.45] }),
        play('Från andra sidan', [[19.5, -5.5]], [[12, -2]], { goalie: [24.8, 0.35] }),
      ])),
    zone(attack('v1-3', 'Närmare är bättre', 'Skjuta härifrån eller åka närmare först?', 'easy', [
        play('Fri väg fram', [[11.5, 2]], [[2, 0]]),
        play('Från blå linjen', [[9, -6]], [[3, -3]]),
        play('Smit förbi backen', [[11, 5]], [[14.5, 1]]),
      ])),
    zone(attack('v1-4', 'Bortre stolpen', 'Målvakten täcker dig. Vem är fri?', 'easy', [
        backdoor,
        play('Kompisen smyger in', [[20.5, 5.5], [22.6, -2.8]], [[17.5, 2.5], [13, -1]], { moves: [{ who: 'h2', path: [[23.8, -1.6]], speed: 'normal' }] }),
        play('Från hörnet', [[23.5, 6.5], [23.6, -1.7]], [[20, 2.5], [14, 0]]),
      ])),
    zone(attack('v1-5', 'Passningen är stängd', 'Backen täcker kompisen. Vad gör du då?', 'medium', [
        closed,
        play('Back i passningsvägen', [[20, 3.2], [21.5, -4]], [[20.9, -0.6], [13, 6]], { goalie: [25.2, -0.45] }),
        play('Vakten släpper dig', [[19.5, -1.5], [23, 4]], [[22.4, 3], [12, 0]], { goalie: [25.1, 0.45] }),
      ])),
    zone(attack('v1-6', 'Två kompisar', 'Vem har bäst läge?', 'medium', [
        two,
        play('En nära och en långt bort', [[15, 6], [21, -4.5], [12, -2]], [[18.5, 4.5], [14, -4]]),
        play('Var sin sida om målet', [[13, 0], [20.5, 6], [20, -6]], [[17.5, -4.5], [16.5, 0.8]]),
      ])),
    zone(attack('v1-7', 'Returen', 'Skjut så att kompisen kan ta returen.', 'medium', [
        play('Kompis vid stolpen', [[20, -1], [23.6, 2.6]], [[13, 5], [22.4, 1.9]]),
        play('Kompis på andra sidan', [[19.5, 2.5], [24, -1.8]], [[13, -3], [22.8, -1.2]]),
        play('Trångt framför', [[20, 0.5], [23.8, -2.4]], [[13, -1], [22.6, -1.7], [14, 5]]),
      ])),
    zone(attack('v1-8', 'Snabbt val', 'Blandade lägen. Tre sekunder på dig!', 'medium', [hole, backdoor, closed, two], 3)),
    match('v1-m', 'Match 3 mot 3', 'easy', 3, 180),
  ],
}

import { attack, match, play, zone, type WorldDef } from './types'

export const space: WorldDef = {
  id: 'v2',
  name: 'Hitta ytan',
  about: 'Använd hela banan och åk dit det är tomt.',
  levels: [
    zone(attack('v2-1', 'Runt backen', 'Peka på isen där det är fritt.', 'easy', [
        play('Ensam back', [[9, 0]], [[14, 0.8]]),
        play('Längs kanten', [[8, 7]], [[13, 4.5]]),
        play('Två att ta sig förbi', [[7, -3]], [[12, -1.5], [18, 3]]),
      ])),
    attack('v2-2', 'Ta kanten', 'Mitten är full. Var finns det plats?', 'medium', [
        play('Fritt på din kant', [[8, 4]], [[13, 0], [16, -4]]),
        play('Mur på mitten', [[6, -3]], [[11, 1], [14, 4.5], [17, 1]]),
        play('Med fart hemifrån', [[-2, 5]], [[6, 1], [12, -3]]),
      ]),
    attack('v2-3', 'Byt sida', 'Alla är på din sida. Vem är fri på den andra?', 'medium', [
        play('Tvärs över', [[12, -8], [13, 8]], [[15, -9], [18, -5]]),
        play('Tre som jagar pucken', [[14, 9], [12, -7], [6, 2]], [[16, 7], [18, 3], [11, 5]]),
        play('Back till back', [[9, -9], [10, 6], [20, -3]], [[12, -8], [20, -1.5]]),
      ]),
    attack('v2-4', 'Passa på djupet', 'Hitta kompisen närmast mål.', 'medium', [
        play('Bakom backarna', [[8.5, -2], [20, 4.5], [6, -8]], [[11, -1.8], [15, -1.5]]),
        play('Kompisen sprintar', [[5, 3], [15, -5]], [[8, 2.6], [12, 1.5]], { moves: [{ who: 'h2', path: [[21, -3]], speed: 'fast' }] }),
        play('Mellan två backar', [[7, -7], [19, 2], [5, 4]], [[11, -6.5], [14, 5]]),
      ]),
    attack('v2-5', 'Ut ur hörnet', 'Du är trängd i hörnet. Vem kan skjuta?', 'medium', [
        play('Trängd mot sargen', [[24, -9], [19, 1], [11, -7]], [[23, -6], [22, 2.5]]),
        play('Kompisen kommer in', [[23.5, 9], [15, -1], [12, 7]], [[22, 6.5], [21.5, 1]], { moves: [{ who: 'h2', path: [[17, -1.5], [19.5, -2]], speed: 'normal' }] }),
        play('Bakom målet', [[28, -4], [21, -2.5], [19.5, 5]], [[26, -6], [22, 3.5]]),
      ]),
    attack('v2-6', 'Fullt framför mål', 'Fem mot fem i zonen. Leta efter ytan.', 'hard', [
        play('Pucken på kanten', [[14, -9], [22, 1], [16, 7], [9, -5], [9, 5]], [[16, -7], [22, 2.5], [18, 5], [13, -2], [21, -4]]),
        play('Pucken vid blå linjen', [[10, 0], [22, -1.5], [17, -8], [17, 8], [9, 8]], [[13, 1], [21.5, -2.5], [18, -5.5], [19, 4], [12, 7]]),
        play('Djupt i hörnet', [[22, 9], [23, -1.5], [15, 1], [10, -6], [17, -7]], [[20.5, 7], [22.5, 0], [18, 2.5], [13, -5], [20, -4]]),
      ]),
    match('v2-m', 'Match', 'easy', 5, 180),
  ],
}

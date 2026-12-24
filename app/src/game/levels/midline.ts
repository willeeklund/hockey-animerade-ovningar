import { attack, match, play, zone, type WorldDef } from './types'

export const midline: WorldDef = {
  id: 'mitten',
  name: 'Passa över mittlinjen',
  about: 'Tänk dig ett streck mellan målen. Går pucken över det måste målvakten byta sida.',
  levels: [
    zone(attack('mitten-tvars-over', 'Tvärs över', 'Målvakten står på din sida. Vem är fri på den andra?', 'medium', [
        play('Lika långt fram', [[20, -5.5], [21, 5]], [[13, 1]]),
        play('Kompisen är djupare', [[18.5, 6], [22.5, -3.5]], [[14, 0], [16.5, 3]]),
        play('Snett bakåt', [[22.5, -5.5], [19.5, 4]], [[17, -4]]),
      ])),
    zone(attack('mitten-ratt-kompis', 'Rätt kompis', 'En är nära dig, en är på andra sidan. Vem får bäst läge?', 'medium', [
        play('Bortre sidan', [[19, -6], [16, -2], [22, 4.5]], [[17, 3], [14, -5]]),
        play('Kompisen bredvid lockar', [[20.5, 6], [16, 3.5], [21.5, -4]], [[17.5, -1], [15, 6]]),
        play('Tre på rad', [[18, -7], [20.5, -3.8], [20, 5]], [[21.3, -3], [14, -4]]),
      ])),
    zone(attack('mitten-fran-hornet', 'Från hörnet', 'Passa ut framför mål till bortre sidan.', 'medium', [
        play('En väntar', [[24, -7], [21, 3.5]], [[19, -3]]),
        play('Kompisen kommer med fart', [[23.5, 7], [19.5, -3.8]], [[19.5, 4]], { moves: [{ who: 'h2', path: [[21.5, -3.5]], speed: 'normal' }] }),
        play('Två att välja på', [[24, -7], [21.5, 4], [17, -3]], [[20, -4.5], [17, 0]]),
      ])),
    zone(attack('mitten-kungens-kurva', 'Kungens kurva', 'Åk runt målet, så att målvakten byter sida. Passa sedan tillbaka till kompisen.', 'medium', [
        play('Backen stänger framåt', [[23.5, -4.5], [16.5, -6.5]], [[20, -3]], { moves: [{ who: 'h2', path: [[19.5, -5.5], [22, -4], [23.2, -2.8]], speed: 'slow' }] }),
        play('Med press', [[23.5, 4.5], [16.5, 6.5]], [[21, 4]], { moves: [{ who: 'h2', path: [[19.5, 5.5], [22, 4], [23.2, 2.8]], speed: 'slow' }] }),
        play('Kompisen kommer från mitten', [[23.5, -4.8], [14, -3]], [[20, -3]], { moves: [{ who: 'h2', path: [[18, -4.5], [21.5, -4], [23, -2.8]], speed: 'slow' }] }),
      ])),
    zone(attack('mitten-straff', 'Straff!', 'Bara du och målvakten. Åk över mittlinjen, så hinner målvakten inte med.', 'medium', [
        play('Rakt fram', [[8, 1]], []),
        play('Från vänster', [[8, -7]], []),
        play('Med en back i hälarna', [[9, 6]], [[3, 7]]),
      ])),
    attack('mitten-tre-mot-tva', 'Tre mot två över mitten', 'Dra backarna till din sida och byt sida på pucken.', 'hard', [
        play('Backarna är hos dig', [[18, -6], [20.5, 5.5], [11, 0]], [[20.5, -4], [16, -1]]),
        play('Från höger', [[17, 7], [21.5, -4], [10, -2]], [[19.5, 4.5], [15, 2]]),
        play('Kompisen rusar in', [[15, -8], [13, 6], [20, -3]], [[18, -5.5], [20.5, -0.5]], { moves: [{ who: 'h2', path: [[18, 6], [21.5, 4]], speed: 'fast' }] }),
      ]),
    match('mitten-match', 'Match 3 mot 3', 'hard', 3, 240),
  ],
}

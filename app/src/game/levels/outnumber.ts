import { attack, match, play, zone, type WorldDef } from './types'

export const outnumber: WorldDef = {
  id: 'v3',
  name: 'Överläge',
  about: 'Ni är fler. Lura backen och gör mål.',
  levels: [
    zone(attack('v3-1', 'Två mot en', 'Backen kan bara ta en av er.', 'easy', [
        play('Sida vid sida', [[10, -4], [11, 4]], [[17, 0]]),
        play('Kompisen ligger före', [[8, 3], [15, -4]], [[18, 0.5]]),
        play('Långt isär', [[9, -9], [10, 8]], [[16, -2]]),
      ])),
    attack('v3-2', 'Läs backen', 'Titta vart backen går innan du väljer.', 'medium', [
        play('Backen tar passningen', [[13, -5], [14, 4]], [[18, 2]]),
        play('Backen kommer mot dig', [[13, -5], [14, 4]], [[17, -4]]),
        play('Backen backar hem', [[12, 1], [14, -7]], [[20, -2]]),
      ]),
    attack('v3-4', 'Tre mot två', 'En av er är alltid fri.', 'medium', [
        play('På bred front', [[9, 0], [11, -8], [11, 8]], [[16, -2.5], [16, 2.5]]),
        play('Trean kommer bakifrån', [[12, -7], [13, 4], [5, -1]], [[17, -4.5], [18, 3]], { moves: [{ who: 'h3', path: [[10, -1], [15, -1]], speed: 'fast' }] }),
        play('Från kanten', [[10, 8], [13, -1], [12, -9]], [[15, 5], [17, -1.5]]),
      ]),
    attack('v3-5', 'Jagad bakifrån', 'De hinner ikapp. Bestäm dig snabbt!', 'hard', [
        play('En jagar', [[9, 0], [10, -7], [10, 7]], [[15, -2], [15, 3], [4, 1]]),
        play('Bara ni två', [[12, 4], [15, -5]], [[17, 1], [7, 5]]),
        play('Jagad längs kanten', [[8, -8], [11, 1], [8, 8]], [[14, -4], [15, 2], [3, -8]]),
      ]),
    attack('v3-6', 'Powerplay', 'Fem mot fyra. Flytta pucken tills någon är fri.', 'medium', [
        play('Från vänster kant', [[12, -8], [22, 1], [15, 8], [9, 0], [19, -9]], [[17, -4], [17, 4], [22, -2], [22, 3]]),
        play('Från höger kant', [[18, 9], [22.5, -1.5], [12, 0], [18, -7], [10, 8]], [[18.5, 5.5], [22, 1], [16, 1.5], [18, -3.5]]),
        play('Från blå linjen', [[9, 0], [18, 9], [18, -9], [22, 1], [14, 4]], [[13, 0], [18, 5], [18, -5], [22, -0.5]]),
      ]),
    match('sista-minuten', 'Sista minuten', 'medium', 3, 60, { goal: 'Ni ligger under med 1–2 och har en minut på er. Vänd matchen!', start: { home: 1, away: 2 } }),
    match('v3-m', 'Match', 'medium', 5, 240),
  ],
}

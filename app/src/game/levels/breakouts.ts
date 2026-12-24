import { breakout, match, play, type WorldDef } from './types'

export const breakouts: WorldDef = {
  id: 'v5',
  name: 'Vänd spelet',
  about: 'Ta er ut ur egen zon med snabba val.',
  levels: [
    breakout('v5-1', 'Första passningen', 'Få ut pucken över blå linjen.', 'easy', [
        play('Från hörnet', [[-22, -6], [-14, -9], [-14, 3]], [[-15, -4]]),
        play('Mitten är öppen', [[-23, 4], [-13, 2], [-16, 10]], [[-18, 8]]),
        play('Bakom eget mål', [[-28, 1], [-18, -9], [-17, 8]], [[-20, -3]]),
      ]),
    breakout('v5-2', 'Press!', 'En motståndare jagar dig. Passa i tid.', 'medium', [
        play('Jagad i hörnet', [[-23, 5], [-15, 10], [-21, -5]], [[-19, 4], [-12, 3]]),
        play('Kompis på mitten', [[-21, -8], [-12, -10], [-16, 2]], [[-17, -7], [-11, -7]]),
        play('Kompisen drar iväg', [[-22, -3], [-15, -8], [-20, 6]], [[-18, -2], [-9, 0]], { moves: [{ who: 'h2', path: [[-10, -9], [-5, -8]], speed: 'fast' }] }),
      ]),
    breakout('v5-3', 'Byt sida bakom målet', 'De stänger din kant. Vart är det öppet?', 'medium', [
        play('Kanten är stängd', [[-23, -7], [-22, 6], [-12, 9], [-13, -10]], [[-20, -7], [-14, -8], [-15, 0]]),
        play('Två som pressar', [[-22, 4], [-22, -5], [-14, 0], [-13, 10], [-13, -10]], [[-18, 4], [-17, -2], [-10, 0]]),
        play('Du är bakom målet', [[-28, 4], [-23, -6], [-13, -10], [-14, 3]], [[-24, 6], [-16, 4], [-14, 0]]),
      ]),
    breakout('v5-5', 'Bryt och kontra', 'Du har tagit pucken. Kör!', 'hard', [
        play('Tre som kontrar', [[-8, 2], [-7, -7], [-9, 9]], [[-10, 0], [1, 3], [2, -4]]),
        play('Kompisen rusar', [[-12, -6], [-9, 3], [-14, 8]], [[-14, -4], [0, -4]], { moves: [{ who: 'h2', path: [[-3, 4], [4, 5]], speed: 'fast' }] }),
        play('Bara ni två', [[-9, 8], [-10, -2]], [[-12, 5], [0, 3]]),
      ]),
    breakout('v5-6', 'Full press', 'Fem mot fem och ont om tid.', 'hard', [
        play('Press i hörnet', [[-23, -5], [-22, 5], [-14, 0], [-13, 10], [-13, -10]], [[-19, -4], [-18, 3], [-12, -9], [-10, 8], [-8, 0]]),
        play('De stänger mitten', [[-22, 6], [-23, -4], [-13, 11], [-15, 1], [-12, -9]], [[-18, 6], [-15, -1], [-13, 3], [-9, 8], [-7, -3]]),
        play('Bakom eget mål', [[-28, -2], [-21, 8], [-20, -9], [-13, 2], [-11, 11]], [[-24, -5], [-18, 0], [-17, -8], [-12, 5], [-8, -1]]),
      ]),
    match('hall-ledningen', 'Håll ledningen', 'medium', 3, 60, { goal: 'Ni leder med 2–1 och har en minut kvar. Släpp inte pucken!', start: { home: 2, away: 1 } }),
    match('v5-m', 'Match', 'hard', 5, 300),
  ],
}

import { defend, ice, match, play, zone, type WorldDef } from './types'

export const defending: WorldDef = {
  id: 'v4',
  name: 'Försvara',
  about: 'Peka var du ska stå, eller på den du vill täcka.',
  levels: [
    zone(defend('v4-1', 'En mot en', 'Håll dig mellan puckföraren och ditt mål.', 'easy', [
        play('Mitt på isen', [[-13, 1]], [[-4, 2]]),
        play('Längs kanten', [[-14, -4]], [[-6, -8]]),
        play('Han kommer in snett', [[-11, 5]], [[-5, -1]]),
      ])),
    zone(defend('v4-2', 'Ensam mot två', 'Ta bort passningen eller möt puckföraren?', 'easy', [
        play('Sida vid sida', [[-16, 0]], [[-8, -4], [-9, 4]]),
        play('Den andra ligger före', [[-18, 0]], [[-10, 6], [-13, -3]]),
        play('Från mitten', [[-16, -2]], [[-8, 0], [-11, -8]]),
      ])),
    defend('v4-3', 'Två mot två', 'Din kompis tar en. Vem tar du?', 'medium', [
        play('Var sin kant', [[-15, 3], [-15, -3]], [[-7, -4], [-8, 5]]),
        play('Kompisen ligger högt', [[-16.5, 1], [-14.5, 8]], [[-7.5, 5], [-11.5, -6.5]]),
        play('Djupt i zonen', [[-17, -0.5], [-14, -9]], [[-13.5, -6.5], [-17, 6]]),
      ]),
    defend('v4-4', 'Framför mål', 'Släpp inte någon fri vid stolpen.', 'medium', [
        play('Pucken på kanten', [[-20.5, 1.5], [-20, -5]], [[-12, -8], [-19, 5]]),
        play('Någon smyger in', [[-23, 1.5], [-15.5, 5.5]], [[-14.5, 10], [-15, -6]]),
        play('Pucken i hörnet', [[-21, 2.5], [-24.5, -4.5]], [[-25, -11], [-16.5, 6], [-12.5, -3]]),
      ]),
    defend('v4-5', 'Jaga hem', 'Du är bakom. Vem hinner du till?', 'medium', [
        play('Tre som kommer', [[-8, 4], [-14, -2]], [[-2, -5], [-4, 5], [-1, 10]]),
        play('Två mot din kompis', [[-8.5, -8.5], [-13.5, 1]], [[-6, 5], [-10.5, -3]]),
      ]),
    defend('v4-6', 'Boxplay', 'Fyra mot fem. Var är det farligast?', 'hard', [
        play('Pucken vid blå linjen', [[-16, 0], [-19, 5], [-19, -5], [-22, 0.5]], [[-8, 0], [-17, 9], [-17, -9], [-21.5, 2], [-13, 4]]),
        play('Pucken på kanten', [[-19, 3], [-18.5, -6], [-23.5, 1.5], [-23.5, -2.5]], [[-10.5, -9.5], [-21, 2.5], [-14.5, 10], [-7.5, 3], [-18, -9]]),
      ]),
    ice(zone(defend('forsvar-tack-passningen', 'Ensam back', 'Täck passningen och låt målvakten ta skytten. Peka vart du åker.', 'easy', [
        play('Från vänster', [[-19, 0]], [[-14, -5.5], [-15, 5]]),
        play('Den andra är nära målet', [[-20, 1]], [[-15, 6], [-18, -4.5]]),
        play('Från mitten', [[-18, 2]], [[-11, -1], [-14, 7]]),
      ]))),
    ice(zone(defend('forsvar-tvinga-ut', 'Tvinga ut på kanten', 'Åk så att vägen till målet är stängd. Då måste de ut på kanten.', 'medium', [
        play('Snett framifrån', [[-15, -2]], [[-9, 3]]),
        play('Rakt mot dig', [[-14, 1]], [[-6, 0]]),
        play('Redan på kanten', [[-17, -1]], [[-11, -7]]),
      ]))),
    match('v4-m', 'Match', 'medium', 5, 300),
  ],
}

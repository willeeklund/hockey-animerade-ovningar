type G = CanvasRenderingContext2D
type Point = [number, number]
type Draw = (g: G, onDark: boolean) => void

export const CREST_SIZE = 512
const FONT = '"Arial Black", "Helvetica Neue", system-ui, sans-serif'

function shape(g: G, d: string, fill: string | null, stroke?: string, width = 0) {
  const p = new Path2D(d)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.stroke(p)
  }
  if (!fill) return
  g.fillStyle = fill
  g.fill(p)
}

const poly = (points: Point[]) => `M${points.map((p) => p.join(' ')).join('L')}Z`

function word(g: G, text: string, x: number, y: number, size: number, fill: string, { stroke = '', width = 0, turn = 0, skew = 0, wide = 1, font = FONT } = {}) {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  g.transform(wide, 0, skew, 1, 0, 0)
  g.font = `900 ${size}px ${font}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  if (stroke) {
    g.strokeStyle = stroke
    g.lineWidth = width
    g.strokeText(text, 0, 0)
  }
  g.fillStyle = fill
  g.fillText(text, 0, 0)
  g.restore()
}

function within(g: G, d: string, draw: () => void) {
  g.save()
  g.clip(new Path2D(d))
  draw()
  g.restore()
}

const star = (x: number, y: number, r: number) =>
  poly(Array.from({ length: 10 }, (_, i): Point => [x + Math.sin((i * Math.PI) / 5) * r * (i % 2 ? 0.42 : 1), y - Math.cos((i * Math.PI) / 5) * r * (i % 2 ? 0.42 : 1)]))

const SHIELD = 'M76 60Q256 10 436 60V250Q436 420 256 500Q76 420 76 250Z'

const gota: Draw = (g) => {
  const gold = '#bd9d42'
  const dark = '#84703a'
  const line = '#d8c67a'
  g.translate(18, 14)
  g.scale(1.06, 1.03)
  shape(g, 'M192 232Q140 205 143 160Q152 118 208 80L206 100Q236 74 280 52L276 74Q312 52 342 24L340 50Q384 30 408 2Q402 44 372 66L212 210Z', dark, line, 5)
  shape(g, 'M192 232Q164 200 178 162Q188 122 222 97L216 132Q246 98 285 72L279 102Q312 82 345 55L340 84Q392 72 436 41Q418 76 400 88Q388 122 364 140Q350 168 322 180Q306 204 281 208L314 232Z', gold, line, 5)
  for (const d of ['M180 206Q196 160 216 132', 'M182 204Q222 140 279 102', 'M184 202Q250 120 340 84', 'M188 200Q280 122 400 88', 'M196 196Q290 160 364 140', 'M208 210Q216 190 228 188L322 180']) shape(g, d, null, line, 4)
  shape(g, 'M397 247V290H354Q342 268 322 268H138Q90 270 106 304L208 404Q232 426 254 404L300 376Q312 366 318 347H380L402 373L373 404Q350 386 332 398L250 450Q231 464 212 450L34 282Q16 252 52 247Z', '#0b1a72', gold, 32)
  shape(g, 'M397 247V290H354Q342 268 322 268H138Q90 270 106 304L208 404Q232 426 254 404L300 376Q312 366 318 347H380L402 373L373 404Q350 386 332 398L250 450Q231 464 212 450L34 282Q16 252 52 247Z', '#0b1a72')
  shape(g, 'M187 270H322V286Q312 308 276 318Q250 332 240 358Q222 392 190 404Q160 428 130 424Q104 418 110 398Q122 384 142 368Q168 340 178 306Z', gold)
}

const sde: Draw = (g) => {
  shape(g, 'M62 96Q256 40 450 96L436 180L300 452Q256 506 212 452L76 180Z', '#08080c', '#cfc294', 34)
  word(g, 'SDE', 256, 196, 178, '#ffffff', { stroke: '#cfc294', width: 62, turn: -0.09, wide: 1.06 })
  word(g, 'SDE', 256, 196, 178, '#ffffff', { stroke: '#08080c', width: 36, turn: -0.09, wide: 1.06 })
  word(g, 'HOCKEY', 256, 350, 42, '#cfc294')
}

function lion(g: G, fur: string, line: string) {
  const mane = 'M150 170Q90 170 84 240Q40 262 64 318Q52 372 104 396Q132 452 192 444L256 486L320 444Q380 452 408 396Q460 372 448 318Q472 262 428 240Q422 170 362 170Q256 120 150 170Z'
  shape(g, mane, fur, line, 26)
  for (const s of [-1, 1]) {
    const x = (v: number) => 256 + s * v
    for (const d of [`M${x(112)} 200Q${x(176)} 246 ${x(150)} 330`, `M${x(104)} 256Q${x(140)} 316 ${x(106)} 400`, `M${x(150)} 214Q${x(206)} 268 ${x(186)} 330`, `M${x(84)} 322Q${x(94)} 382 ${x(56)} 430`]) shape(g, d, null, line, 13)
    shape(g, `M${x(22)} 262L${x(86)} 232Q${x(80)} 274 ${x(38)} 276Z`, line)
    shape(g, `M${x(24)} 226L${x(92)} 204`, null, line, 15)
    shape(g, `M${x(28)} 276L${x(34)} 330`, null, line, 9)
  }
  shape(g, 'M222 326H290L256 362Z', line)
  shape(g, 'M196 384Q236 398 256 364Q276 398 316 384', null, line, 13)
}

const crown = (g: G, fill: string, line: string) => {
  shape(g, 'M150 166L132 52L192 92L216 24L256 76L296 24L320 92L380 52L362 166Q256 128 150 166Z', fill, line, 22)
  for (const x of [190, 256, 322]) shape(g, `M${x - 8} 122a8 11 0 1 0 16 0a8 11 0 1 0 -16 0Z`, line)
}

const brinken: Draw = (g) => {
  lion(g, '#ffffff', '#0a0a0a')
  crown(g, '#ffffff', '#0a0a0a')
  word(g, 'BRINKEN', 256, 430, 106, '#c4291d', { stroke: '#0a0a0a', width: 44, skew: -0.18, wide: 0.92 })
  word(g, 'BRINKEN', 256, 430, 106, '#c4291d', { stroke: '#ffffff', width: 18, skew: -0.18, wide: 0.92 })
}

const jarfalla: Draw = (g) => {
  const d = 'M256 22Q284 84 344 52Q374 116 446 118Q456 260 420 330L402 380L392 350Q352 440 256 492Q160 440 120 350L110 380L92 330Q56 260 66 118Q138 116 168 52Q228 84 256 22Z'
  shape(g, d, '#e2414b', '#1a3390', 40)
  shape(g, d, '#e2414b', '#ffffff', 20)
  shape(g, 'M200 134H330V300Q330 342 288 342H222Q176 342 176 300V262H236V290H270V178H200Z', '#1a3390', '#ffffff', 26)
  shape(g, 'M200 134H330V300Q330 342 288 342H222Q176 342 176 300V262H236V290H270V178H200Z', '#1a3390')
  for (const [x, t] of [[88, 'H'], [424, 'C']] as const) {
    shape(g, star(x, 246, 78), '#ffffff', '#1a3390', 24)
    word(g, t, x, 252, 50, '#e2414b')
  }
  word(g, 'JÄRFÄLLA', 256, 390, 34, '#ffffff')
}

const aik: Draw = (g) => {
  const d = 'M146 116Q206 156 256 158Q306 156 366 116L392 186L452 190Q418 250 432 300Q444 350 460 372Q408 432 340 416Q330 470 256 502Q182 470 172 416Q104 432 52 372Q68 350 80 300Q94 250 60 190L120 186Z'
  shape(g, 'M196 124L188 52H206V34H228V52H244V34H268V52H284V34H306V52H324L316 124Q256 142 196 124Z', '#132c4c', '#a6905f', 10)
  shape(g, d, '#132c4c', '#a6905f', 24)
  within(g, d, () => {
    shape(g, 'M20 400L380 80L470 160L110 480Z', '#f8dc3f', '#a6905f', 12)
    for (let a = 0; a < 12; a++) shape(g, `M${158 + Math.cos(a / 1.91) * 30} ${232 + Math.sin(a / 1.91) * 30}L${158 + Math.cos(a / 1.91) * 52} ${232 + Math.sin(a / 1.91) * 52}`, null, '#a6905f', 5)
    shape(g, 'M138 232a20 20 0 1 0 40 0a20 20 0 1 0 -40 0Z', '#a6905f')
  })
  word(g, 'AIK', 250, 276, 116, '#132c4c', { turn: -0.727, font: 'Georgia, serif' })
  word(g, '1891', 356, 356, 44, '#a6905f', { font: 'Georgia, serif' })
}

const djurgarden: Draw = (g) => {
  const d = 'M70 52Q180 84 256 20Q332 84 442 52Q470 330 256 494Q42 330 70 52Z'
  shape(g, d, '#fbdf3e', '#c9ab63', 32)
  within(g, d, () => {
    shape(g, 'M0 520L520 60V520Z', '#2f76bd')
    shape(g, 'M40 330L400 10L520 100L150 460Z', '#d93f3c', '#c9ab63', 14)
  })
  word(g, 'DIF', 262, 228, 124, '#ecd58f', { turn: -0.727, wide: 0.95 })
}

const hammarby: Draw = (g) => {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = 0.3 + i * 0.34
      const x = 256 + s * Math.sin(a) * 206
      const y = 262 + Math.cos(a) * 214
      for (const out of [-0.45, 0.45]) {
        g.save()
        g.translate(x, y)
        g.rotate(-s * a + out)
        shape(g, 'M-46 0Q0 -34 46 0Q0 34 -46 0Z', '#fbe148', '#14110a', 9)
        g.restore()
      }
    }
  }
  const flag = 'M160 140Q236 100 300 130Q372 150 438 120L402 322Q340 346 272 322Q204 306 120 344Z'
  shape(g, flag, '#ffffff', '#14110a', 16)
  within(g, flag, () => {
    for (const y of [152, 220, 288]) shape(g, `M90 ${y + 26}Q220 ${y - 22} 300 ${y + 4}Q380 ${y + 22} 460 ${y - 8}`, null, '#26683b', 34)
  })
  shape(g, 'M162 132L86 486', null, '#14110a', 26)
  shape(g, 'M162 132L86 486', null, '#fbe148', 14)
  for (const [t, x, y] of [['H', 200, 172], ['I', 272, 226], ['F', 346, 278]] as const) word(g, t, x, y, 76, '#fbe148', { stroke: '#14110a', width: 14 })
}

const huddinge: Draw = (g) => {
  shape(g, 'M6 206H506V306H6Z', '#152c80', '#ffffff', 8)
  for (const x of [44, 468]) shape(g, star(x, 254, 34), '#ffffff')
  const script = { turn: -0.1, skew: -0.16, wide: 0.92, font: '"Brush Script MT", "Snell Roundhand", Georgia, serif' }
  for (const [color, width] of [['#152c80', 52], ['#e2322b', 26]] as const) word(g, 'Huddinge', 256, 244, 128, '#ffffff', { stroke: color, width, ...script })
  shape(g, 'M140 352L440 296Q462 318 430 334L150 398Z', '#ffffff', '#152c80', 44)
  shape(g, 'M140 352L440 296Q462 318 430 334L150 398Z', '#ffffff', '#e2322b', 20)
  word(g, 'HOCKEY', 284, 350, 40, '#152c80', { turn: -0.19 })
}

function smallCrown(g: G, x: number, y: number, k: number, fill: string, line: string) {
  g.save()
  g.translate(x, y)
  g.scale(k, k)
  const d = 'M-78 52L-104 -34L-58 -4L-46 -58L-14 -16L0 -70L14 -16L46 -58L58 -4L104 -34L78 52Q0 32 -78 52Z'
  shape(g, d, fill, line, 14)
  shape(g, 'M-76 64Q0 44 76 64L72 86Q0 66 -72 86Z', fill, line, 12)
  for (const [cx, cy] of [[-104, -42], [-46, -68], [0, -82], [46, -68], [104, -42]]) shape(g, `M${cx - 11} ${cy}a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z`, fill, line, 8)
  shape(g, d, fill)
  g.restore()
}

const sverige: Draw = (g, onDark) => {
  const [fill, line] = onDark ? ['#fecb00', '#0b2f6b'] : ['#0b4ea2', '#f8fafc']
  for (const [x, y] of [[136, 158], [376, 158], [256, 366]]) smallCrown(g, x, y, 1.02, fill, line)
}

const LEAF: Point[] = [[0, -100], [18, -64], [39, -76], [30, -24], [56, -52], [62, -38], [90, -43], [80, -14], [94, -5], [46, 34], [52, 52], [5, 44], [7, 100]]

const kanada: Draw = (g, onDark) => {
  const d = poly([...LEAF, ...LEAF.slice(1).reverse().map(([x, y]): Point => [-x, y])].map(([x, y]): Point => [256 + x * 2.4, 256 + y * 2.35]))
  shape(g, d, onDark ? '#ffffff' : '#d5202a', onDark ? '#111827' : '#ffffff', 16)
}

const finland: Draw = (g) => {
  shape(g, SHIELD, '#0b3f8f', '#ffffff', 26)
  g.save()
  g.translate(77, 56)
  g.scale(0.7, 0.7)
  lion(g, '#f5c93b', '#0a2452')
  crown(g, '#f5c93b', '#0a2452')
  g.restore()
  word(g, 'SUOMI', 256, 430, 72, '#ffffff', { stroke: '#0a2452', width: 18 })
}

const usa: Draw = (g) => {
  shape(g, SHIELD, '#ffffff', '#ffffff', 30)
  within(g, SHIELD, () => {
    for (let x = 76; x < 436; x += 104) shape(g, `M${x} 190H${x + 52}V512H${x}Z`, '#c8202f')
    shape(g, 'M0 0H512V206H0Z', '#122a5c')
  })
  shape(g, SHIELD, null, '#122a5c', 14)
  word(g, 'USA', 256, 130, 122, '#ffffff', { wide: 1.05 })
}

const tjeckien: Draw = (g) => {
  shape(g, SHIELD, '#d0202e', '#ffffff', 26)
  shape(g, SHIELD, null, '#11457e', 10)
  g.save()
  g.translate(72, 72)
  g.scale(0.72, 0.72)
  lion(g, '#ffffff', '#7c1019')
  crown(g, '#f0c33c', '#7c1019')
  g.restore()
}

const slovakien: Draw = (g) => {
  shape(g, SHIELD, '#dd2430', '#ffffff', 28)
  within(g, SHIELD, () => {
    for (const [x, y, r] of [[136, 480, 104], [376, 480, 104], [256, 456, 118]]) shape(g, `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`, '#1c4f9c')
  })
  shape(g, 'M236 84H276V142H330V178H276V222H364V262H276V350H236V262H148V222H236V178H182V142H236Z', '#ffffff')
}

const schweiz: Draw = (g) => {
  shape(g, SHIELD, '#d8232a', '#ffffff', 28)
  shape(g, 'M212 112H300V208H396V296H300V392H212V296H116V208H212Z', '#ffffff')
}

const tyskland: Draw = (g) => {
  shape(g, SHIELD, '#f6c51b', '#111111', 24)
  const half: Point[] = [[0, -120], [26, -112], [30, -84], [18, -62], [60, -92], [118, -112], [146, -70], [138, -20], [122, 30], [104, 8], [96, 52], [76, 26], [62, 66], [40, 30], [34, 62], [64, 108], [34, 104], [22, 146], [0, 116]]
  shape(g, poly([...half, ...half.slice(1).reverse().map(([x, y]): Point => [-x, y])].map(([x, y]): Point => [256 + x, 244 + y * 1.1])), '#111111')
  shape(g, 'M226 128L188 142L226 154Z', '#d0202e')
}

const CRESTS: Record<string, Draw> = { gota, sde, brinken, jarfalla, aik, djurgarden, hammarby, huddinge, swe: sverige, can: kanada, fin: finland, usa, cze: tjeckien, svk: slovakien, sui: schweiz, ger: tyskland }

const drawn = new Map<string, HTMLCanvasElement>()

export function crestCanvas(id: string, onDark: boolean): HTMLCanvasElement | null {
  const draw = CRESTS[id]
  if (!draw) return null
  const key = `${id}|${onDark}`
  let c = drawn.get(key)
  if (!c) {
    c = document.createElement('canvas')
    c.width = c.height = CREST_SIZE
    draw(c.getContext('2d')!, onDark)
    drawn.set(key, c)
  }
  return c
}

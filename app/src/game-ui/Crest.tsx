import { crestCanvas } from '../view3d/crests'

const urls = new Map<string, string>()

function urlOf(club: string, onDark: boolean) {
  const key = `${club}|${onDark}`
  if (!urls.has(key)) urls.set(key, crestCanvas(club, onDark)?.toDataURL() ?? '')
  return urls.get(key)!
}

export function Crest({ club, ink }: { club: string; ink: string }) {
  const src = urlOf(club, ink === '#fff')
  return src ? <img className="crest" src={src} alt="" /> : null
}

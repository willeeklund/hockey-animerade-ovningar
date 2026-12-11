import { useState } from 'react'
import { deckLabels } from '../editor/overview'
import { presentCurrentPass } from '../editor/router'
import { useEditor } from '../editor/store'
import { ShareButton } from './ShareButton'
import { useView3d } from '../view3d/store'

function FullscreenIcon({ exit }: { exit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {exit ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" /> : <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />}
    </svg>
  )
}

const HINT_KEY = 'hockey-vision.hide-home-screen-hint'

function runsAsApp() {
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
}

function hintDismissed() {
  try {
    return localStorage.getItem(HINT_KEY) === '1'
  } catch {
    return false
  }
}

function HomeScreenHint() {
  const [hidden, setHidden] = useState(() => document.fullscreenEnabled || runsAsApp() || hintDismissed())
  if (hidden) return null
  const close = () => {
    setHidden(true)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      /* storage unavailable */
    }
  }
  return (
    <div className="home-screen-hint" role="note">
      <span>
        Den här webbläsaren kan inte visa helskärm. Lägg till sidan på hemskärmen (Dela → Lägg till på hemskärmen) och öppna den därifrån, så försvinner adressfältet.
      </span>
      <button onClick={close} aria-label="Stäng tipset">
        ✕
      </button>
    </div>
  )
}

function ViewToggle() {
  const on = useView3d((s) => s.on)
  const setOn = useView3d((s) => s.setOn)
  return (
    <button className={`corner-btn view-toggle ${on ? 'on' : ''}`} onClick={() => setOn(!on)} title={on ? 'Tillbaka till 2D' : 'Visa övningen i 3D'}>
      {on ? '2D' : '3D'}
    </button>
  )
}

function MirrorToggle() {
  const settings = useEditor((s) => s.scenario.settings)
  const on3d = useView3d((s) => s.on)
  const flip = useView3d((s) => s.mirror)
  const setMirror = useView3d((s) => s.setMirror)
  if (settings.layout !== 'corner' || on3d) return null
  const mirror = flip !== !!settings.mirror
  return (
    <button className={`corner-btn ${mirror ? 'on' : ''}`} onClick={() => setMirror(!flip)} title={mirror ? 'Visa hörnet utan spegelvändning' : 'Spegelvänd övningen, för hörnet på andra sidan'} aria-pressed={mirror}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v18" strokeDasharray="2 2.5" />
        <path d="M9 7 3 17h6z" fill="currentColor" />
        <path d="M15 7l6 10h-6z" />
      </svg>
    </button>
  )
}

export function StageCorner() {
  const { presenting, deck, scenario, exitPresentation, present } = useEditor()
  const [showNotes, setShowNotes] = useState(false)

  if (!presenting) {
    return (
      <div className="stage-corner">
        <MirrorToggle />
        <ViewToggle />
        <button className="corner-btn" onClick={presentCurrentPass} title="Helskärm: visa bara planen">
          <FullscreenIcon exit={false} />
        </button>
      </div>
    )
  }

  const index = deck.findIndex((s) => s.id === scenario.id)
  const labels = deckLabels(deck)
  return (
    <>
      <HomeScreenHint />
      {scenario.notes && (
        <div className={`stage-notes ${showNotes ? 'open' : ''}`}>
          <button className="notes-toggle" onClick={() => setShowNotes(!showNotes)} title="Visa eller dölj beskrivningen">
            <strong>{scenario.name}</strong> <span className="notes-chevron">{showNotes ? '▴' : 'ⓘ'}</span>
          </button>
          {showNotes && <p>{scenario.notes}</p>}
        </div>
      )}
      <div className="stage-corner presenting">
        {deck.length > 0 && (
          <div className="pl-picker">
            <button className="corner-btn small" disabled={index <= 0} onClick={() => present(deck[index - 1].id)} title="Föregående övning (←)">
              ‹
            </button>
            <select value={index >= 0 ? scenario.id : ''} onChange={(e) => e.target.value && present(e.target.value)} aria-label="Välj övning i passet">
              {index < 0 && <option value="">{scenario.name}</option>}
              {deck.map((s, i) => (
                <option key={`${s.id}-${i}`} value={s.id}>
                  {labels[i]}
                </option>
              ))}
            </select>
            <button className="corner-btn small" disabled={index < 0 || index >= deck.length - 1} onClick={() => present(deck[index + 1].id)} title="Nästa övning (→)">
              ›
            </button>
          </div>
        )}
        <MirrorToggle />
        <ViewToggle />
        <ShareButton corner />
        <button className="corner-btn" onClick={exitPresentation} title="Lämna helskärm (Esc)">
          <FullscreenIcon exit />
        </button>
      </div>
    </>
  )
}

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { CONFIG } from './config'
import { Board } from './components/Board'
import { Library } from './components/Library'
import { MobileBar } from './components/MobileBar'
import { Sidebar } from './components/Sidebar'
import { StageCorner } from './components/StageCorner'
import { Timeline } from './components/Timeline'
import { simulate } from './engine/simulate'
import { TEAM_COLORS, teamColorOf } from './model/rink'
import { placementAllowed, useEditor, type Tool } from './editor/store'
import { useView3d } from './view3d/store'
import { readSidebarCollapsed, writeSidebarCollapsed } from './editor/storage'

const Rink3D = lazy(() => import('./view3d/Rink3D'))

const IDLE_MS = 2500
const IDLE_AFTER_PLAY_SMALL_MS = 500
const isSmallScreen = () => window.matchMedia('(max-height: 500px)').matches

const TOOL_KEYS: Record<string, Tool> = { v: 'select', å: 'skate', p: 'pass', s: 'shoot', k: 'cone', m: 'mark' }
const TEXT_INPUTS = new Set(['text', 'number', 'search', 'email', 'url', 'tel', 'password'])
const typing = (el: HTMLElement) =>
  el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && TEXT_INPUTS.has((el as HTMLInputElement).type))

export default function App() {
  const scenario = useEditor((s) => s.scenario)
  const presenting = useEditor((s) => s.presenting)
  const playing = useEditor((s) => s.playing)
  const sim = useMemo(() => simulate(scenario), [scenario])
  const on3d = useView3d((s) => s.on)
  const [sideCollapsed, setSideCollapsed] = useState(readSidebarCollapsed)
  const toggleSide = (collapsed: boolean) => {
    setSideCollapsed(collapsed)
    writeSidebarCollapsed(collapsed)
  }
  const home = TEAM_COLORS[teamColorOf(scenario.settings, 'home')]
  const away = TEAM_COLORS[teamColorOf(scenario.settings, 'away')]
  const teamVars = { '--home': home.fill, '--home-ink': home.ink, '--away': away.fill, '--away-ink': away.ink } as CSSProperties
  const idle = useEditor((s) => s.idle)
  const idleTimer = useRef(0)

  useEffect(() => {
    if (!presenting) return
    const { setIdle } = useEditor.getState()
    const schedule = (ms: number) => {
      window.clearTimeout(idleTimer.current)
      idleTimer.current = window.setTimeout(() => setIdle(true), ms)
    }
    const wake = () => {
      setIdle(false)
      schedule(IDLE_MS)
    }
    schedule(IDLE_MS)
    const events = ['pointermove', 'pointerdown', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, wake))
    return () => {
      window.clearTimeout(idleTimer.current)
      events.forEach((e) => window.removeEventListener(e, wake))
      setIdle(false)
    }
  }, [presenting])

  useEffect(() => {
    if (!presenting || !playing) return
    window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => useEditor.getState().setIdle(true), isSmallScreen() ? IDLE_AFTER_PLAY_SMALL_MS : IDLE_MS)
  }, [presenting, playing])

  useEffect(() => {
    if (presenting && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {})
    if (!presenting && document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
  }, [presenting])

  useEffect(() => {
    if (!presenting) return
    const goFullscreen = () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {})
    }
    window.addEventListener('pointerdown', goFullscreen, { once: true })
    return () => window.removeEventListener('pointerdown', goFullscreen)
  }, [presenting])

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement && useEditor.getState().presenting) useEditor.getState().exitPresentation()
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target as HTMLElement)) return
      const st = useEditor.getState()
      if (st.presenting) {
        const ids = st.deck.map((s) => s.id)
        const i = ids.indexOf(st.scenario.id)
        if (e.key === ' ') {
          e.preventDefault()
          st.togglePlay(sim.duration)
        } else if (e.key.toLowerCase() === 'r') st.selectRound(0)
        else if (e.key === 'Escape') st.exitPresentation()
        else if ((e.key === 'ArrowRight' || e.key === 'PageDown') && i < ids.length - 1) st.present(ids[i + 1])
        else if ((e.key === 'ArrowLeft' || e.key === 'PageUp') && i > 0) st.present(ids[i - 1])
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) st.redo()
        else st.undo()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && st.selectedId && placementAllowed(st)) {
        st.removeObject(st.selectedId)
      } else if (e.key === ' ') {
        e.preventDefault()
        st.togglePlay(sim.duration)
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'r') {
        st.selectRound(0)
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && TOOL_KEYS[e.key.toLowerCase()]) {
        st.setTool(TOOL_KEYS[e.key.toLowerCase()])
      } else if (e.key === 'Escape') {
        st.setPending(null)
        st.setMessage(null)
        st.setTool('select')
      }
    }
    const onChange = (e: Event) => {
      const el = e.target as HTMLElement
      if (el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !typing(el))) el.blur()
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('change', onChange)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('change', onChange)
    }
  }, [sim.duration])

  if (presenting) {
    return (
      <div className={`app presenting ${idle && playing ? 'idle' : ''}`} style={teamVars}>
        <main className="stage">
          {on3d ? (
            <Suspense fallback={<div className="board-wrap r3d-loading">Laddar 3D…</div>}>
              <Rink3D sim={sim} corner={<StageCorner />} />
            </Suspense>
          ) : (
            <Board sim={sim} corner={<StageCorner />} />
          )}
          <Timeline sim={sim} compact />
        </main>
      </div>
    )
  }

  return (
    <div className={`app${sideCollapsed ? ' side-collapsed' : ''}`} style={teamVars}>
      <header className="top">
        <h1>
          <span className="logo">🏒</span> Animerade hockeyövningar
        </h1>
        <Library />
        <a className="source-link game-link" href={CONFIG.gameUrl}>
          Spela
        </a>
        <a className="source-link" href={CONFIG.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label="Källkod" title="Källkoden på GitHub">
          <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
            <path
              fill="currentColor"
              d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
            />
          </svg>
          <span className="source-text">Källkod</span>
        </a>
      </header>
      <MobileBar />
      {sideCollapsed ? (
        <aside className="sidebar collapsed">
          <button className="side-toggle" onClick={() => toggleSide(false)} title="Visa verktyg" aria-label="Visa verktyg">
            »
          </button>
        </aside>
      ) : (
        <Sidebar onCollapse={() => toggleSide(true)} />
      )}
      <main className="stage">
        {on3d ? (
          <Suspense fallback={<div className="board-wrap r3d-loading">Laddar 3D…</div>}>
            <Rink3D sim={sim} corner={<StageCorner />} />
          </Suspense>
        ) : (
          <Board sim={sim} corner={<StageCorner />} />
        )}
        <Timeline sim={sim} />
      </main>
    </div>
  )
}

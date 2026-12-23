import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './game.css'
import { MatchScreen } from './MatchScreen'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MatchScreen />
  </StrictMode>,
)

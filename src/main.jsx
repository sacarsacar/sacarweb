import { StrictMode, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

const root = document.getElementById('root')

/**
 * The built page already holds this content as HTML (scripts/build-pages.mjs) and its entrance
 * has begun. React replaces it with the same elements, so tell them how far the entrance is
 * (--since, index.css); otherwise it would play twice.
 */
// Read now: once React has removed the element, its animation has no start time any more.
const intro = root.querySelector('.hero-in')?.getAnimations()[0]
const began = intro && (intro.startTime ?? document.timeline.currentTime)
function Entrance({ children }) {
  useLayoutEffect(() => {
    if (intro) document.documentElement.style.setProperty('--since', `${document.timeline.currentTime - began}ms`)
  }, [])
  return children
}

createRoot(root).render(
  <StrictMode><Entrance><App /></Entrance></StrictMode>
)

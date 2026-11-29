import { useEffect, useRef, type ComponentType } from 'react'
import { ToastProvider } from './components/Toast/Toast'
import { TornSilhouette } from './components/Ornaments/TornSilhouette'
import { GalleryPage } from './gallery/GalleryPage'
import { JournalPage } from './journal/JournalPage'
import { usePath } from './lib/router'
import { SettingsPage } from './settings/SettingsPage'
import { ThemeProvider } from './theme/ThemeProvider'
import { UpdaterProvider } from './updater/UpdaterProvider'

type Screen = 'journal' | 'gallery' | 'settings'

const TITLES: Record<Screen, string> = {
  journal: 'LifeRPG — The journal',
  gallery: 'LifeRPG — UI Codex',
  settings: 'LifeRPG — Settings',
}

/** Unknown paths fall back to the journal, as the `app://` shell does. */
const SCREENS: Record<Screen, ComponentType> = {
  journal: JournalPage,
  gallery: GalleryPage,
  settings: SettingsPage,
}

function readScreen(path: string): Screen {
  if (path === '/gallery') return 'gallery'
  if (path === '/settings') return 'settings'
  return 'journal'
}

export function App() {
  const path = usePath()
  const screen = readScreen(path)
  const Screen = SCREENS[screen]
  const lastPath = useRef(path)

  useEffect(() => {
    document.title = TITLES[screen]
  }, [screen])

  /*
    Moving between screens is a navigation, so it keeps the manners of one:
    the new screen starts focused at its content, the way a loaded document
    does, and the scroll is the router's business. Skipped on the first
    render, where the reader is already where they asked to be.
  */
  useEffect(() => {
    if (lastPath.current === path) return
    lastPath.current = path
    document.getElementById('content')?.focus({ preventScroll: true })
  }, [path])

  return (
    <ThemeProvider>
      <ToastProvider>
        {/* Last, so the update note can use the toasts and the theme. */}
        <UpdaterProvider>
          <TornSilhouette />
          <Screen />
        </UpdaterProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

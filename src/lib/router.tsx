import {
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from 'react'

/*
  Three screens, one document.

  The journal, the codex and the settings are routes of the same app, so a
  click between them must not throw the document away: a real navigation
  blanks the window for a frame, re-downloads every module and loses the
  scroll — the white flash. `navigate` writes the URL with the History API and
  the app renders the screen the URL names, in the same document.

  Links stay real `<a href>` (middle click, "open in new tab", the Electron
  menu and the `app://` fallback keep working); only a plain left click is
  taken over. Hash links are left alone: those are the codex's table of
  contents and the skip links.
*/

/** Dispatched after a client-side navigation; `popstate` covers back/forward. */
const NAVIGATE_EVENT = 'liferpg:navigate'

/** `/gallery/` and `/gallery` are the same screen. */
export function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

function currentPath(): string {
  return normalizePath(window.location.pathname)
}

/*
  Scroll is part of the history entry, as it is for a document navigation:
  the entry being left remembers where it was, and back/forward returns to it
  instead of dropping the reader at the top of a long journal.
*/
function rememberScroll(scrollY: number): void {
  const state = window.history.state
  const base = state && typeof state === 'object' ? state : {}
  window.history.replaceState({ ...base, scrollY }, '')
}

let scrollFrame = 0
/* Raised while an entry is being restored, so the jump is not recorded. */
let restoring = false

function trackScroll(): void {
  if (scrollFrame || restoring) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    rememberScroll(window.scrollY)
  })
}

function restoreScroll(): void {
  /* A fragment scrolls natively; overriding it would fight the codex index. */
  if (window.location.hash) return

  const saved = window.history.state?.scrollY
  const top = typeof saved === 'number' && Number.isFinite(saved) ? saved : 0

  restoring = true
  requestAnimationFrame(() => {
    window.scrollTo({ top, behavior: 'instant' })
    requestAnimationFrame(() => {
      restoring = false
    })
  })
}

function notify(): void {
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
}

function subscribe(onChange: () => void): () => void {
  const onPopState = () => {
    restoreScroll()
    onChange()
  }

  window.addEventListener('popstate', onPopState)
  window.addEventListener(NAVIGATE_EVENT, onChange)
  window.addEventListener('scroll', trackScroll, { passive: true })

  return () => {
    window.removeEventListener('popstate', onPopState)
    window.removeEventListener(NAVIGATE_EVENT, onChange)
    window.removeEventListener('scroll', trackScroll)
    if (scrollFrame) {
      cancelAnimationFrame(scrollFrame)
      scrollFrame = 0
    }
  }
}

/** The pathname the app is showing, re-read whenever the history moves. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, currentPath, () => '/')
}

export interface NavigateOptions {
  /** Replace the entry instead of adding one (a redirect, not a visit). */
  replace?: boolean
}

/**
 * Navigates in place. A path without a fragment scrolls to the top like a
 * freshly loaded document; the same path twice is a no-op that only raises
 * the reader, so the brand link does not stack history entries.
 */
export function navigate(to: string, options: NavigateOptions = {}): void {
  const url = new URL(to, window.location.origin)
  const path = normalizePath(url.pathname)
  const target = `${path}${url.hash}`

  rememberScroll(window.scrollY)

  if (target === `${currentPath()}${window.location.hash}`) {
    if (!url.hash) window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }

  if (options.replace) window.history.replaceState({ scrollY: 0 }, '', target)
  else window.history.pushState({ scrollY: 0 }, '', target)

  notify()

  if (url.hash) {
    requestAnimationFrame(() => {
      document.getElementById(url.hash.slice(1))?.scrollIntoView()
    })
  } else {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
}

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: string
}

/** A plain left click is a route change; every other click stays native. */
function isPlainClick(
  event: MouseEvent<HTMLAnchorElement>,
  target: string | undefined,
): boolean {
  if (event.button !== 0) return false
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  if (target && target !== '_self') return false
  return true
}

export function Link({ to, onClick, children, ...rest }: LinkProps) {
  return (
    <a
      {...rest}
      href={to}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (!isPlainClick(event, rest.target)) return
        event.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}

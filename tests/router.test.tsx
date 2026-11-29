import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Link, navigate, usePath } from '../src/lib/router'

/*
  The three screens share one document: the router is what keeps a click from
  reloading it (the white flash) while the link stays a real `<a href>` for
  middle click, "open in new tab" and the Electron menu.
*/
function Screen() {
  const path = usePath()
  return (
    <main id="content" tabIndex={-1}>
      <p>{path}</p>
      <Link to="/gallery">Codex</Link>
    </main>
  )
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('router', () => {
  it('renders the path the URL names', () => {
    render(<Screen />)
    expect(screen.getByText('/')).toBeInTheDocument()
  })

  it('renders the new screen without reloading the document', async () => {
    const user = userEvent.setup()
    render(<Screen />)

    await user.click(screen.getByRole('link', { name: 'Codex' }))

    expect(screen.getByText('/gallery')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/gallery')
  })

  it('keeps the href on the anchor, so the link is real', () => {
    render(<Screen />)
    expect(screen.getByRole('link', { name: 'Codex' })).toHaveAttribute(
      'href',
      '/gallery',
    )
  })

  it('leaves a modified click to the browser', () => {
    render(<Screen />)

    /* A ctrl-click opens a tab: swallowing it would break the tab. */
    const event = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      ctrlKey: true,
      button: 0,
    })
    act(() => {
      screen.getByRole('link', { name: 'Codex' }).dispatchEvent(event)
    })

    expect(event.defaultPrevented).toBe(false)
    expect(window.location.pathname).toBe('/')
  })

  it('treats a fragment as state, not as a screen', () => {
    render(<Screen />)
    act(() => {
      navigate('/gallery#actions')
    })

    expect(screen.getByText('/gallery')).toBeInTheDocument()
    expect(window.location.hash).toBe('#actions')
  })

  it('does not stack a history entry for the screen already shown', () => {
    render(<Screen />)
    navigate('/gallery')

    const push = vi.spyOn(window.history, 'pushState')
    navigate('/gallery')

    expect(push).not.toHaveBeenCalled()
    push.mockRestore()
  })

  it('follows the history when the browser moves it', () => {
    render(<Screen />)

    /* jsdom does not fire `popstate` on its own: the browser does. */
    act(() => {
      window.history.replaceState(null, '', '/settings')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })

    expect(screen.getByText('/settings')).toBeInTheDocument()
  })

  it('normalises a trailing slash', () => {
    navigate('/gallery/')
    expect(window.location.pathname).toBe('/gallery')
  })
})

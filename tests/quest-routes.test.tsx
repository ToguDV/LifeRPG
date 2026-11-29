import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuestRoutes } from '../src/components/Questline/QuestRoutes'
import type { QuestRoute } from '../src/components/Questline/QuestRoutes'

const ROUTES: QuestRoute[] = [
  {
    id: 'winter',
    title: 'The winter route',
    nodes: [
      {
        id: 'supplies',
        title: 'Supplies',
        tasks: [{ id: 'skin', title: 'Fill the waterskin', done: false }],
      },
      {
        id: 'well',
        title: 'The well',
        tasks: [{ id: 'lantern', title: 'Lower the lantern', done: false }],
      },
    ],
  },
  {
    id: 'south',
    title: 'The southern road',
    nodes: [
      {
        id: 'ford',
        title: 'The ford',
        tasks: [{ id: 'rope', title: 'Fix the rope', done: false }],
      },
    ],
  },
]

describe('QuestRoutes', () => {
  it('stacks the routes and keeps their chains independent', async () => {
    const user = userEvent.setup()
    render(<QuestRoutes defaultRoutes={ROUTES} />)

    expect(
      screen.getByRole('list', { name: 'The winter route' }),
    ).toBeVisible()
    expect(
      screen.getByRole('list', { name: 'The southern road' }),
    ).toBeVisible()

    /* The winter route's second milestone is still behind its first one. */
    await user.click(screen.getByRole('button', { name: /The well/ }))
    expect(
      screen.getByRole('checkbox', { name: 'Lower the lantern' }),
    ).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Close panel' }))

    /* The southern route's first milestone is not gated by the winter one. */
    await user.click(screen.getByRole('button', { name: /The ford/ }))
    expect(screen.getByRole('checkbox', { name: 'Fix the rope' })).toBeEnabled()
  })

  it('creates a route in the centred editor and focuses its next action', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<QuestRoutes onChange={onChange} />)

    expect(screen.getByText('No routes yet')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Add route' }))
    const dialog = screen.getByRole('dialog', { name: 'New route' })
    const input = within(dialog).getByRole('textbox', { name: 'Route name' })
    expect(input).toHaveFocus()

    await user.type(input, 'The high pass')
    await user.click(
      within(dialog).getByRole('button', { name: 'Create route' }),
    )

    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({ title: 'The high pass', nodes: [] }),
    ])
    expect(screen.getByText('The high pass')).toBeVisible()
    expect(screen.getByText('Route “The high pass” added.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add milestone' })).toHaveFocus()
  })

  it('renames a route and returns the focus to its edit button', async () => {
    const user = userEvent.setup()
    render(<QuestRoutes defaultRoutes={ROUTES} />)

    await user.click(
      screen.getByRole('button', { name: 'Edit route “The southern road”' }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Edit route' })
    const input = within(dialog).getByRole('textbox', { name: 'Route name' })
    expect(input).toHaveValue('The southern road')

    await user.clear(input)
    await user.type(input, 'The long road')
    await user.click(within(dialog).getByRole('button', { name: 'Save route' }))

    expect(
      screen.getByRole('list', { name: 'The long road' }),
    ).toBeVisible()
    expect(screen.getByText('Route “The long road” renamed.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Edit route “The long road”' }),
    ).toHaveFocus()
  })

  it('refuses an empty route name and keeps the dialog open', async () => {
    const user = userEvent.setup()
    render(<QuestRoutes />)

    await user.click(screen.getByRole('button', { name: 'Add route' }))
    await user.click(screen.getByRole('button', { name: 'Create route' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'The route needs a name.',
    )
    expect(screen.getByRole('dialog', { name: 'New route' })).toBeVisible()
  })

  it('deletes a route after a confirmation and focuses its neighbour', async () => {
    const user = userEvent.setup()
    render(<QuestRoutes defaultRoutes={ROUTES} />)

    await user.click(
      screen.getByRole('button', { name: 'Delete route “The winter route”' }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Delete route' })
    expect(
      within(dialog).getByText(/and its 2 milestones/i),
    ).toBeVisible()
    /* The irreversible button never takes the initial focus. */
    expect(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    ).toHaveFocus()

    await user.click(
      within(dialog).getByRole('button', { name: 'Yes, delete the route' }),
    )

    expect(
      screen.queryByRole('button', { name: 'Edit route “The winter route”' }),
    ).toBeNull()
    expect(screen.getByText('Route “The winter route” removed.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Edit route “The southern road”' }),
    ).toHaveFocus()
  })

  it('cancels a deletion and returns the focus to the trash button', async () => {
    const user = userEvent.setup()
    render(<QuestRoutes defaultRoutes={ROUTES} />)

    const trigger = screen.getByRole('button', {
      name: 'Delete route “The southern road”',
    })
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(
      screen.queryByRole('dialog', { name: 'Delete route' }),
    ).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})

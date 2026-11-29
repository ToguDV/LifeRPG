import { expect, test, type Locator, type Page } from '@playwright/test'
import { TASKS_KEY } from '../src/journal/journal-data'
import { THEMES } from '../src/theme/themes'
import {
  auditPage,
  expectNoViolations,
  reportIncomplete,
  setTheme,
} from './support/gallery'

async function gotoJournal(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.locator('main#content')).toBeVisible()
  await page.evaluate(() => document.fonts.ready.then(() => true))
}

/** The row order, read from the accessible name of each grip. */
function taskOrder(page: Page): Promise<(string | null)[]> {
  return page
    .getByRole('list', { name: 'Tasks' })
    .getByRole('button', { name: /^Reorder / })
    .evaluateAll((buttons) =>
      buttons.map((button) => button.getAttribute('aria-label')),
    )
}

const SEED_ORDER = [
  'Reorder “Fill the waterskin at the stream”',
  'Reorder “Deliver three planks to Alderic”',
  'Reorder “Return the brass lantern”',
  'Reorder “Mend the torn cloak”',
  'Reorder “Copy the route into the journal”',
]

/** Drags from the middle of `source`, dropping above or below `target`. */
async function dragTask(
  page: Page,
  source: Locator,
  target: Locator,
  side: 'before' | 'after',
  beforeDrop?: () => Promise<void>,
): Promise<void> {
  const from = await source.boundingBox()
  const to = await target.boundingBox()
  expect(from).not.toBeNull()
  expect(to).not.toBeNull()
  if (!from || !to) return

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  /*
    The slip has to cover part of the row before it takes its slot, and it is
    the slip's centre that decides (a few pixels in the way it travels). These
    two points sit well clear of that boundary: just above the target's top
    edge, and its middle.
  */
  await page.mouse.move(
    to.x + to.width / 2,
    side === 'before' ? to.y + 2 : to.y + to.height / 2,
    { steps: 12 },
  )
  await beforeDrop?.()
  await page.mouse.up()
}

test.describe('journal · 8 themes', () => {
  for (const theme of THEMES) {
    test(theme.key, async ({ page }, testInfo) => {
      await gotoJournal(page)
      await setTheme(page, theme)

      const results = await auditPage(page)
      await reportIncomplete(results, testInfo, `journal · ${theme.label}`)
      expectNoViolations(results.violations, `journal · ${theme.label}`)
    })
  }
})

test.describe('journal · layout and state', () => {
  test('no horizontal scroll from 320 to 1440', async ({ page }) => {
    for (const width of [320, 375, 480, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await gotoJournal(page)

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0)

      /* The centred editor has to fit the same narrow viewport. */
      if (width === 320) {
        await page
          .getByRole('button', { name: 'Edit “Fill the waterskin at the stream”' })
          .click()
        const editor = page.getByRole('dialog', { name: 'Edit task' })
        await expect(editor).toBeVisible()
        const box = await editor.boundingBox()
        expect(box?.x ?? -1).toBeGreaterThanOrEqual(0)
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width)
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          ),
        ).toBeLessThanOrEqual(0)
        await page.keyboard.press('Escape')
      }
    }
  })

  test('routes stack, survive a reload and can be renamed and deleted', async ({
    page,
  }) => {
    await gotoJournal(page)

    /* The seed ships two routes, each with its own rail. */
    await expect(
      page.getByRole('list', { name: 'The winter route' }),
    ).toBeVisible()
    await expect(
      page.getByRole('list', { name: 'The southern road' }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Add route' }).click()
    const create = page.getByRole('dialog', { name: 'New route' })
    await expect(create).toBeVisible()
    await create.getByRole('textbox', { name: 'Route name' }).fill('The high pass')
    await create.getByRole('button', { name: 'Create route' }).click()
    await expect(page.getByText('The high pass', { exact: true })).toBeVisible()

    await page
      .getByRole('button', { name: 'Edit route “The high pass”' })
      .click()
    const rename = page.getByRole('dialog', { name: 'Edit route' })
    await rename.getByRole('textbox', { name: 'Route name' }).fill('The high road')
    await rename.getByRole('button', { name: 'Save route' }).click()
    await expect(page.getByText('The high road', { exact: true })).toBeVisible()

    await page.reload()
    await expect(page.locator('main#content')).toBeVisible()
    await expect(page.getByText('The high road', { exact: true })).toBeVisible()

    await page
      .getByRole('button', { name: 'Delete route “The high road”' })
      .click()
    const confirm = page.getByRole('dialog', { name: 'Delete route' })
    await expect(confirm).toContainText('Delete “The high road”')
    await confirm.getByRole('button', { name: 'Yes, delete the route' }).click()
    await expect(page.getByText('The high road', { exact: true })).toHaveCount(0)
    await expect(
      page.getByRole('list', { name: 'The winter route' }),
    ).toBeVisible()
  })

  test('a task survives a reload and keeps its checked state', async ({ page }) => {
    await gotoJournal(page)

    const input = page.getByRole('textbox', { name: 'New task' })
    await input.fill('Sharpen the axe')
    await input.press('Enter')

    const checkbox = page.getByRole('checkbox', { name: /Sharpen the axe/ })
    await expect(checkbox).toBeVisible()

    await page.reload()
    await expect(page.locator('main#content')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /Sharpen the axe/ })).toBeVisible()

    await page.getByText('Sharpen the axe', { exact: true }).click()
    await expect(page.getByRole('checkbox', { name: /Sharpen the axe/ })).toBeChecked()

    await page.reload()
    await expect(page.locator('main#content')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: /Sharpen the axe/ })).toBeChecked()
  })

  test('a task can be dragged by its row and the order is remembered', async ({
    page,
  }) => {
    await gotoJournal(page)
    expect(await taskOrder(page)).toEqual(SEED_ORDER)

    const list = page.getByRole('list', { name: 'Tasks' })
    /* The drag starts on the title, not on the grip: the whole row carries it. */
    const title = page.getByText('Fill the waterskin at the stream', {
      exact: true,
    })
    await dragTask(
      page,
      title,
      list.getByRole('listitem').nth(2),
      'after',
      async () => {
        /* A lifted slip follows the pointer; the row itself is the empty slot. */
        const slip = page.locator('[data-drag-preview]')
        await expect(slip).toBeVisible()
        await expect(slip).toHaveAttribute('aria-hidden', 'true')
        await expect(slip).toContainText('Fill the waterskin at the stream')
        await expect(
          page.locator('[data-task-id="seed-waterskin"]'),
        ).toHaveAttribute('data-dragging', 'true')
      },
    )
    await expect(page.locator('[data-drag-preview]')).toHaveCount(0)

    await expect(
      page
        .getByRole('status')
        .filter({
          hasText:
            'Moved “Fill the waterskin at the stream” to position 3 of 5.',
        }),
    ).toHaveCount(1)
    expect(await taskOrder(page)).toEqual([
      SEED_ORDER[1],
      SEED_ORDER[2],
      SEED_ORDER[0],
      SEED_ORDER[3],
      SEED_ORDER[4],
    ])

    /* Dragging the row must not also toggle the checkbox it was pressed on. */
    await expect(
      page.getByRole('checkbox', {
        name: 'Check “Fill the waterskin at the stream”',
      }),
    ).not.toBeChecked()

    await page.reload()
    await expect(page.locator('main#content')).toBeVisible()
    expect(await taskOrder(page)).toEqual([
      SEED_ORDER[1],
      SEED_ORDER[2],
      SEED_ORDER[0],
      SEED_ORDER[3],
      SEED_ORDER[4],
    ])
    await expect(
      page.getByRole('checkbox', {
        name: 'Check “Fill the waterskin at the stream”',
      }),
    ).not.toBeChecked()

    /* The click suppression belongs to the drag, not to the next real click. */
    await page.getByText('Fill the waterskin at the stream', { exact: true }).click()
    await expect(
      page.getByRole('checkbox', {
        name: 'Uncheck “Fill the waterskin at the stream”',
      }),
    ).toBeChecked()
  })

  test('the grip still carries the row on its own', async ({ page }) => {
    await gotoJournal(page)

    const list = page.getByRole('list', { name: 'Tasks' })
    const grip = page.getByRole('button', {
      name: 'Reorder “Return the brass lantern”',
    })
    await dragTask(page, grip, list.getByRole('listitem').nth(0), 'before')

    expect(await taskOrder(page)).toEqual([
      SEED_ORDER[2],
      SEED_ORDER[0],
      SEED_ORDER[1],
      SEED_ORDER[3],
      SEED_ORDER[4],
    ])
    await expect(
      page.getByRole('checkbox', { name: 'Check “Return the brass lantern”' }),
    ).not.toBeChecked()
  })

  test('a short carry swaps rows both ways, wherever the row is grabbed', async ({
    page,
  }) => {
    await gotoJournal(page)

    const rows = page.getByRole('list', { name: 'Tasks' }).getByRole('listitem')
    const box = async (index: number) => {
      const rect = await rows.nth(index).boundingBox()
      expect(rect).not.toBeNull()
      return rect ?? { x: 0, y: 0, width: 0, height: 0 }
    }

    /* Drags from `grab` px below the row's top to `y`, then releases. */
    const carry = async (index: number, grab: number, y: number) => {
      const from = await box(index)
      const x = from.x + from.width / 2
      await page.mouse.move(x, from.y + grab)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 12 })
      await page.mouse.up()
    }

    /*
      The drop zone is measured on the floating slip and not on the pointer,
      so the same short carry works from the middle of the row, from its very
      top, and upwards — the three gestures that used to need most of a row.
    */
    const first = await box(0)
    const second = await box(1)

    /* Down, grabbed at the top: a third of the way into the next row. */
    await carry(0, 6, second.y + second.height / 3)
    expect(await taskOrder(page)).toEqual([
      SEED_ORDER[1],
      SEED_ORDER[0],
      SEED_ORDER[2],
      SEED_ORDER[3],
      SEED_ORDER[4],
    ])

    /* Back up, grabbed at the bottom: a third up from the row above's foot. */
    await carry(1, second.height - 6, first.y + first.height * 0.66)
    expect(await taskOrder(page)).toEqual(SEED_ORDER)
  })

  test('a task can be reordered with the arrow keys alone', async ({ page }) => {
    await gotoJournal(page)

    const grip = page.getByRole('button', {
      name: 'Reorder “Fill the waterskin at the stream”',
    })
    await grip.focus()
    await page.keyboard.press('ArrowDown')

    /* The grip travels with its row, so the focus is not lost. */
    await expect(grip).toBeFocused()
    await expect(
      page
        .getByRole('status')
        .filter({
          hasText:
            'Moved “Fill the waterskin at the stream” to position 2 of 5.',
        }),
    ).toHaveCount(1)
    expect(await taskOrder(page)).toEqual([
      SEED_ORDER[1],
      SEED_ORDER[0],
      SEED_ORDER[2],
      SEED_ORDER[3],
      SEED_ORDER[4],
    ])

    await page.keyboard.press('ArrowUp')
    expect(await taskOrder(page)).toEqual(SEED_ORDER)
  })

  test('a task can be edited, survives a reload and is announced', async ({ page }) => {
    await gotoJournal(page)

    const row = page.getByRole('list', { name: 'Tasks' }).getByRole('listitem').first()
    const before = await row.boundingBox()

    await page
      .getByRole('button', { name: 'Edit “Fill the waterskin at the stream”' })
      .click()

    const dialog = page.getByRole('dialog', { name: 'Edit task' })
    await expect(dialog).toBeVisible()
    /* A centred editor must not move the list it belongs to. */
    expect(await row.boundingBox()).toEqual(before)

    const title = page.getByRole('textbox', { name: 'Title' })
    await expect(title).toBeFocused()
    await title.fill('Fill the waterskin at the ford')

    /* The box is clipped, so the visible label is the click target. */
    const tagList = dialog.getByRole('group', { name: 'Tags' })
    await tagList.getByText('Water', { exact: true }).click()
    await tagList.getByText('Kit', { exact: true }).click()
    await dialog.getByRole('textbox', { name: 'New tag' }).fill('Ford')
    await page.keyboard.press('Enter')
    await expect(
      tagList.getByRole('checkbox', { name: 'Ford', exact: true }),
    ).toBeChecked()

    await page
      .getByRole('textbox', { name: /description/i })
      .fill('The ice is thinner here.')

    /* The editor is a real form on the page: axe can audit the open state. */
    const results = await auditPage(page)
    expectNoViolations(results.violations, 'journal · edit form')

    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(
      page.getByRole('checkbox', { name: 'Check “Fill the waterskin at the ford”' }),
    ).toBeVisible()
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Task updated: Fill the waterskin at the ford' }),
    ).toHaveCount(1)

    await page.reload()
    await expect(page.locator('main#content')).toBeVisible()
    await expect(
      page.getByRole('checkbox', { name: 'Check “Fill the waterskin at the ford”' }),
    ).toBeVisible()
    await expect(page.getByText('Ford', { exact: true })).toBeVisible()
    await expect(page.getByText('The ice is thinner here.')).toBeVisible()

    /* Escape closes the editor and gives the focus back to the pencil. */
    const edit = page.getByRole('button', {
      name: 'Edit “Fill the waterskin at the ford”',
    })
    await edit.click()
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(edit).toBeFocused()
  })

  test('a task can be added with the keyboard alone', async ({ page }) => {
    await gotoJournal(page)

    /*
      Tab from the top of the document until the composer has the focus; the
      count depends on the chrome (skip link, brand, nav, theme picker), so
      the loop stops on the element instead of on a fixed number of presses.
    */
    const composer = page.getByRole('textbox', { name: 'New task' })
    for (let stop = 0; stop < 12; stop += 1) {
      if (await composer.evaluate((element) => element === document.activeElement)) break
      await page.keyboard.press('Tab')
    }
    await expect(composer).toBeFocused()

    await page.keyboard.type('Sharpen the axe')
    await page.keyboard.press('Enter')

    await expect(
      page.getByRole('checkbox', { name: 'Check “Sharpen the axe”' }),
    ).toBeVisible()
    /* The composer takes the focus back, so the next task needs no tabbing. */
    await expect(composer).toBeFocused()
    await expect(
      page.getByRole('status').filter({ hasText: 'Task added: Sharpen the axe' }),
    ).toHaveCount(1)
  })

  test('deleting a task removes the row and is announced', async ({ page }) => {
    await gotoJournal(page)

    const row = page.getByRole('checkbox', {
      name: 'Check “Fill the waterskin at the stream”',
    })
    await expect(row).toBeVisible()

    await page
      .getByRole('button', { name: 'Delete “Fill the waterskin at the stream”' })
      .click()

    await expect(row).toHaveCount(0)
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Task deleted: Fill the waterskin at the stream' }),
    ).toHaveCount(1)
  })

  test('the empty state returns when the last task is deleted', async ({ page }) => {
    await gotoJournal(page)

    /* An empty array is a valid journal: the initialiser adopts it instead of seeding. */
    await page.evaluate((key) => window.localStorage.setItem(key, '[]'), TASKS_KEY)
    await page.reload()
    await expect(page.locator('main#content')).toBeVisible()
    await expect(page.getByText('No tasks yet', { exact: true })).toBeVisible()
    await expect(page.getByRole('progressbar', { name: 'Done' })).toHaveCount(0)

    const composer = page.getByRole('textbox', { name: 'New task' })
    await composer.fill('Sharpen the axe')
    await composer.press('Enter')
    await page.getByRole('button', { name: 'Delete “Sharpen the axe”' }).click()

    await expect(page.getByText('No tasks yet', { exact: true })).toBeVisible()
    await expect(page.getByRole('checkbox')).toHaveCount(0)
  })

  test('an empty title is refused with a message and keeps the focus', async ({ page }) => {
    await gotoJournal(page)

    await page.getByRole('button', { name: 'Add', exact: true }).click()

    await expect(page.getByRole('alert')).toHaveText('Write a task first.')
    await expect(page.getByRole('textbox', { name: 'New task' })).toBeFocused()
    /* The five seeded tasks are untouched. */
    await expect(page.getByRole('checkbox')).toHaveCount(5)
  })

  test('completing a milestone is announced in the status region', async ({ page }) => {
    await gotoJournal(page)

    await page.getByRole('button', { name: /The blind well/ }).click()
    const panel = page.getByRole('region', { name: 'The blind well' })
    await expect(panel).toBeVisible()

    /* Two of its three tasks are still open; the second one completes it.
       The checkbox itself is clipped, so the row text is the click target. */
    await panel.getByText('Lower the brass lantern', { exact: true }).click()
    await panel.getByText('Raise the bucket', { exact: true }).click()

    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'Milestone “The blind well” completed.' }),
    ).toHaveCount(1)
  })
})

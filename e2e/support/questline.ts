import { expect, type Locator, type Page } from '@playwright/test'

/*
  Stable hooks into the Questline demo. The selectors use the gallery's
  section id, the rail's structure and ARIA state, not the visible copy that
  the component refactor may retouch.
*/

export function questlineSection(page: Page): Locator {
  return page.locator('#questline')
}

export function questlineTriggers(page: Page): Locator {
  return questlineSection(page).locator('ol > li > button')
}

/** One block per route; a route with no milestones renders no rail. */
export function questlineRoutes(page: Page): Locator {
  return questlineSection(page).locator('[data-quest-route]')
}

export function questlinePanel(page: Page): Locator {
  /*
    The panel is now the sheet inside a centred dialog, portaled to the
    body: it is no longer under `#questline`. The section is still the
    only `section[tabindex="-1"]` on the page and carries the id that the
    trigger's `aria-controls` points at.
  */
  return page.locator('section[tabindex="-1"]')
}

/** Two frames: floating geometry and the trail's ResizeObserver settle. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      }),
  )
}

export interface OpenMilestone {
  section: Locator
  trigger: Locator
  panel: Locator
}

export async function openMilestone(
  page: Page,
  index = 0,
): Promise<OpenMilestone> {
  const section = questlineSection(page)
  const trigger = questlineTriggers(page).nth(index)
  await trigger.scrollIntoViewIfNeeded()
  await trigger.click()

  const panel = questlinePanel(page)
  await expect(panel).toBeVisible()
  await settle(page)
  return { section, trigger, panel }
}

/** The milestone editor is now a floating dialog anchored to the pencil. */
export function panelEditor(panel: Locator): Locator {
  return panel.page().getByRole('dialog', { name: /^Edit milestone/ })
}

/** The pencil/close button in the panel header is the only `aria-expanded` one. */
export function panelEditorToggle(panel: Locator): Locator {
  return panel.locator('button[aria-expanded]').first()
}

export function panelHeading(panel: Locator): Locator {
  return panel.getByRole('heading').first()
}

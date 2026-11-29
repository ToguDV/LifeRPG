# LifeRPG

**An RPG-style to-do list.** Real-life tasks are written as quests, grouped into milestones and completed along a route the journal remembers.

> **Status: first screen.** `/` is the journal: a local task list plus the questline, saved in `localStorage`. `/gallery` remains the **Component Codex** used to review the interface. There is no backend, accounts or sync yet. The product direction, the intended loop and the open decisions live in [`PRODUCT.md`](PRODUCT.md).

The visual starting point is the static mockup **The Long Winter — Journal of the Hollow Mark** (`design/mockup.html`): worn parchment, stone panels, ink, wax and eight colour palettes. The work so far turns that mockup into a system of reusable components, with **design tokens** for colour, typography, spacing, control geometry, shadows and motion — the foundation the app's screens will be built from.

## What the app will be

LifeRPG is a journal, not a backlog. The player writes real tasks, gives them a place on a route, completes them and watches the journal record the progress: the route inks in, milestones unlock and experience accumulates. The game is a reading layer over real work — the task stays the unit of work, and the journal has to be a good task journal before it is a good game.

The UI already contains the pieces this loop needs: `Questline` for milestones and their tasks, `QuestRoutes` for stacking named chains, `TaskList` for the daily list, `ProgressBar` for meters, `Card` and `Surface` for the materials, and `Toast` for notices. The journal at `/` composes `TaskList` and `QuestRoutes`; the XP economy and the application layer (backend, accounts, sync) are still to be designed. [`PRODUCT.md`](PRODUCT.md) explains the pillars, the loop and what is still open.

## Getting started

```bash
pnpm install
pnpm dev
```

Open the URL Vite prints (by default `http://localhost:5174`).

E2E verification needs Chromium. The pinned Playwright version uses revision `chromium-1248`; if it is not in `~/.cache/ms-playwright`, install it once with `pnpm exec playwright install chromium`.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server with hot reload. |
| `pnpm build` | Type-checks and produces `dist/` for production. |
| `pnpm preview` | Serves the production build. |
| `pnpm typecheck` | TypeScript only (includes `tests/` and `e2e/`). |
| `pnpm lint` | ESLint: correctness and accessibility (`jsx-a11y`), no style rules. |
| `pnpm test` | Vitest in watch mode. |
| `pnpm test:run` | Vitest once, for verification. |
| `pnpm test:e2e` | Audit in real Chromium: axe on the 8 themes × 2 surfaces, open states, the journal (add, edit, delete, empty state, announcements, keyboard-only), overflow from 320 to 1440 px, keyboard/focus and trail. |
| `pnpm test:e2e:report` | Opens the HTML report of the last E2E run. |
| `pnpm dev:desktop` | Opens the journal in Electron with Vite hot reload. |
| `pnpm build:desktop` | Packages this OS into `release/` (NSIS on Windows; AppImage and `.deb` on Linux). |
| `pnpm build:icon` | Re-renders `build/icon.png` from `build/icon.svg`. |

## Desktop (Electron)

The desktop app is the same renderer, packaged with Electron. `electron/main.cjs` serves `dist/` over the custom `app://liferpg` scheme — not `file://`, which Chromium refuses for ES modules — and the journal stays in the renderer's `localStorage` under the app's `userData` directory.

- `pnpm dev:desktop` starts Vite on 5174 and opens it in Electron.
- `pnpm build:desktop` packages for the current OS: an NSIS installer on Windows; AppImage and `.deb` on Linux.
- Releases are tag-driven: pushing a `v*` tag (the first release is `v0.1.0`) runs `.github/workflows/desktop.yml`, takes the packaged version from the tag and attaches the installers, the update metadata (`latest*.yml` and the block maps) and `SHA256SUMS.txt` to a GitHub Release. A manual run only leaves workflow artifacts.
- **Updates.** 0.2.0 is the first build that can update itself: installs of 0.1.0 predate the updater and need one manual download. The packaged app asks GitHub Releases for a new version four seconds after opening and then every four hours. When one exists, a note in the topbar offers the download and, once it is on disk, the restart; nothing is downloaded or installed unasked, and a release without the `latest*.yml` assets cannot update anybody. The AppImage replaces itself; a `.deb` install updates from the app too, with the system password prompt: `electron-updater` runs `dpkg` as root and the main process waits for it. The switches that steer this — automatic checks and the note opening by itself — live in **Settings** (`/settings`, or File > Settings… in the desktop menu). The renderer only talks to the shell through `electron/preload.cjs`; the main process owns `electron/updater.cjs`.
- Builds are unsigned, so Windows shows the SmartScreen warning. The uninstaller keeps the journal: on Linux it lives in `~/.config/LifeRPG`; on Windows, `%APPDATA%\LifeRPG`.
- **AppImage on Ubuntu 24.04 and later.** That release restricts unprivileged user namespaces through AppArmor, and the window runs with `sandbox: true`, so the AppImage refuses to start. Allow it with `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`, or drop the same setting in `/etc/sysctl.d/` to keep it. `--no-sandbox` is not the fix.

## Stack

- **Vite + React 19 + TypeScript**.
- **CSS Modules** per component. No UI framework and no styling library.
- **CSS custom properties** as the single source of truth for the design.
- **ESLint** (flat config: `@eslint/js` + `typescript-eslint` + `jsx-a11y` + hooks rules) with no style rules: it does not reformat the code.
- **Vitest + Testing Library** on jsdom, for the interactions that originated the review bugs.
- **Playwright + axe-core** on real Chromium for accessibility, overflow and keyboard verification (`pnpm test:e2e`).
- **Electron + electron-builder**, with **electron-updater** for the desktop build (see [Desktop](#desktop-electron)).
- **Local fonts** in `public/fonts` (latin subset of Alegreya and Cinzel; the reference mockup keeps its own families in `design/fonts`).
- Popovers, calendars, wheels and menus of our own; no date or component dependencies.

## The Component Codex

The gallery is the review surface of the UI planning phase: a single page with every piece, section navigation, a theme picker and a **Paper / Panel** switch that changes the sample surface of every card. It is not the app — it is where the app's interface is being decided and demonstrated. Open it at `/gallery`.

- **8 themes**: Parchment (default), Chalk, Catppuccin, Dracula, Nord, Gruvbox, Rosé Pine and Tokyo Night.
- **13 controls**: the 12 requested ones (Button, Checkbox, Radio, Switch, TextInput, Textarea, Select, Combobox, Slider, Stepper, Date/Time Picker and FileUploader) plus `RangeSlider`.
- **Support primitives**: Surface, Card, WaxSeal, Icon, Badge, ProgressBar, Tooltip, Divider and Toast.
- **Containers**: `Card` with three heights (card, folio, page), paper ornaments (stacked, aged sheets, a ruled frame inside the edge and wax seal) and, on paper, the title on a wax ribbon that crosses the top edge.
- **Task composites**: TaskRow, TaskList, EmptyState and a closing demo “The journal at work” that uses everything together. A row opens a centred editor over a blurred page — title, labels from the shared catalogue and description — without pushing the list; the questline tasks reuse the same form. Rows can be dragged from anywhere, by pointer, with a floating slip and an animated gap; the arrow keys on the grip do the same from the keyboard, and the journal stores the order in `localStorage`.
- **The tag field**: `TagField` lists every label in use across the daily list and the route; a new tag joins the catalogue when the task is saved.
- **The journey**: `QuestRoutes` stacks named routes, each a `Questline` of milestones with tasks and a deadline; the trail inks in when a milestone is completed and the line stays connected when the rail wraps. Routes are created, renamed and deleted from the stack, and each keeps its own chain. Milestones and tasks are created, edited and deleted in place.

Everything is interactive: type, filter, open calendars and wheels, drop files, check tasks, reorder them, edit and delete, switch themes and toggle paper/panel.

## Design system

### Tokens

```
src/styles/
  fonts.css              @font-face for the local families
  tokens/
    primitives.css       typography, scale, spacing, controls, motion, layers, textures
    themes.css           palettes, semantic tokens and surfaces
  base.css               reset, canvas, accessibility and global utilities
```

- `primitives.css` defines the invariant scale: `--space-*`, `--text-*`, `--font-*`, `--control-*`, `--radius-*`, `--shadow-*`, `--duration-*`, `--z-*`, etc.
- `themes.css` holds the eight palettes. Each theme only changes the ink: colours, paper texture and semantic accents.
- Components **never read palette colours directly**. They read semantic `--ui-*` tokens (`--ui-text`, `--ui-accent`, `--ui-field-bg`, `--ui-danger`…).
- Layout values that cannot be CSS variables —breakpoints and the geometry of the decorative SVGs— live in their modules; every other colour, spacing and typography value comes from tokens.

### Surfaces

There are two materials, and the same control adapts to both:

- **Paper** (`data-surface="paper"`): dark ink on parchment in Parchment; light ink on dark card stock in the other themes.
- **Panel** (`data-surface="panel"`): dark stone with metallic accents.

The `Surface` component propagates the context through React and sets `data-surface` in the DOM. Portalled popovers recover that context with `useSurface`, so a calendar opened inside a sheet is still paper, and one opened on a panel is still panel.

The active theme is stored in `localStorage` (`liferpg-ui-theme`) and applied before the first paint to avoid flicker. `data-theme` and `data-paper` are written on `<html>`. `src/theme/themes.ts` is the only list of themes: a plugin in `vite.config.ts` injects that list into the `index.html` boot script.

### Adding a theme

1. Add an entry in `src/theme/themes.ts` (key, label, meta, paper type and swatches).
2. Add its palette block in `src/styles/tokens/themes.css` with the `--stone-*`, `--bone-*`, `--panel-*`, `--parch`, `--ink-*`, `--ribbon-*`, etc. tokens.

No component and no `index.html` needs touching: the boot script is generated from `THEMES`.

## Accessibility

- Associated labels, ARIA roles and states (`aria-expanded`, `aria-checked`, `aria-activedescendant`, `aria-selected`, `aria-valuenow`, `aria-live`).
- Full keyboard navigation in Select, Combobox, the calendar, the time wheel, the theme menu and native controls.
- “Skip to content” is the first focusable element and moves focus to `main#content`.
- The tooltip is hoverable and is dismissed with `Escape` (WCAG 1.4.13); toasts pause on hover and on keyboard focus (WCAG 2.2.1).
- `TaskRow` priority and overdue status do not rely on colour; `ProgressBar` requires `label` or `aria-label`; `RangeSlider` is announced as a group.
- `TaskList` reordering does not depend on dragging: the grip takes focus and `ArrowUp`/`ArrowDown` move the row, with the new position announced in a `status` region.
- Focus is visible and returned to the trigger on closing with `Escape`; the task editor dialog returns it to the pencil on save or cancel.
- Closing on click outside and on loss of focus.
- `Questline` derives locking and overdue from the state of the tasks; locked milestones open so the list can be prepared, but their checkboxes are disabled. Completing a milestone is announced in a `status` region. Routes are independent: a route's chain never gates another route's first milestone.
- The journal stores the route stack under `liferpg-journal-quests-v2`. A v1 journal (`liferpg-journal-quests-v1`, one flat milestone list) is migrated on the first read into a single route titled “The winter route”; the old key is left untouched.
- `prefers-reduced-motion` disables animations and transitions.
- `pnpm test:e2e` audits the whole gallery with axe-core (WCAG 2.0/2.1 A and AA + best practices) across the **8 themes × 2 surfaces**, plus the `Questline` panel, editor and delete confirmation and the Select, Combobox and DatePicker popovers. Open states are compared against the previous state so that an inherited finding does not hide the one the overlay introduces.
- **Findings from the first hands-on run** (all fixed; the log with selectors and ratios is in [`e2e/FINDINGS.md`](e2e/FINDINGS.md)): `label-content-name-mismatch` in the three areas of `FileUploader` (the accessible name was the field label and did not contain the visible text of the area); contrast of the `Questline` overdue marker on panel in Parchment, Nord and Gruvbox; contrast of the active index number in Nord (4.42:1); `Questline` panel text on paper in Parchment (4.18–4.2:1); delete button on panel (4.02:1). The `DatePicker` kept the known finding from `REVISION.md` §3 in the day cells until the day name dropped the zero padding.
- axe leaves hundreds of `color-contrast` nodes in `incomplete` over the paper and panel textures. The project owner reviewed them by hand in the 8 themes and accepted them as valid (2026-11-18); the harness prints them and attaches them as diagnostics, not as a pending finding.

Main shortcuts:

| Control | Keys |
| --- | --- |
| Select / Combobox | `↑` `↓` `Home` `End` `Enter` `Esc`; typing filters in Combobox. |
| DatePicker | Arrows for the day, `Home`/`End` for the week, `PageUp`/`PageDown` for the month, `Shift` + `PageUp`/`PageDown` for the year, `Enter`, `Esc`. |
| TimePicker | `↑` `↓` move the focused wheel, `PageUp`/`PageDown` skip five, `Home`/`End`, `Enter`. |
| Theme menu | Arrows, `Home`/`End`, `Enter`, `Esc`. |

## Structure

```
LifeRPG/
  index.html                 Vite entry (theme before first paint)
  design/mockup.html         original static mockup, kept
  public/fonts/              local .woff2 fonts
  eslint.config.js           flat config: correctness and accessibility, no style
  vitest.config.ts           Vitest + jsdom + Testing Library setup
  playwright.config.ts       E2E: Vite on 4317, Chromium, traces on failure
  electron/main.cjs          main process: app:// protocol, window and menu
  electron/updater.cjs       electron-updater state machine and IPC handlers
  electron/preload.cjs       the only bridge the renderer sees: `window.liferpg`
  electron-builder.yml       packaging: NSIS, AppImage and .deb
  build/                     icon source; build/icon.png is generated
  .github/workflows/         CI and tag-driven desktop releases
  tests/                     one file per subject, written against roles and names
  e2e/                       axe (8 themes × 2 surfaces), overflow and keyboard
  e2e/FINDINGS.md            open findings from the first pass
  src/
    App.tsx                  pathname switch: journal `/`, codex `/gallery`, settings `/settings`
    lib/router.tsx           client-side routing (`usePath`, `navigate`, `Link`): no document reloads
    journal/                 first screen: tasks + questline, localStorage
    settings/                Settings screen: update switches and status
    updater/                 update state/provider, topbar note and the preload types
    main.tsx
    components/
      Button/ Checkbox/ Radio/ Switch/ TextInput/ Textarea/
      Select/ Combobox/ Slider/ Stepper/ DatePicker/ TimePicker/
      FileUploader/ Surface/ Card/ Icon/ Badge/ ProgressBar/ Tooltip/
      Divider/ Toast/ EmptyState/ TaskList/ Questline/ Field/ Popover/ Dialog/
      Ornaments/
    gallery/
      GalleryPage.tsx        single page with index, themes and surfaces
      sections/              one section per component family
      Demo.tsx               grids, groups, rows and notes for the demos
    lib/                     cx, controlled state, floating, dismiss, routing, dates and formatting
    styles/                  fonts, tokens, themes and base
    theme/                   metadata, provider and theme picker
```

## Notes

- **DatePicker / TimePicker** are our own implementations: there is no `input type="date"` and no calendar dependency. The calendar starts on Monday and honours `min`, `max` and disabled dates. The time wheel works in configurable steps.
- **FileUploader** validates type and size, supports drag and drop, shows image thumbnails and a file list. It uploads nothing to a server: the demo is 100% local.
- **Toast** is an in-memory demo; notices stack, pause on hover and while keyboard focus is inside, and close by themselves.
- **Questline** stores no locked state: it is derived from the tasks, and each route derives its own. The deadline lives on the milestone (`deadline` as `YYYY-MM-DD`), not on the task. The trail is a decorative SVG measured in the browser; jsdom does not paint it, so its continuity is checked by hand.
- The original mockup is still in `design/mockup.html`, with `design/fonts/local.css` pointing at the families the mockup keeps for itself, all of them under `design/fonts/` except `cinzel-400-700.woff2`.

## Design documentation

- `PRODUCT.md` — what LifeRPG is, the intended loop, the current UI planning phase and the open product decisions.
- `DESIGN.md` — design decisions, token model, themes, surfaces, typography, accessibility and limits.
- `AGENTS.md` — operating guide for agents: commands, non-obvious rules and traps. It has a closed budget (`pnpm check:docs`).
- `design/mockup.html` — original static reference.

## Credits

Original design of the journal, the palette and the themes: the `The Long Winter — Journal of the Hollow Mark` mockup. This repository builds LifeRPG's UI layer on top of it: tokens, interactive components and the codex gallery. The journal at `/` and its `localStorage` data layer ship with this first screen; the XP economy and the application layer (accounts, sync) are still to be designed. Typography: Google Fonts, distributed under the SIL Open Font License.

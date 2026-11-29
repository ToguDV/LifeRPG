import type { QuestNode, QuestRoute, QuestTask } from '../components/Questline/Questline'
import type { Task, TaskPriority } from '../components/TaskList/TaskRow'
import { addDays, dateKey } from '../lib/date'
import { mergeTagOptions, readTags } from '../lib/tags'

export const TASKS_KEY = 'liferpg-journal-tasks-v1'
/** v2 stores named routes; v1 stored one flat list of milestones. */
export const ROUTES_KEY = 'liferpg-journal-quests-v2'
export const QUESTS_KEY = 'liferpg-journal-quests-v1'
export const MIGRATED_ROUTE_ID = 'route-winter'
export const MIGRATED_ROUTE_TITLE = 'The winter route'

const PRIORITIES: readonly string[] = ['low', 'normal', 'high']
const DEADLINE = /^\d{4}-\d{2}-\d{2}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}

/**
 * Keeps only the fields the UI reads; anything unexpected is dropped.
 *
 * Only a payload that is not an array is rejected. A record that does not fit
 * is skipped so one hand-edited row cannot take the rest of the journal with
 * it — the fallback is the seed, and adopting it would erase real tasks.
 */
export function parseTasks(value: unknown): Task[] | null {
  if (!Array.isArray(value)) return null

  const tasks: Task[] = []
  const seen = new Set<string>()
  for (const item of value) {
    if (!isRecord(item)) continue
    const id = text(item.id)
    const title = text(item.title)
    if (!id || !title || typeof item.done !== 'boolean') continue
    /* Duplicate ids would make one edit rewrite several rows: first wins. */
    if (seen.has(id)) continue
    seen.add(id)

    const task: Task = { id, title, done: item.done }
    const note = text(item.note)
    const due = text(item.due)
    /* v1 stored one tag per task: the old key becomes a list of one. */
    const tags =
      readTags(item.tags) ??
      readTags(typeof item.tag === 'string' ? [item.tag] : undefined)
    if (note) task.note = note
    if (due) task.due = due
    if (tags) task.tags = tags
    if (item.overdue === true) task.overdue = true
    if (typeof item.priority === 'string' && PRIORITIES.includes(item.priority)) {
      task.priority = item.priority as TaskPriority
    }
    tasks.push(task)
  }
  return tasks
}

/**
 * The milestone parser follows `parseTasks`: a single bad milestone or quest
 * is skipped, never the whole route.
 */
export function parseNodes(value: unknown): QuestNode[] | null {
  if (!Array.isArray(value)) return null

  const nodes: QuestNode[] = []
  const nodeIds = new Set<string>()
  for (const item of value) {
    if (!isRecord(item) || !Array.isArray(item.tasks)) continue
    const id = text(item.id)
    const title = text(item.title)
    if (!id || !title) continue
    if (nodeIds.has(id)) continue
    nodeIds.add(id)

    const tasks: QuestTask[] = []
    const taskIds = new Set<string>()
    for (const rawTask of item.tasks) {
      if (!isRecord(rawTask)) continue
      const taskId = text(rawTask.id)
      const taskTitle = text(rawTask.title)
      if (!taskId || !taskTitle || typeof rawTask.done !== 'boolean') continue
      /* The same rule inside a milestone: a repeated quest id, first wins. */
      if (taskIds.has(taskId)) continue
      taskIds.add(taskId)

      const quest: QuestTask = { id: taskId, title: taskTitle, done: rawTask.done }
      const questNote = text(rawTask.note)
      const questTags = readTags(rawTask.tags)
      if (questNote) quest.note = questNote
      if (questTags) quest.tags = questTags
      tasks.push(quest)
    }

    const node: QuestNode = { id, title, tasks }
    const note = text(item.note)
    const deadline = text(item.deadline)
    if (note) node.note = note
    if (deadline && DEADLINE.test(deadline)) node.deadline = deadline
    nodes.push(node)
  }
  return nodes
}

/**
 * The v2 shape: a list of named routes, each with its own milestones. The
 * same salvage rule as the milestone parser applies per route: a record that
 * does not fit is skipped, never the whole stack.
 */
export function parseRoutes(value: unknown): QuestRoute[] | null {
  if (!Array.isArray(value)) return null

  const routes: QuestRoute[] = []
  const routeIds = new Set<string>()
  for (const item of value) {
    if (!isRecord(item) || !Array.isArray(item.nodes)) continue
    const id = text(item.id)
    const title = text(item.title)
    if (!id || !title || routeIds.has(id)) continue

    const nodes = parseNodes(item.nodes)
    if (!nodes) continue
    routeIds.add(id)
    routes.push({ id, title, nodes })
  }
  return routes
}

/**
 * v1 had no route names: the whole flat list was the journal's one route.
 * Read it once so the first write under `ROUTES_KEY` migrates it instead of
 * replacing real milestones with the seed. The legacy key is left in place.
 */
export function readLegacyRoutes(): QuestRoute[] | null {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(QUESTS_KEY)
  } catch {
    return null
  }
  if (!raw) return null

  try {
    const nodes = parseNodes(JSON.parse(raw) as unknown)
    if (!nodes) return null
    return [
      { id: MIGRATED_ROUTE_ID, title: MIGRATED_ROUTE_TITLE, nodes },
    ]
  } catch {
    return null
  }
}

/**
 * Every tag in use, across the daily list and the route: the shared catalogue
 * the tag picker offers in both editors.
 */
export function collectTags(tasks: Task[], nodes: QuestNode[]): string[] {
  return mergeTagOptions(
    ...tasks.map((task) => task.tags ?? []),
    ...nodes.flatMap((node) => node.tasks.map((task) => task.tags ?? [])),
  )
}

let sequence = 0

export function createTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `task-${crypto.randomUUID()}`
  }
  sequence += 1
  return `task-${Date.now().toString(36)}-${sequence}`
}

export function seedTasks(): Task[] {
  return [
    {
      id: 'seed-waterskin',
      title: 'Fill the waterskin at the stream',
      note: 'The ice is already creaking.',
      due: 'Before dusk',
      tags: ['Survival', 'Water'],
      priority: 'high',
      done: false,
    },
    {
      id: 'seed-planks',
      title: 'Deliver three planks to Alderic',
      due: 'Before nightfall',
      tags: ['Offering'],
      done: false,
    },
    {
      id: 'seed-lantern',
      title: 'Return the brass lantern',
      due: 'Tomorrow',
      tags: ['Debt'],
      priority: 'low',
      done: false,
    },
    {
      id: 'seed-cloak',
      title: 'Mend the torn cloak',
      due: 'Yesterday',
      tags: ['Kit', 'Repair'],
      priority: 'high',
      overdue: true,
      done: false,
    },
    {
      id: 'seed-entry',
      title: 'Copy the route into the journal',
      tags: ['Journal'],
      done: true,
    },
  ]
}

/**
 * A journal with two routes: the winter route that the first screen shipped
 * with, plus a second, shorter road so a new player sees that chains are
 * independent from the start.
 */
export function seedRoutes(): QuestRoute[] {
  const today = new Date()
  const deadline = (days: number) => dateKey(addDays(today, days))

  return [
    {
      id: 'seed-route-winter',
      title: 'The winter route',
      nodes: seedNodes(),
    },
    {
      id: 'seed-route-southern',
      title: 'The southern road',
      nodes: [
        {
          id: 'seed-ford',
          title: 'The ford',
          deadline: deadline(6),
          tasks: [
            {
              id: 'seed-ford-rope',
              title: 'Fix the crossing rope',
              note: 'The current took the old one.',
              tags: ['Travel'],
              done: false,
            },
            {
              id: 'seed-ford-toll',
              title: 'Settle the ferryman’s toll',
              tags: ['Debt'],
              done: false,
            },
          ],
        },
        {
          id: 'seed-mill',
          title: 'The mill beyond the ford',
          deadline: deadline(15),
          tasks: [
            {
              id: 'seed-mill-grain',
              title: 'Deliver the grain to the miller',
              tags: ['Offering'],
              done: false,
            },
            {
              id: 'seed-mill-ledger',
              title: 'Copy the miller’s ledger',
              tags: ['Journal'],
              done: false,
            },
          ],
        },
      ],
    },
  ]
}

export function seedNodes(): QuestNode[] {
  const today = new Date()
  const deadline = (days: number) => dateKey(addDays(today, days))

  return [
    {
      id: 'seed-provisions',
      title: 'The provisions',
      deadline: deadline(-5),
      tasks: [
        {
          id: 'seed-waterskin',
          title: 'Fill the waterskin',
          note: 'The ice is already creaking.',
          tags: ['Survival', 'Water'],
          done: true,
        },
        { id: 'seed-salt', title: 'Seal the salt in waxed cloth', tags: ['Survival'], done: true },
        { id: 'seed-tinder', title: 'Change the tinder', done: true },
      ],
    },
    {
      id: 'seed-well',
      title: 'The blind well',
      deadline: deadline(3),
      tasks: [
        { id: 'seed-rope', title: 'Tie the rope to the winch', tags: ['Climb'], done: true },
        {
          id: 'seed-lower',
          title: 'Lower the brass lantern',
          note: 'Do not let it touch the water.',
          tags: ['Climb', 'Light'],
          done: false,
        },
        { id: 'seed-raise', title: 'Raise the bucket', done: false },
      ],
    },
    {
      id: 'seed-watchtower',
      title: 'The north watchtower',
      deadline: deadline(9),
      tasks: [
        { id: 'seed-firewood', title: 'Carry the dry firewood up', done: false },
        { id: 'seed-signal', title: 'Light the signal at dusk', done: false },
      ],
    },
    {
      id: 'seed-door',
      title: 'The hollow door',
      deadline: deadline(20),
      tasks: [
        { id: 'seed-key', title: 'Find the bone key', done: false },
        { id: 'seed-threshold', title: 'Cross the threshold', done: false },
      ],
    },
  ]
}

import { beforeEach, describe, expect, it } from 'vitest'
import {
  MIGRATED_ROUTE_ID,
  MIGRATED_ROUTE_TITLE,
  QUESTS_KEY,
  ROUTES_KEY,
  TASKS_KEY,
  collectTags,
  parseNodes,
  parseRoutes,
  parseTasks,
  readLegacyRoutes,
  seedRoutes,
} from '../src/journal/journal-data'

beforeEach(() => {
  window.localStorage.clear()
})

describe('journal storage keys', () => {
  it('keeps every journal on its own versioned key', () => {
    expect(TASKS_KEY).toBe('liferpg-journal-tasks-v1')
    expect(QUESTS_KEY).toBe('liferpg-journal-quests-v1')
    expect(ROUTES_KEY).toBe('liferpg-journal-quests-v2')
    expect(new Set([TASKS_KEY, QUESTS_KEY, ROUTES_KEY]).size).toBe(3)
  })
})

describe('collectTags', () => {
  it('offers one global list from the daily tasks and the route', () => {
    const tasks = parseTasks([
      { id: 'a', title: 'Fill the waterskin', done: false, tags: ['Water', 'Survival'] },
      { id: 'b', title: 'Mend the cloak', done: false, tags: ['Kit'] },
    ]) ?? []
    const nodes = parseNodes([
      {
        id: 'pozo',
        title: 'The blind well',
        tasks: [
          { id: 'farol', title: 'Lower the lantern', done: false, tags: ['Climb', 'water'] },
        ],
      },
    ]) ?? []

    expect(collectTags(tasks, nodes)).toEqual([
      'Climb',
      'Kit',
      'Survival',
      'Water',
    ])
  })
})

describe('parseTasks', () => {
  it('rejects only a payload that is not an array', () => {
    expect(parseTasks(null)).toBeNull()
    expect(parseTasks(undefined)).toBeNull()
    expect(parseTasks('[]')).toBeNull()
    expect(parseTasks({})).toBeNull()
  })

  it('accepts an empty journal', () => {
    expect(parseTasks([])).toEqual([])
  })

  it('salvages the valid records and skips the rest', () => {
    const tasks = parseTasks([
      { id: 'a', title: 'Fill the waterskin', done: false },
      'not a task',
      { id: 'b', title: 'Untitled', done: 'true' },
      { id: '', title: 'No id', done: false },
      { id: 'c', title: '   ', done: false },
      { id: 'd', title: 'Seal the map', done: true },
    ])

    expect(tasks).toEqual([
      { id: 'a', title: 'Fill the waterskin', done: false },
      { id: 'd', title: 'Seal the map', done: true },
    ])
  })

  it('keeps the known optional fields and drops anything else', () => {
    const [task] = parseTasks([
      {
        id: 'a',
        title: 'Fill the waterskin',
        done: false,
        note: 'A long way down',
        due: 'Before dusk',
        tags: ['Survival', ' survival ', '  Dawn  ', '', 12],
        overdue: true,
        priority: 'high',
        colour: 'red',
        xp: 12,
      },
    ]) ?? []

    expect(task).toEqual({
      id: 'a',
      title: 'Fill the waterskin',
      done: false,
      note: 'A long way down',
      due: 'Before dusk',
      tags: ['Survival', 'Dawn'],
      overdue: true,
      priority: 'high',
    })
  })

  it('migrates the single v1 tag into a list of one', () => {
    const [task] = parseTasks([
      { id: 'a', title: 'Mend the cloak', done: false, tag: ' Kit ' },
    ]) ?? []

    expect(task.tags).toEqual(['Kit'])
  })

  it('prefers a tags list over the legacy tag key', () => {
    const [task] = parseTasks([
      {
        id: 'a',
        title: 'Mend the cloak',
        done: false,
        tags: ['Repair'],
        tag: 'Kit',
      },
    ]) ?? []

    expect(task.tags).toEqual(['Repair'])
  })

  it('caps the number of tags from a hand-edited journal', () => {
    const [task] = parseTasks([
      {
        id: 'a',
        title: 'Mend the cloak',
        done: false,
        tags: ['one', 'two', 'three', 'four', 'five', 'six', 'seven'],
      },
    ]) ?? []

    expect(task.tags).toEqual(['one', 'two', 'three', 'four', 'five', 'six'])
  })

  it('shortens a runaway tag to the editor limit', () => {
    const long = 'a tag longer than twenty-four characters'
    const [task] = parseTasks([
      { id: 'a', title: 'Mend the cloak', done: false, tags: [long] },
    ]) ?? []

    expect(task.tags?.[0]).toBe(long.slice(0, 24))
  })

  it('rejects duplicate ids so one edit cannot rewrite two rows', () => {
    const tasks = parseTasks([
      { id: 'a', title: 'First', done: false },
      { id: 'a', title: 'Second', done: true },
    ])

    expect(tasks).toEqual([{ id: 'a', title: 'First', done: false }])
  })
})

describe('parseRoutes', () => {
  it('rejects only a payload that is not an array', () => {
    expect(parseRoutes(null)).toBeNull()
    expect(parseRoutes(undefined)).toBeNull()
    expect(parseRoutes('[]')).toBeNull()
    expect(parseRoutes({ routes: [] })).toBeNull()
  })

  it('accepts an empty stack and a route without milestones', () => {
    expect(parseRoutes([])).toEqual([])
    expect(
      parseRoutes([{ id: 'south', title: 'The southern road', nodes: [] }]),
    ).toEqual([
      { id: 'south', title: 'The southern road', nodes: [] },
    ])
  })

  it('salvages the valid routes and skips the rest', () => {
    const routes = parseRoutes([
      {
        id: 'winter',
        title: 'The winter route',
        nodes: [
          {
            id: 'well',
            title: 'The well',
            tasks: [
              { id: 'lantern', title: 'Lower the lantern', done: false },
            ],
          },
        ],
      },
      { id: '', title: 'No id', nodes: [] },
      { id: 'north', title: 'No nodes' },
      { id: 'winter', title: 'A second winter', nodes: [] },
      { title: 'No id either', nodes: [] },
    ])

    expect(routes).toEqual([
      {
        id: 'winter',
        title: 'The winter route',
        nodes: [
          {
            id: 'well',
            title: 'The well',
            tasks: [
              { id: 'lantern', title: 'Lower the lantern', done: false },
            ],
          },
        ],
      },
    ])
  })
})

describe('readLegacyRoutes', () => {
  it('returns null when there is no v1 journal', () => {
    expect(readLegacyRoutes()).toBeNull()
  })

  it('wraps the v1 milestone list in one named route', () => {
    window.localStorage.setItem(
      QUESTS_KEY,
      JSON.stringify([
        {
          id: 'well',
          title: 'The well',
          tasks: [{ id: 'lantern', title: 'Lower the lantern', done: false }],
        },
      ]),
    )

    expect(readLegacyRoutes()).toEqual([
      {
        id: MIGRATED_ROUTE_ID,
        title: MIGRATED_ROUTE_TITLE,
        nodes: [
          {
            id: 'well',
            title: 'The well',
            tasks: [
              { id: 'lantern', title: 'Lower the lantern', done: false },
            ],
          },
        ],
      },
    ])
  })

  it('keeps an empty v1 journal instead of reseeding it', () => {
    window.localStorage.setItem(QUESTS_KEY, '[]')

    expect(readLegacyRoutes()).toEqual([
      { id: MIGRATED_ROUTE_ID, title: MIGRATED_ROUTE_TITLE, nodes: [] },
    ])
  })

  it('ignores a corrupt or unreadable v1 payload', () => {
    window.localStorage.setItem(QUESTS_KEY, '{ not json')
    expect(readLegacyRoutes()).toBeNull()

    window.localStorage.setItem(QUESTS_KEY, JSON.stringify({ nodes: [] }))
    expect(readLegacyRoutes()).toBeNull()
  })
})

describe('seedRoutes', () => {
  it('starts with two independent routes and keeps their ids apart', () => {
    const routes = seedRoutes()

    expect(routes.map((route) => route.title)).toEqual([
      'The winter route',
      'The southern road',
    ])
    expect(routes.every((route) => route.nodes.length > 0)).toBe(true)

    const nodeIds = routes.flatMap((route) =>
      route.nodes.map((node) => node.id),
    )
    expect(new Set(nodeIds).size).toBe(nodeIds.length)
  })
})

describe('parseNodes', () => {
  it('rejects only a payload that is not an array', () => {
    expect(parseNodes(null)).toBeNull()
    expect(parseNodes('[]')).toBeNull()
    expect(parseNodes({ nodes: [] })).toBeNull()
  })

  it('accepts an empty route', () => {
    expect(parseNodes([])).toEqual([])
  })

  it('salvages the valid milestones and skips the rest', () => {
    const nodes = parseNodes([
      {
        id: 'provisiones',
        title: 'The provisions',
        tasks: [{ id: 'odre', title: 'Fill the waterskin', done: true }],
      },
      { id: 'pozo' },
      { id: '', title: 'No id', tasks: [] },
      { id: 'sin-tareas', title: 'No task list' },
      {
        id: 'pozo',
        title: 'The blind well',
        deadline: 'next tuesday',
        note: 'Bring rope',
        tasks: [
          { id: 'cuerda', title: 'Tie the rope', done: false },
          'not a quest',
          { id: 'cuerda', title: 'Tie it again', done: true },
          { id: 'farol', title: 'Lower the lantern', done: 'no' },
          { id: 'cubo', title: 'Raise the bucket', done: false },
        ],
      },
    ])

    expect(nodes).toEqual([
      {
        id: 'provisiones',
        title: 'The provisions',
        tasks: [{ id: 'odre', title: 'Fill the waterskin', done: true }],
      },
      {
        id: 'pozo',
        title: 'The blind well',
        note: 'Bring rope',
        tasks: [
          { id: 'cuerda', title: 'Tie the rope', done: false },
          { id: 'cubo', title: 'Raise the bucket', done: false },
        ],
      },
    ])
  })

  it('drops duplicate milestone ids, keeping the first', () => {
    const nodes = parseNodes([
      { id: 'pozo', title: 'The blind well', tasks: [] },
      { id: 'pozo', title: 'A second well', tasks: [] },
    ])

    expect(nodes).toEqual([{ id: 'pozo', title: 'The blind well', tasks: [] }])
  })

  it('keeps a quest note and its tags', () => {
    const nodes = parseNodes([
      {
        id: 'pozo',
        title: 'The blind well',
        tasks: [
          {
            id: 'farol',
            title: 'Lower the lantern',
            done: false,
            note: 'Do not let it touch the water.',
            tags: ['Climb', ' climb ', 'Light'],
          },
        ],
      },
    ])

    expect(nodes?.[0].tasks[0]).toEqual({
      id: 'farol',
      title: 'Lower the lantern',
      done: false,
      note: 'Do not let it touch the water.',
      tags: ['Climb', 'Light'],
    })
  })

  it('keeps a milestone whose only problems are inside its quest list', () => {
    const nodes = parseNodes([
      {
        id: 'pozo',
        title: 'The blind well',
        tasks: [{ id: 'farol', title: 'Lower the lantern', done: true }],
      },
    ])

    expect(nodes).toHaveLength(1)
    expect(nodes?.[0].tasks).toHaveLength(1)
  })
})

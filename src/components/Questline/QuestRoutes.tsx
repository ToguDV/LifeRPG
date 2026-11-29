import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { cx } from '../../lib/cx'
import { useControllableState } from '../../lib/useControllableState'
import { Button } from '../Button/Button'
import { Dialog } from '../Dialog/Dialog'
import { Divider } from '../Divider/Divider'
import { EmptyState } from '../EmptyState/EmptyState'
import { Icon } from '../Icon/Icon'
import { Questline } from './Questline'
import {
  createQuestId,
  type QuestNode,
  type QuestRoute,
} from './questline-model'
import { QuestRouteDeleteDialog } from './QuestRouteDeleteDialog'
import { QuestRouteEditor } from './QuestRouteEditor'
import styles from './Questline.module.css'

/*
   Route vocabulary is re-exported here as well: a consumer that renders the
   stack needs `QuestRoute` and already imports the organism from this file.
*/
export type { QuestNode, QuestRoute, QuestTask } from './questline-model'

export interface QuestRoutesProps {
  /** Controlled routes. Pair with `onChange`. */
  routes?: QuestRoute[]
  /** Uncontrolled seed. Ignored when `routes` is provided. */
  defaultRoutes?: QuestRoute[]
  onChange?: (routes: QuestRoute[]) => void
  /** The global tag catalogue offered by every task editor in every route. */
  tagOptions?: readonly string[]
  addRouteLabel?: string
  addNodeLabel?: string
  /** Title of a milestone created from a route rail; its editor opens focused. */
  newNodeTitle?: string
  /** Shown in place of the stack when there is no route at all. */
  emptyState?: ReactNode
  className?: string
}

type RouteDialog =
  | { kind: 'create' }
  | { kind: 'rename'; routeId: string }
  | { kind: 'delete'; routeId: string }

/**
 * A stack of named routes, one below the other. Each `Questline` keeps its
 * own chain: locking, completion and the trail never cross the separator.
 * The route CRUD lives here, above the rails, so the rails stay a single
 * route and the stack owns creation, renaming and deletion.
 */
export function QuestRoutes({
  routes: routesProp,
  defaultRoutes = [],
  onChange,
  tagOptions = [],
  addRouteLabel = 'Add route',
  addNodeLabel = 'Add milestone',
  newNodeTitle = 'New milestone',
  emptyState,
  className,
}: QuestRoutesProps) {
  const baseId = `quest-routes-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`
  const [routes, setRoutes] = useControllableState<QuestRoute[]>({
    value: routesProp,
    defaultValue: defaultRoutes,
    onChange,
  })

  const [dialog, setDialog] = useState<RouteDialog | null>(null)
  const [status, setStatus] = useState('')

  const dialogTrigger = useRef<HTMLElement | null>(null)
  /* Resolved after the commit: the target may not exist until the route lands. */
  const pendingFocus = useRef<(() => HTMLElement | null) | null>(null)
  const addRouteRef = useRef<HTMLButtonElement>(null)
  const renameRefs = useRef(new Map<string, HTMLButtonElement>())
  const addNodeRefs = useRef(new Map<string, HTMLButtonElement>())

  /*
    A dialog that closes or a route that disappears takes its trigger with
    it. Hand the focus to a control that survives: the trigger when it is
    still in the document, the neighbour route or the add button otherwise.
  */
  useEffect(() => {
    const resolve = pendingFocus.current
    if (!resolve) return
    pendingFocus.current = null
    const target = resolve()
    if (!target) return
    target.focus()
    target.scrollIntoView({ block: 'nearest' })
  })

  const closeDialog = (focus: 'trigger' | 'none' = 'trigger') => {
    const trigger = dialogTrigger.current
    dialogTrigger.current = null
    setDialog(null)
    if (focus === 'none') return
    pendingFocus.current = () =>
      trigger?.isConnected ? trigger : addRouteRef.current
  }

  const openDialog = (next: RouteDialog, event: MouseEvent<HTMLButtonElement>) => {
    dialogTrigger.current = event.currentTarget
    setDialog(next)
  }

  const updateRouteNodes = (routeId: string, nodes: QuestNode[]) => {
    setRoutes((previous) =>
      previous.map((route) =>
        route.id === routeId ? { ...route, nodes } : route,
      ),
    )
  }

  const createRoute = (title: string) => {
    const route: QuestRoute = { id: createQuestId('route'), title, nodes: [] }
    setRoutes((previous) => [...previous, route])
    setStatus(`Route “${title}” added.`)
    closeDialog('none')
    /* The next gesture is a milestone, not another route. */
    pendingFocus.current = () =>
      addNodeRefs.current.get(route.id) ?? addRouteRef.current
  }

  const renameRoute = (routeId: string, title: string) => {
    setRoutes((previous) =>
      previous.map((route) =>
        route.id === routeId ? { ...route, title } : route,
      ),
    )
    setStatus(`Route “${title}” renamed.`)
    closeDialog('none')
    pendingFocus.current = () =>
      renameRefs.current.get(routeId) ?? addRouteRef.current
  }

  const deleteRoute = (routeId: string) => {
    const index = routes.findIndex((route) => route.id === routeId)
    const removed = routes[index]
    const neighbour = routes[index + 1] ?? routes[index - 1] ?? null

    setRoutes((previous) => previous.filter((route) => route.id !== routeId))
    if (removed) setStatus(`Route “${removed.title}” removed.`)
    closeDialog('none')
    pendingFocus.current = () =>
      (neighbour ? renameRefs.current.get(neighbour.id) : null) ??
      addRouteRef.current
  }

  const editingRoute =
    dialog && dialog.kind !== 'create'
      ? routes.find((route) => route.id === dialog.routeId) ?? null
      : null
  const titleId = `${baseId}-${dialog?.kind ?? 'route'}-title`

  return (
    <div className={cx(styles.routes, className)}>
      {routes.length ? (
        routes.map((route, index) => (
          <Fragment key={route.id}>
            {index ? (
              <Divider variant="line" className={styles.routeSeparator} />
            ) : null}
            <div className={styles.route} data-quest-route={route.id}>
              <Questline
                nodes={route.nodes}
                onChange={(nodes) => updateRouteNodes(route.id, nodes)}
                tagOptions={tagOptions}
                label={route.title}
                addNodeLabel={addNodeLabel}
                newNodeTitle={newNodeTitle}
                addNodeButtonRef={(element) => {
                  if (element) addNodeRefs.current.set(route.id, element)
                  else addNodeRefs.current.delete(route.id)
                }}
                headerActions={
                  <>
                    <Button
                      ref={(element) => {
                        if (element) renameRefs.current.set(route.id, element)
                        else renameRefs.current.delete(route.id)
                      }}
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={`Edit route “${route.title}”`}
                      aria-haspopup="dialog"
                      iconLeft={<Icon name="edit" size="sm" />}
                      onClick={(event) =>
                        openDialog({ kind: 'rename', routeId: route.id }, event)
                      }
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={`Delete route “${route.title}”`}
                      aria-haspopup="dialog"
                      iconLeft={<Icon name="trash" size="sm" />}
                      onClick={(event) =>
                        openDialog({ kind: 'delete', routeId: route.id }, event)
                      }
                    />
                  </>
                }
              />
            </div>
          </Fragment>
        ))
      ) : (
        <div className={styles.emptyWrap}>
          {emptyState ?? (
            <EmptyState
              icon="scroll"
              title="No routes yet"
              description="Add a route and give the milestones somewhere to go."
            />
          )}
        </div>
      )}

      <div className={styles.addRow}>
        <Button
          ref={addRouteRef}
          variant="ghost"
          size="sm"
          iconLeft={<Icon name="plus" size="sm" />}
          onClick={(event) => openDialog({ kind: 'create' }, event)}
        >
          {addRouteLabel}
        </Button>
        <p className={styles.addHint}>Each route keeps its own chain.</p>
      </div>

      {dialog?.kind === 'create' ? (
        <Dialog open onClose={() => closeDialog()} ariaLabelledby={titleId}>
          <QuestRouteEditor
            titleId={titleId}
            mode="create"
            initialTitle=""
            onSubmit={createRoute}
            onCancel={() => closeDialog()}
          />
        </Dialog>
      ) : null}

      {dialog?.kind === 'rename' && editingRoute ? (
        <Dialog open onClose={() => closeDialog()} ariaLabelledby={titleId}>
          <QuestRouteEditor
            titleId={titleId}
            mode="rename"
            initialTitle={editingRoute.title}
            onSubmit={(title) => renameRoute(editingRoute.id, title)}
            onCancel={() => closeDialog()}
          />
        </Dialog>
      ) : null}

      {dialog?.kind === 'delete' && editingRoute ? (
        <Dialog open onClose={() => closeDialog()} ariaLabelledby={titleId}>
          <QuestRouteDeleteDialog
            titleId={titleId}
            route={editingRoute}
            onConfirm={() => deleteRoute(editingRoute.id)}
            onCancel={() => closeDialog()}
          />
        </Dialog>
      ) : null}

      <p className="visually-hidden" role="status">
        {status}
      </p>
    </div>
  )
}

import { Button } from '../Button/Button'
import type { QuestRoute } from './questline-model'
import styles from './Questline.module.css'

export interface QuestRouteDeleteDialogProps {
  /** Names the surrounding dialog through `aria-labelledby`. */
  titleId: string
  route: QuestRoute
  onConfirm: () => void
  onCancel: () => void
}

/**
 * The irreversible action never takes the initial focus: the cancel button
 * is the first focusable element and `autoFocus` keeps the dialog from
 * handing the focus to “Yes, delete the route”.
 */
export function QuestRouteDeleteDialog({
  titleId,
  route,
  onConfirm,
  onCancel,
}: QuestRouteDeleteDialogProps) {
  const count = route.nodes.length

  return (
    <div className={styles.routeConfirm}>
      <h2 id={titleId} className={styles.routeFormTitle}>
        Delete route
      </h2>
      <p className={styles.routeConfirmText} role="alert">
        Delete “{route.title}”
        {count
          ? ` and its ${count} ${count === 1 ? 'milestone' : 'milestones'}`
          : ''}
        ? This cannot be undone.
      </p>
      <div className={styles.routeFormActions}>
        <Button variant="danger" size="sm" onClick={onConfirm}>
          Yes, delete the route
        </Button>
        <Button variant="ghost" size="sm" autoFocus onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

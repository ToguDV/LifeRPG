import { useState, type FormEvent } from 'react'
import { Button } from '../Button/Button'
import { TextInput } from '../TextInput/TextInput'
import styles from './Questline.module.css'

export interface QuestRouteEditorProps {
  /** Names the surrounding dialog through `aria-labelledby`. */
  titleId: string
  mode: 'create' | 'rename'
  initialTitle: string
  onSubmit: (title: string) => void
  onCancel: () => void
}

/**
 * The create and rename form, always inside the centred `Dialog`: a route
 * title is a row edit, and opening it must not reflow the stack.
 */
export function QuestRouteEditor({
  titleId,
  mode,
  initialTitle,
  onSubmit,
  onCancel,
}: QuestRouteEditorProps) {
  const [title, setTitle] = useState(initialTitle)
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const clean = title.trim()
    if (!clean) {
      setError('The route needs a name.')
      return
    }
    onSubmit(clean)
  }

  return (
    <form className={styles.routeForm} onSubmit={submit} noValidate>
      <h2 id={titleId} className={styles.routeFormTitle}>
        {mode === 'create' ? 'New route' : 'Edit route'}
      </h2>
      <p className={styles.routeFormNote}>
        A route is its own chain of milestones: completing one route does not
        open the milestones of another.
      </p>
      <TextInput
        label="Route name"
        autoFocus
        required
        maxLength={80}
        value={title}
        error={error ?? undefined}
        onChange={(event) => {
          setTitle(event.target.value)
          if (error) setError(null)
        }}
      />
      <div className={styles.routeFormActions}>
        <Button type="submit" variant="primary" size="sm">
          {mode === 'create' ? 'Create route' : 'Save route'}
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

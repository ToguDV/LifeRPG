import type { Dispatch, SetStateAction } from 'react'
import { Badge } from '../components/Badge/Badge'
import { Card } from '../components/Card/Card'
import { EmptyState } from '../components/EmptyState/EmptyState'
import type { QuestRoute } from '../components/Questline/QuestRoutes'
import { QuestRoutes } from '../components/Questline/QuestRoutes'

export interface QuestJournalProps {
  routes: QuestRoute[]
  setRoutes: Dispatch<SetStateAction<QuestRoute[]>>
  /** The catalogue shared with the daily list. */
  tagOptions: readonly string[]
}

export function QuestJournal({ routes, setRoutes, tagOptions }: QuestJournalProps) {
  return (
    <Card
      size="lg"
      surface="panel"
      kicker={
        <Badge variant="outline" size="sm">
          Questline
        </Badge>
      }
      title="The routes"
      folio="II"
    >
      <QuestRoutes
        routes={routes}
        onChange={setRoutes}
        tagOptions={tagOptions}
        addRouteLabel="Add route"
        addNodeLabel="Add milestone"
        newNodeTitle="New milestone"
        emptyState={
          <EmptyState
            icon="scroll"
            title="No routes yet"
            description="Add a route and give the milestones somewhere to go."
          />
        }
      />
    </Card>
  )
}

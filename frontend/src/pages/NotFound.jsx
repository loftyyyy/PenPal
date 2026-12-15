import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import EmptyState from '../components/common/EmptyState'

export default function NotFound() {
  return (
    <div className="ui-page mx-auto mt-12 max-w-md">
      <EmptyState
        icon={Compass}
        title="Page not found"
        action={<Link to="/" className="ui-button" data-variant="outline">Back to dashboard</Link>}
      >
        That address doesn’t match any page in PenPal.
      </EmptyState>
    </div>
  )
}

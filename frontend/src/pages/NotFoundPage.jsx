import { Link } from 'react-router-dom';
import { EmptyState } from '../components/States.jsx';

export default function NotFoundPage() {
  return (
    <div className="card card-pad mx-auto max-w-md">
      <EmptyState icon="🦆" title="Out for a duck - page not found">
        <Link to="/" className="btn-primary mt-3">Back to matches</Link>
      </EmptyState>
    </div>
  );
}

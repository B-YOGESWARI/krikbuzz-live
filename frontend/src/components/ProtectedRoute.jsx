import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner, ErrorState } from './States.jsx';

/** UX guard only - the server enforces every role check independently. */
export default function ProtectedRoute({ role, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <div className="p-6"><Spinner label="Checking your session" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <div className="mx-auto max-w-lg p-6"><ErrorState title="Admins only" error={new Error('Your account does not have access to this page.')} /></div>;
  return children;
}

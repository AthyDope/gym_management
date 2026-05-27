import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoleRoute({ roles }) {
  const { session, isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (roles?.length && !roles.includes(session.role)) {
    return <Navigate to="/unauthorized" replace />;
  }
  return <Outlet />;
}

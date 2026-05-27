import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedAdminRoute() {
  const { session } = useAuth();
  if (!session?.access_token) return <Navigate to="/admin/login" replace />;
  if (session.role !== 'SUPER_ADMIN') return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}

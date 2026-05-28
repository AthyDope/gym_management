import { BarChart3, Building2, CreditCard, LogOut } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationDropdown from '../components/notifications/NotificationDropdown';

export default function AdminLayout() {
  const navigate = useNavigate();
  const { session, logout } = useAuth();
  const adminName = session?.name || 'Super Admin';

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-background flex">
      <aside className="w-72 bg-card border-r border-border hidden lg:flex flex-col">
        <div className="p-6 border-b border-border">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">GymFlow Platform</p>
          <h1 className="text-xl font-bold text-textPrimary mt-1">Super Admin</h1>
        </div>
        <nav className="p-4 space-y-2 flex-1">
          <AdminNavLink to="/admin" icon={BarChart3} label="Platform Dashboard" end />
          <AdminNavLink to="/admin/gyms" icon={Building2} label="Gym Management" />
          <AdminNavLink to="/admin/subscriptions" icon={CreditCard} label="Subscriptions" />
        </nav>
        <div className="p-4 border-t border-border">
          <p className="text-sm font-medium text-textPrimary">{adminName}</p>
          <button onClick={handleLogout} className="mt-3 flex items-center gap-2 text-sm text-textSecondary hover:text-primary">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <div className="border-b border-border bg-card px-4 md:px-8 py-4 flex items-center justify-between">
          <h1 className="font-bold text-textPrimary">GymFlow Super Admin</h1>
          <NotificationDropdown />
        </div>
        <div className="p-4 md:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function AdminNavLink({ to, icon: Icon, label, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition ${
          isActive ? 'bg-primary/10 text-primary' : 'text-textSecondary hover:bg-background hover:text-textPrimary'
        }`
      }
    >
      <Icon size={18} />
      {label}
    </NavLink>
  );
}

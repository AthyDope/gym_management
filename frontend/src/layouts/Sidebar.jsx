import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, Users, UserPlus, CreditCard,
  CalendarCheck, BarChart3, AlertTriangle, Zap,
  FileText, Download, X, Settings, ClipboardList, QrCode, PercentCircle, Brain
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../tenant/TenantContext';

const navGroups = [
  {
    label: 'Main',
    items: [
      { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Members',
    items: [
      { name: 'All Members', path: '/members', icon: Users },
      { name: 'Add Member', path: '/add-member', icon: UserPlus },
      { name: 'Expiring Soon', path: '/expiring', icon: AlertTriangle, badge: 'warn' },
      { name: 'Trial CRM', path: '/crm/trials', icon: ClipboardList },
      { name: 'Conversion CRM', path: '/crm/conversions', icon: PercentCircle },
      { name: 'CRM Intelligence', path: '/crm/intelligence', icon: Brain },
    ],
  },
  {
    label: 'Finance',
    items: [
      { name: 'Payments', path: '/payments', icon: CreditCard },
      { name: 'Invoices', path: '/invoices', icon: FileText },
    ],
  },
  {
    label: 'Insights & Tools',
    items: [
      { name: 'Attendance', path: '/attendance', icon: CalendarCheck },
      { name: 'Trial QR Attendance', path: '/attendance/trials', icon: QrCode },
      { name: 'Reports Dashboard', path: '/reports', icon: BarChart3 },
      { name: 'Download Center', path: '/downloads', icon: Download },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { name: 'Branding Settings', path: '/settings/branding', icon: Settings },
    ],
  },
];

export default function Sidebar({ onClose }) {
  const location = useLocation();
  const { session } = useAuth();
  const { tenantConfig } = useTenant();
  const role = session?.role || 'GYM_OWNER';
  const visibleGroups = navGroups.map(group => ({
    ...group,
    items: group.items.filter(item => {
      if (role === 'RECEPTIONIST') {
        return !['/reports', '/downloads', '/settings/branding', '/crm/conversions'].includes(item.path);
      }
      return true;
    }),
  })).filter(group => group.items.length > 0);

  if (role === 'GYM_OWNER') {
    visibleGroups.push({
      label: 'Staff',
      items: [{ name: 'Receptionists', path: '/receptionists', icon: Users }],
    });
  }

  return (
    <aside className="w-64 bg-card border-r border-border h-full flex flex-col z-30 shadow-card">
      {/* Logo */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-gradient-to-br from-primary to-primaryHover rounded-xl flex items-center justify-center shadow-sm shadow-primary/20 overflow-hidden">
            {tenantConfig?.logo ? <img src={tenantConfig.logo} alt="" className="w-full h-full object-cover" /> : <Zap className="h-4 w-4 text-white" />}
          </div>
          <div>
            <span className="text-lg font-bold text-textPrimary tracking-tight">{tenantConfig?.gym_name || 'GymFlow'}</span>
            <span className="block text-[10px] text-textSecondary leading-none -mt-0.5">Management Suite</span>
          </div>
        </div>
        {/* Mobile Close Button */}
        {onClose && (
          <button onClick={onClose} className="lg:hidden text-textSecondary hover:text-textPrimary hover:bg-background p-1.5 rounded-lg transition-colors">
            <X size={20} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest px-3 mb-1.5">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.path === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.path);

                return (
                  <Link key={item.name} to={item.path}>
                    <motion.div
                      whileHover={{ x: 2 }}
                      transition={{ duration: 0.15 }}
                      className={clsx(
                        'flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 text-sm font-medium relative',
                        isActive
                          ? 'bg-primary/10 text-primary'
                          : 'text-textSecondary hover:bg-background hover:text-textPrimary'
                      )}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeIndicator"
                          className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full"
                        />
                      )}
                      <Icon className={clsx('h-4.5 w-4.5 flex-shrink-0 transition-colors', isActive ? 'text-primary' : 'text-textSecondary')} size={18} />
                      <span>{item.name}</span>
                      {item.badge === 'warn' && (
                        <span className="ml-auto w-2 h-2 bg-amber-400 rounded-full" />
                      )}
                    </motion.div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primaryHover flex items-center justify-center text-white text-xs font-bold flex-shrink-0 shadow-sm shadow-primary/20">
            A
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-textPrimary truncate">{session?.name || 'User'}</p>
            <p className="text-xs text-textSecondary">{role === 'GYM_OWNER' ? 'Gym Owner' : 'Receptionist'}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

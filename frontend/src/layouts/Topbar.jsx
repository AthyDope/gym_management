import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Search, Plus, Menu, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

export default function Topbar({ onMenuClick }) {
  const [query, setQuery] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const navigate = useNavigate();
  const { session, logout } = useAuth();

  const handleSearch = (e) => {
    if (e.key === 'Enter' && query.trim()) {
      navigate(`/members?search=${encodeURIComponent(query.trim())}`);
      setQuery('');
    }
  };

  const notifications = [
    { id: 1, text: 'Membership expiring for Rahul Kumar', time: '2 min ago', type: 'warn' },
    { id: 2, text: 'New member John Doe enrolled', time: '1 hr ago', type: 'success' },
    { id: 3, text: '3 memberships expired today', time: '3 hrs ago', type: 'error' },
  ];

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-4 md:px-6 sticky top-0 z-10 shadow-sm">
      <div className="flex items-center gap-3 w-full md:w-80">
        {/* Mobile Menu Button */}
        <button 
          onClick={onMenuClick}
          className="lg:hidden p-2 -ml-2 text-textSecondary hover:bg-background rounded-xl transition-colors"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Search */}
        <div className="flex items-center w-full relative">
        <Search className="h-4 w-4 absolute left-3 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleSearch}
          placeholder="Search members... (Enter)"
          className="w-full pl-9 pr-4 py-2 bg-background border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-gray-400"
        />
      </div>
    </div>

      {/* Right Actions */}
      <div className="flex items-center gap-3">
        {/* Add Member Quick Button */}
        <button
          onClick={() => navigate('/add-member')}
          className="hidden sm:flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm shadow-indigo-200"
        >
          <Plus className="h-3.5 w-3.5" />
          New Member
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotif(s => !s)}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-xl transition-colors relative"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-rose-500 rounded-full border-2 border-white" />
          </button>

          <AnimatePresence>
            {showNotif && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-gray-50">
                  <p className="text-sm font-semibold text-gray-900">Notifications</p>
                  <p className="text-xs text-gray-400">{notifications.length} new alerts</p>
                </div>
                <div className="divide-y divide-gray-50">
                  {notifications.map(n => (
                    <div key={n.id} className="px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer">
                      <div className="flex items-start gap-3">
                        <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                          n.type === 'warn' ? 'bg-amber-400' : n.type === 'success' ? 'bg-emerald-400' : 'bg-rose-400'
                        }`} />
                        <div>
                          <p className="text-sm text-gray-700">{n.text}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{n.time}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-3 border-t border-gray-50">
                  <button className="text-xs text-indigo-600 font-medium hover:text-indigo-700">
                    Mark all as read
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Avatar */}
        <button
          onClick={async () => {
            await logout();
            navigate('/login');
          }}
          className="flex items-center gap-2 text-textSecondary hover:text-primary"
          title="Logout"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-semibold text-sm shadow-sm">
            {(session?.name || 'U').charAt(0)}
          </div>
          <LogOut className="h-4 w-4 hidden sm:block" />
        </button>
      </div>
    </header>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Menu, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationDropdown from '../components/notifications/NotificationDropdown';

export default function Topbar({ onMenuClick }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { session, logout } = useAuth();

  const handleSearch = (e) => {
    if (e.key === 'Enter' && query.trim()) {
      navigate(`/members?search=${encodeURIComponent(query.trim())}`);
      setQuery('');
    }
  };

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

        <NotificationDropdown />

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

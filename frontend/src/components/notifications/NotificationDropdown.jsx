import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

import { getNotifications } from '../../services/api';

export default function NotificationDropdown() {
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const data = await getNotifications();
      setNotifications(data.notifications || []);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const interval = window.setInterval(load, 60000);
    return () => window.clearInterval(interval);
  }, []);

  const openNotification = (notification) => {
    setShow(false);
    if (notification.link) navigate(notification.link);
  };

  return (
    <div className="relative">
      <button
        onClick={() => {
          setShow((value) => !value);
          if (!show) load();
        }}
        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-xl transition-colors relative"
      >
        <Bell className="h-5 w-5" />
        {notifications.length > 0 && <span className="absolute top-1.5 right-1.5 h-2 w-2 bg-rose-500 rounded-full border-2 border-white" />}
      </button>

      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 z-50 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-gray-50">
              <p className="text-sm font-semibold text-gray-900">Notifications</p>
              <p className="text-xs text-gray-400">
                {loading ? 'Checking alerts...' : `${notifications.length} live ${notifications.length === 1 ? 'alert' : 'alerts'}`}
              </p>
            </div>
            <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
              {notifications.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-gray-400">
                  No active alerts.
                </div>
              )}
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  onClick={() => openNotification(notification)}
                  className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                      notification.type === 'warn' ? 'bg-amber-400' : notification.type === 'success' ? 'bg-emerald-400' : 'bg-rose-400'
                    }`} />
                    <div>
                      <p className="text-sm text-gray-700">{notification.text}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{notification.time}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-gray-50">
              <button onClick={load} className="text-xs text-indigo-600 font-medium hover:text-indigo-700">
                Refresh alerts
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

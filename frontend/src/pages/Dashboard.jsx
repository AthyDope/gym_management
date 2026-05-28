import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users, TrendingUp, DollarSign, Activity,
  AlertTriangle, XCircle, UserPlus, ArrowRight,
  Clock, CheckCircle
} from 'lucide-react';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { PageLoader } from '../components/ui/Loader';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import {
  fetchDashboardStats,
  fetchRevenueChart,
  fetchPlanBreakdown,
  fetchRecentMembers,
  fetchExpiringMembers,
} from '../services/api';
import { formatCurrency, formatCompactCurrency } from '../finance/currency';

// ─── Colour palette for pie chart ───────────────────────────────────────────
const PIE_COLORS = ['#6366f1', '#22d3ee', '#f59e0b', '#10b981', '#f43f5e', '#a855f7'];

const StatCard = ({ title, value, icon: Icon, color, delay, sub }) => (
  <Card animate delay={delay} className="group cursor-pointer hover:-translate-y-1 transition-transform">
    <div className="flex justify-between items-start">
      <div>
        <p className="text-sm font-medium text-textSecondary mb-1">{title}</p>
        <h3 className="text-3xl font-bold text-textPrimary">{value}</h3>
        {sub && <p className="text-xs text-textSecondary mt-1">{sub}</p>}
      </div>
      <div className={`p-3 rounded-xl ${color} group-hover:scale-110 transition-transform duration-300`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
    </div>
  </Card>
);

const StatusBadge = ({ status }) => {
  const map = {
    Active: 'success',
    'Expiring Soon': 'warning',
    Expired: 'error',
  };
  return <Badge variant={map[status] || 'info'}>{status}</Badge>;
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-xl shadow-float px-4 py-3">
        <p className="text-sm font-semibold text-textSecondary">{label}</p>
        <p className="text-lg font-bold text-primary">{formatCurrency(payload[0].value)}</p>
      </div>
    );
  }
  return null;
};

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const [stats, setStats] = useState({
    totalMembers: 0, activeMembers: 0, expiredMembers: 0,
    expiringSoon: 0, newSignups: 0, monthlyRevenue: 0, attendanceToday: 0,
  });
  const [revenueData, setRevenueData] = useState([]);
  const [planData, setPlanData] = useState([]);
  const [recentMembers, setRecentMembers] = useState([]);
  const [expiringMembers, setExpiringMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [s, r, p, m, e] = await Promise.all([
        fetchDashboardStats(),
        fetchRevenueChart(),
        fetchPlanBreakdown(),
        fetchRecentMembers(),
        fetchExpiringMembers(),
      ]);
      setStats(s);
      setRevenueData(r);
      setPlanData(p);
      setRecentMembers(m);
      setExpiringMembers(e);
      setLoading(false);
    };
    load();
  }, []);

  const statCards = [
    { title: 'Total Members', value: stats.totalMembers, icon: Users, color: 'bg-primary', delay: 0.05, sub: 'All time enrollments' },
    { title: 'Active Members', value: stats.activeMembers, icon: CheckCircle, color: 'bg-success', delay: 0.1, sub: 'Currently valid memberships' },
    { title: 'Monthly Revenue', value: formatCurrency(stats.monthlyRevenue), icon: DollarSign, color: 'bg-indigo-500', delay: 0.15, sub: 'This month total' },
    { title: 'New Signups', value: stats.newSignups, icon: UserPlus, color: 'bg-sky-500', delay: 0.2, sub: 'Joined this month' },
    { title: 'Expiring Soon', value: stats.expiringSoon, icon: AlertTriangle, color: 'bg-warning', delay: 0.25, sub: 'Within next 7 days' },
    { title: 'Expired', value: stats.expiredMembers, icon: XCircle, color: 'bg-error', delay: 0.3, sub: 'Need renewal' },
  ];

  if (loading) return <PageLoader />;

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-8">

      {/* ── Header ── */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
        <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
        <p className="text-gray-500 mt-1 text-sm">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </motion.div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {statCards.map((card, i) => <StatCard key={i} {...card} />)}
      </div>

      {/* ── Charts Row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Revenue Bar Chart */}
        <Card animate delay={0.35} className="lg:col-span-2">
          <div className="flex justify-between items-center mb-6">
            <CardHeader title="Revenue Overview" subtitle="Last 6 months" />
            <Badge variant="info">Monthly</Badge>
          </div>
          {revenueData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={revenueData} barSize={32}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={formatCompactCurrency} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f5f3ff' }} />
                <Bar dataKey="revenue" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-textSecondary text-sm">
              No revenue data yet. Add payments to see chart.
            </div>
          )}
        </Card>

        {/* Pie Chart */}
        <Card animate delay={0.4}>
          <div className="mb-4">
            <CardHeader title="Plan Distribution" subtitle="Membership types" />
          </div>
          {planData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={planData}
                  dataKey="count"
                  nameKey="plan"
                  cx="50%"
                  cy="45%"
                  outerRadius={75}
                  innerRadius={40}
                >
                  {planData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px' }} />
                <Tooltip formatter={(val, name) => [`${val} members`, name]} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-textSecondary text-sm text-center">
              No members yet.<br />Enroll members to see breakdown.
            </div>
          )}
        </Card>
      </div>

      {/* ── Tables Row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Recent Members */}
        <Card animate delay={0.45}>
          <div className="flex justify-between items-center mb-5">
            <CardHeader title="Recent Members" subtitle="Latest enrollments" />
            <Link to="/members" className="text-xs text-primary hover:text-primaryHover flex items-center gap-1 font-medium">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-3">
            {recentMembers.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-8">No members enrolled yet.</p>
            )}
            {recentMembers.map((m, i) => (
              <Link key={m.id} to={`/members/${m.id}`}>
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.05 }}
                  className="flex items-center justify-between py-3 px-3 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer border border-transparent hover:border-gray-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
                      {m.full_name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{m.full_name}</p>
                      <p className="text-xs text-gray-400">{m.membership_plan || 'N/A'} · {m.member_id}</p>
                    </div>
                  </div>
                  <StatusBadge status={m.dynamic_status} />
                </motion.div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Expiring Soon */}
        <Card animate delay={0.5}>
          <div className="flex justify-between items-center mb-5">
            <CardHeader title="Expiring Soon" subtitle="Needs attention this week" />
            <Link to="/expiring" className="text-xs text-warning hover:text-warning flex items-center gap-1 font-medium">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-3">
            {expiringMembers.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-8">🎉 No memberships expiring this week!</p>
            )}
            {expiringMembers.map((m, i) => (
              <Link key={m.id} to={`/members/${m.id}`}>
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.55 + i * 0.05 }}
                  className="flex items-center justify-between py-3 px-3 rounded-xl hover:bg-amber-50 transition-colors cursor-pointer border border-transparent hover:border-amber-100"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                      <Clock className="h-4 w-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{m.full_name}</p>
                      <p className="text-xs text-gray-400">Expires {m.expiry_date}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${m.days_left === 0 ? 'bg-errorLight text-error' : 'bg-warningLight text-warning'}`}>
                    {m.days_left === 0 ? 'Today!' : `${m.days_left}d left`}
                  </span>
                </motion.div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

    </div>
  );
}

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend, AreaChart, Area
} from 'recharts';
import { TrendingUp, Users, DollarSign, Activity, Download, FileSpreadsheet } from 'lucide-react';
import { 
  fetchRevenueChart, 
  fetchPlanBreakdown, 
  fetchDashboardStats,
  exportMembersReport,
  exportPaymentsReport,
  exportRevenueReport
} from '../services/api';
import ExportButton from '../components/reports/ExportButton';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { PageLoader } from '../components/ui/Loader';

const PIE_COLORS = ['#6366f1', '#22d3ee', '#f59e0b', '#10b981', '#f43f5e', '#a855f7'];

const SectionCard = ({ title, subtitle, children, delay = 0 }) => (
  <Card animate delay={delay}>
    <div className="mb-5">
      <CardHeader title={title} subtitle={subtitle} />
    </div>
    {children}
  </Card>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-xl shadow-float px-4 py-3">
        <p className="text-sm font-semibold text-textSecondary">{label}</p>
        <p className="text-lg font-bold text-primary">
          {typeof payload[0].value === 'number' && payload[0].name === 'revenue'
            ? `₹${payload[0].value.toLocaleString()}`
            : payload[0].value}
        </p>
      </div>
    );
  }
  return null;
};

export default function Reports() {
  const [revenueData, setRevenueData] = useState([]);
  const [planData, setPlanData] = useState([]);
  const [stats, setStats] = useState({
    totalMembers: 0, activeMembers: 0, expiredMembers: 0,
    expiringSoon: 0, newSignups: 0, monthlyRevenue: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [r, p, s] = await Promise.all([
        fetchRevenueChart(),
        fetchPlanBreakdown(),
        fetchDashboardStats(),
      ]);
      setRevenueData(r);
      setPlanData(p);
      setStats(s);
      setLoading(false);
    };
    load();
  }, []);

  // Membership health data for the donut-style breakdown
  const healthData = [
    { name: 'Active', value: stats.activeMembers, color: '#10b981' },
    { name: 'Expiring Soon', value: stats.expiringSoon, color: '#f59e0b' },
    { name: 'Expired', value: stats.expiredMembers, color: '#f43f5e' },
  ].filter(d => d.value > 0);

  const kpis = [
    { label: 'Total Members', value: stats.totalMembers, icon: Users, color: 'text-primary bg-primary/10' },
    { label: 'Active Rate', value: stats.totalMembers > 0 ? `${Math.round((stats.activeMembers / stats.totalMembers) * 100)}%` : '0%', icon: Activity, color: 'text-success bg-success/10' },
    { label: 'Monthly Revenue', value: `₹${stats.monthlyRevenue.toLocaleString()}`, icon: DollarSign, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'New This Month', value: stats.newSignups, icon: TrendingUp, color: 'text-sky-600 bg-sky-50' },
  ];

  if (loading) return <PageLoader />;

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6">

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Reports Dashboard</h1>
          <p className="text-textSecondary text-sm mt-1">Business insights and exportable data</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButton onClick={exportMembersReport} label="Members" icon={FileSpreadsheet} variant="secondary" />
          <ExportButton onClick={exportPaymentsReport} label="Payments" icon={FileSpreadsheet} variant="secondary" />
          <ExportButton onClick={exportRevenueReport} label="Revenue" icon={FileSpreadsheet} variant="primary" />
        </div>
      </motion.div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => (
          <Card key={k.label} animate delay={i * 0.07} className="group hover:-translate-y-1 transition-transform">
            <div className={`inline-flex p-2.5 rounded-xl mb-3 ${k.color} group-hover:scale-110 transition-transform`}>
              <k.icon className="h-5 w-5" />
            </div>
            <p className="text-2xl font-bold text-textPrimary">{k.value}</p>
            <p className="text-xs text-textSecondary mt-1 font-medium">{k.label}</p>
          </Card>
        ))}
      </div>

      {/* Revenue Area Chart */}
      <SectionCard title="Revenue Trend" subtitle="Monthly revenue for the last 6 months" delay={0.2}>
        {revenueData.length > 0 ? (
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => `₹${v}`} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2.5} fill="url(#revenueGrad)" dot={{ fill: '#6366f1', r: 4 }} activeDot={{ r: 6 }} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[240px] flex items-center justify-center text-gray-300 text-sm">
            No revenue data available. Record payments to see the trend.
          </div>
        )}
      </SectionCard>

      {/* Plan & Health Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Membership Plan Bar Chart */}
        <SectionCard title="Members by Plan" subtitle="Enrollment distribution across plans" delay={0.3}>
          {planData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={planData} layout="vertical" barSize={18}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="plan" tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} width={90} />
                <Tooltip formatter={(v) => [`${v} members`, 'Count']} />
                <Bar dataKey="count" fill="#6366f1" radius={[0, 6, 6, 0]}>
                  {planData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-300 text-sm">
              No members enrolled yet.
            </div>
          )}
        </SectionCard>

        {/* Membership Health Donut */}
        <SectionCard title="Membership Health" subtitle="Active vs Expiring vs Expired" delay={0.35}>
          {healthData.length > 0 ? (
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="55%" height={220}>
                <PieChart>
                  <Pie data={healthData} dataKey="value" cx="50%" cy="50%" outerRadius={80} innerRadius={48}>
                    {healthData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, n) => [`${v} members`, n]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-3">
                {healthData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2.5">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                    <div>
                      <p className="text-sm font-semibold text-gray-800">{d.value}</p>
                      <p className="text-xs text-gray-400">{d.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[220px] flex items-center justify-center text-gray-300 text-sm">
              No member data yet.
            </div>
          )}
        </SectionCard>
      </div>

      {/* Summary Table */}
      <SectionCard title="Quick Summary" subtitle="Key metrics at a glance" delay={0.4}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-3 text-xs font-semibold text-textSecondary uppercase tracking-wider">Metric</th>
                <th className="text-right py-3 text-xs font-semibold text-textSecondary uppercase tracking-wider">Value</th>
                <th className="text-right py-3 text-xs font-semibold text-textSecondary uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[
                { metric: 'Total Members', value: stats.totalMembers, status: 'info' },
                { metric: 'Active Members', value: stats.activeMembers, status: 'success' },
                { metric: 'Expired Members', value: stats.expiredMembers, status: stats.expiredMembers > 0 ? 'error' : 'success' },
                { metric: 'Expiring in 7 Days', value: stats.expiringSoon, status: stats.expiringSoon > 0 ? 'warning' : 'success' },
                { metric: 'New Signups (Month)', value: stats.newSignups, status: 'info' },
                { metric: 'Monthly Revenue', value: `₹${stats.monthlyRevenue.toLocaleString()}`, status: 'success' },
              ].map(row => (
                <tr key={row.metric} className="hover:bg-background/80 transition-colors">
                  <td className="py-3.5 text-sm text-textPrimary font-medium">{row.metric}</td>
                  <td className="py-3.5 text-sm font-bold text-textPrimary text-right">{row.value}</td>
                  <td className="py-3.5 text-right">
                    <Badge variant={row.status}>
                      {row.status === 'success' ? '✓ Good' : row.status === 'error' ? '! Needs Action' : row.status === 'warning' ? '⚠ Watch' : '— Info'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

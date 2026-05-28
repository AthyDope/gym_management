import { useEffect, useState } from 'react';
import { Building2, CreditCard, ShieldCheck, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

import { getGymGrowthChart, getPlatformRevenueChart, getPlatformSummary } from '../services/platformApi';
import { Card } from '../components/ui/Card';
import { formatCurrency, formatCompactCurrency } from '../finance/currency';

export default function AdminDashboard() {
  const [summary, setSummary] = useState({
    total_gyms: 0,
    active_gyms: 0,
    expired_gyms: 0,
    monthly_platform_revenue: 0,
    total_platform_members: 0,
  });
  const [revenue, setRevenue] = useState([]);
  const [growth, setGrowth] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        const [summaryData, revenueData, growthData] = await Promise.all([
          getPlatformSummary(),
          getPlatformRevenueChart(),
          getGymGrowthChart(),
        ]);
        setSummary(summaryData);
        setRevenue(revenueData);
        setGrowth(growthData);
      } catch {
        toast.error('Failed to load platform analytics');
      }
    }
    load();
  }, []);

  return (
    <div className="space-y-6 page-fade">
      <div>
        <h1 className="text-3xl font-bold text-textPrimary">Platform Dashboard</h1>
        <p className="text-textSecondary mt-1">SaaS operations, revenue, tenant health, and subscriptions.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5">
        <Metric title="Total Gyms" value={summary.total_gyms} icon={Building2} />
        <Metric title="Active Gyms" value={summary.active_gyms} icon={ShieldCheck} />
        <Metric title="Expired Gyms" value={summary.expired_gyms} icon={ShieldCheck} />
        <Metric title="Monthly Revenue" value={formatCurrency(summary.monthly_platform_revenue)} icon={CreditCard} />
        <Metric title="Platform Members" value={summary.total_platform_members} icon={Users} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card className="h-96">
          <h2 className="text-lg font-semibold text-textPrimary mb-4">Platform Revenue</h2>
          <ResponsiveContainer width="100%" height="85%">
            <LineChart data={revenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={formatCompactCurrency} />
              <Tooltip formatter={(value) => [formatCurrency(value), 'Revenue']} />
              <Line type="monotone" dataKey="revenue" stroke="#4F46E5" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card className="h-96">
          <h2 className="text-lg font-semibold text-textPrimary mb-4">Gym Growth</h2>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={growth}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="gyms" fill="#10B981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function Metric({ title, value, icon: Icon }) {
  return (
    <Card className="flex items-center justify-between">
      <div>
        <p className="text-sm text-textSecondary">{title}</p>
        <p className="text-2xl font-bold text-textPrimary mt-1">{value}</p>
      </div>
      <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
        <Icon size={22} />
      </div>
    </Card>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CreditCard, PauseCircle, PlayCircle, RefreshCw, ShieldX, TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

import {
  getPlatformSubscriptionDetail,
  getPlatformSubscriptions,
  getSubscriptionAnalytics,
  renewPlatformSubscription,
  runSubscriptionExpiryCheck,
  updatePlatformSubscriptionStatus,
} from '../services/platformApi';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { formatCurrency, formatCompactCurrency } from '../finance/currency';

export default function SubscriptionManagement() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selected, setSelected] = useState(null);
  const [renewing, setRenewing] = useState(null);

  const load = async () => {
    try {
      const [items, stats] = await Promise.all([getPlatformSubscriptions(), getSubscriptionAnalytics()]);
      setSubscriptions(items);
      setAnalytics(stats);
    } catch {
      toast.error('Failed to load subscription data');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openDetail = async (gymId) => {
    try {
      setSelected(await getPlatformSubscriptionDetail(gymId));
    } catch {
      toast.error('Could not load billing history');
    }
  };

  const changeStatus = async (gymId, status) => {
    try {
      await updatePlatformSubscriptionStatus(gymId, status, `Super admin set ${status}`);
      toast.success('Access status updated');
      load();
    } catch {
      toast.error('Could not update status');
    }
  };

  const runCheck = async () => {
    try {
      const result = await runSubscriptionExpiryCheck();
      toast.success(`${result.expired_gyms} gyms expired`);
      load();
    } catch {
      toast.error('Expiry check failed');
    }
  };

  const chartData = useMemo(() => analytics?.monthly_revenue || [], [analytics]);

  return (
    <div className="space-y-6 page-fade">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Subscription Management</h1>
          <p className="text-textSecondary mt-1">Billing lifecycle, tenant access control, renewals, and SaaS revenue.</p>
        </div>
        <Button icon={RefreshCw} variant="secondary" onClick={runCheck}>Run Expiry Check</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5">
        <Metric title="MRR" value={formatCurrency(analytics?.monthly_recurring_revenue || 0)} icon={CreditCard} />
        <Metric title="Active" value={analytics?.active_subscriptions || 0} icon={PlayCircle} />
        <Metric title="Blocked" value={analytics?.blocked_gyms || 0} icon={ShieldX} />
        <Metric title="Renewals" value={analytics?.upcoming_renewals || 0} icon={CalendarClock} />
        <Metric title="Churn" value={`${analytics?.churn_rate || 0}%`} icon={TrendingUp} />
      </div>

      <Card className="h-80">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-textPrimary">Monthly SaaS Revenue</h2>
          <span className="text-sm text-textSecondary">Paid subscription payments</span>
        </div>
        <ResponsiveContainer width="100%" height="82%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.24} />
                <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="month" />
            <YAxis tickFormatter={formatCompactCurrency} />
            <Tooltip formatter={(value) => [formatCurrency(value), 'Revenue']} />
            <Area type="monotone" dataKey="revenue" stroke="#4F46E5" strokeWidth={3} fill="url(#revenueFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-background border-b border-border text-textSecondary">
              <tr>
                <th className="px-5 py-4 font-medium">Gym</th>
                <th className="px-5 py-4 font-medium">Plan</th>
                <th className="px-5 py-4 font-medium">Billing</th>
                <th className="px-5 py-4 font-medium">Revenue</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {subscriptions.map((item) => (
                <tr key={item.gym_id} className="hover:bg-background/50">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-textPrimary">{item.gym_name}</p>
                    <p className="text-xs text-textSecondary">{item.subdomain}.gymflow.local</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-semibold">{formatCurrency(item.monthly_price || 0)}</p>
                    <p className="text-xs text-textSecondary">Monthly subscription</p>
                  </td>
                  <td className="px-5 py-4 text-textSecondary">
                    <p>Expires {item.subscription_expiry || '-'}</p>
                    <p className="text-xs">Next bill {item.next_billing_date || '-'}</p>
                  </td>
                  <td className="px-5 py-4 font-semibold">{formatCurrency(item.revenue_generated || 0)}</td>
                  <td className="px-5 py-4">
                    <StatusBadge status={item.gym_status} />
                    {item.warning && <p className="text-xs text-amber-700 mt-1">{item.warning}</p>}
                  </td>
                  <td className="px-5 py-4 text-right space-x-2">
                    <button onClick={() => setRenewing(item)} className="text-xs text-primary hover:underline">Renew</button>
                    <button onClick={() => openDetail(item.gym_id)} className="text-xs text-slate-700 hover:underline">History</button>
                    <button onClick={() => changeStatus(item.gym_id, 'Active')} className="text-xs text-green-700 hover:underline">Activate</button>
                    <button onClick={() => changeStatus(item.gym_id, 'Suspended')} className="text-xs text-orange-700 hover:underline">Suspend</button>
                    <button onClick={() => changeStatus(item.gym_id, 'Expired')} className="text-xs text-red-700 hover:underline">Expire</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {renewing && <RenewModal item={renewing} onClose={() => setRenewing(null)} onDone={load} />}
      {selected && <HistoryModal detail={selected} onClose={() => setSelected(null)} />}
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

function StatusBadge({ status }) {
  const styles = {
    Active: 'bg-green-50 text-green-700 border-green-200',
    Expired: 'bg-red-50 text-red-700 border-red-200',
    Suspended: 'bg-amber-50 text-amber-700 border-amber-200',
    Deactivated: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return <span className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${styles[status] || styles.Deactivated}`}>{status}</span>;
}

function RenewModal({ item, onClose, onDone }) {
  const today = new Date().toISOString().split('T')[0];
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    monthly_price: item.monthly_price || 999,
    payment_method: 'UPI',
    subscription_start: today,
    subscription_expiry: nextMonth.toISOString().split('T')[0],
    transaction_reference: '',
  });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await renewPlatformSubscription(item.gym_id, { ...form, monthly_price: Number(form.monthly_price) });
      toast.success('Subscription renewed');
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Renewal failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Renew ${item.gym_name}`} maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-4 pt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="Monthly Price (INR)" type="number" value={form.monthly_price} onChange={(e) => setForm({ ...form, monthly_price: e.target.value })} required />
          <Input label="Transaction Reference" value={form.transaction_reference} onChange={(e) => setForm({ ...form, transaction_reference: e.target.value })} />
          <Input label="Start Date" type="date" value={form.subscription_start} onChange={(e) => setForm({ ...form, subscription_start: e.target.value })} required />
          <Input label="Expiry Date" type="date" value={form.subscription_expiry} onChange={(e) => setForm({ ...form, subscription_expiry: e.target.value })} required />
        </div>
        <label className="block text-sm font-medium text-textSecondary">Payment Method</label>
        <select className="w-full px-4 py-2.5 border border-border rounded-xl bg-background text-sm" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
          <option>UPI</option>
          <option>Cash</option>
          <option>Card</option>
        </select>
        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Record Payment & Renew</Button>
        </div>
      </form>
    </Modal>
  );
}

function HistoryModal({ detail, onClose }) {
  return (
    <Modal isOpen onClose={onClose} title={`${detail.gym.gym_name} Billing Timeline`} maxWidth="max-w-5xl">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 pt-4">
        <div>
          <h3 className="font-semibold text-textPrimary mb-3">Transaction History</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {detail.payments.map((payment) => (
              <div key={payment.id} className="border border-border rounded-lg p-3">
                <div className="flex justify-between gap-4">
                  <p className="font-semibold">{formatCurrency(payment.amount)}</p>
                  <span className="text-xs text-textSecondary">{payment.payment_status}</span>
                </div>
                <p className="text-xs text-textSecondary mt-1">{payment.payment_method} · {payment.transaction_reference || 'No reference'}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-textPrimary mb-3">Billing History</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {detail.billing_history.map((event) => (
              <div key={event.id} className="border border-border rounded-lg p-3">
                <div className="flex justify-between gap-4">
                  <p className="font-semibold">{event.event_type}</p>
                  <span className="text-xs text-textSecondary">{new Date(event.created_at).toLocaleString()}</span>
                </div>
                <p className="text-xs text-textSecondary mt-1">{event.previous_status || '-'} to {event.new_status || '-'} {event.notes ? `· ${event.notes}` : ''}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

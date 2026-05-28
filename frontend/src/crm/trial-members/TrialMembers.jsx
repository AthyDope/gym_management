import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle, Clock, Search, UserPlus, Users, XCircle } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import toast from 'react-hot-toast';

import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { EmptyTableState, Table, TableWrapper, TBody, Td, Th, THead, Tr } from '../../components/ui/Table';
import {
  convertTrialMember,
  createTrialMember,
  deleteTrialMember,
  getTrialAnalytics,
  getTrialConversionPrefill,
  getTrialMembers,
  markTrialAttendance,
  markTrialExpired,
} from '../../services/api';

const LEAD_SOURCES = ['Instagram', 'Walk-in', 'Google Maps', 'Referral', 'WhatsApp', 'Facebook', 'Banner', 'Other'];
const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#0EA5E9', '#EF4444', '#14B8A6', '#64748B', '#A855F7'];

export default function TrialMembers() {
  const [trials, setTrials] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [leadSource, setLeadSource] = useState('All');
  const [expiryFilter, setExpiryFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = async () => {
    try {
      const [items, stats] = await Promise.all([
        getTrialMembers({ search, statusFilter, leadSource, expiryFilter }),
        getTrialAnalytics(),
      ]);
      setTrials(items);
      setAnalytics(stats);
    } catch {
      toast.error('Failed to load trial CRM');
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, statusFilter, leadSource, expiryFilter]);

  const sourceData = useMemo(() => analytics?.lead_sources || [], [analytics]);

  return (
    <div className="max-w-7xl mx-auto pb-12 space-y-6 page-fade">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Trial Member CRM</h1>
          <p className="text-textSecondary mt-1">Capture free trials, track lead sources, and convert prospects into paid members.</p>
        </div>
        <Button icon={UserPlus} onClick={() => setShowAdd(true)}>Add Trial Member</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5">
        <Metric title="Total Trials" value={analytics?.total_trials || 0} icon={Users} />
        <Metric title="Active Trials" value={analytics?.active_trials || 0} icon={CheckCircle} />
        <Metric title="Expiring Today" value={analytics?.expiring_today || 0} icon={CalendarClock} />
        <Metric title="Enrolled" value={analytics?.enrolled_members || 0} icon={UserPlus} />
        <Metric title="Expired" value={analytics?.expired_trials || 0} icon={XCircle} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Input icon={Search} placeholder="Search name or phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={statusFilter} onChange={setStatusFilter} options={['All', 'Active', 'Expired', 'Enrolled']} />
            <Select value={leadSource} onChange={setLeadSource} options={['All', ...LEAD_SOURCES]} />
            <Select value={expiryFilter} onChange={setExpiryFilter} options={['All', 'Today', 'Next 7 Days', 'Expired']} />
          </div>
        </Card>
        <Card className="h-40">
          <h2 className="text-sm font-semibold text-textPrimary mb-2">Lead Source Mix</h2>
          <ResponsiveContainer width="100%" height="85%">
            <PieChart>
              <Pie data={sourceData} dataKey="count" nameKey="source" innerRadius={34} outerRadius={58}>
                {sourceData.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(value, name) => [`${value} trials`, name]} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <TableWrapper>
        <Table>
          <THead>
            <Th>Lead</Th>
            <Th>Source</Th>
            <Th>Trial</Th>
            <Th>Attendance</Th>
            <Th>Status</Th>
            <Th className="text-right">Actions</Th>
          </THead>
          <TBody>
            {trials.length === 0 ? (
              <EmptyTableState colSpan="6" message="No trial leads found." />
            ) : trials.map((trial) => (
              <Tr key={trial.id} onClick={() => setSelected(trial)}>
                <Td>
                  <p className="font-semibold text-textPrimary">{trial.name}</p>
                  <p className="text-xs text-textSecondary">{trial.phone_number}</p>
                </Td>
                <Td className="text-textSecondary">{trial.lead_source}</Td>
                <Td>
                  <p className="text-textPrimary">{trial.trial_days} day trial</p>
                  <p className="text-xs text-textSecondary">Expires {trial.expiry_date}</p>
                </Td>
                <Td className="text-textSecondary">{trial.attendance_count} visits</Td>
                <Td><StatusBadge status={trial.status} daysLeft={trial.days_left} /></Td>
                <Td className="text-right">
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setSelected(trial); }}>Manage</Button>
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </TableWrapper>

      {showAdd && <AddTrialModal onClose={() => setShowAdd(false)} onSaved={load} />}
      {selected && <TrialDrawer trial={selected} onClose={() => setSelected(null)} onChanged={load} />}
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

function Select({ value, onChange, options }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20">
      {options.map((option) => <option key={option}>{option}</option>)}
    </select>
  );
}

function StatusBadge({ status, daysLeft }) {
  if (status === 'Enrolled') return <Badge variant="success">Enrolled</Badge>;
  if (status === 'Expired') return <Badge variant="error">Expired</Badge>;
  if (daysLeft === 0) return <Badge variant="warning">Expires Today</Badge>;
  return <Badge variant="info">Active · {daysLeft}d left</Badge>;
}

function AddTrialModal({ onClose, onSaved }) {
  const today = new Date().toISOString().split('T')[0];
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone_number: '',
    age: '',
    gender: 'Male',
    lead_source: 'Walk-in',
    trial_days: 1,
    start_date: today,
  });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await createTrialMember({ ...form, age: form.age ? Number(form.age) : null, trial_days: Number(form.trial_days) });
      toast.success('Trial member created');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not create trial');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Add Trial Member" maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-4 pt-2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label="Phone Number" value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} required />
          <Input label="Age" type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} />
          <FieldSelect label="Gender" value={form.gender} onChange={(value) => setForm({ ...form, gender: value })} options={['Male', 'Female', 'Other']} />
          <FieldSelect label="Lead Source" value={form.lead_source} onChange={(value) => setForm({ ...form, lead_source: value })} options={LEAD_SOURCES} />
          <FieldSelect label="Trial Duration" value={String(form.trial_days)} onChange={(value) => setForm({ ...form, trial_days: Number(value) })} options={['1', '2', '3', '4', '5', '6', '7']} suffix=" days" />
          <Input label="Start Date" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} required />
        </div>
        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Create Trial</Button>
        </div>
      </form>
    </Modal>
  );
}

function FieldSelect({ label, value, onChange, options, suffix = '' }) {
  return (
    <label>
      <span className="block text-sm font-medium text-textSecondary mb-1.5">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20">
        {options.map((option) => <option key={option} value={option}>{option}{suffix}</option>)}
      </select>
    </label>
  );
}

function TrialDrawer({ trial, onClose, onChanged }) {
  const [convertOpen, setConvertOpen] = useState(false);

  const action = async (fn, message) => {
    try {
      await fn();
      toast.success(message);
      onChanged();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Action failed');
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={trial.name} maxWidth="max-w-xl">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Info label="Phone" value={trial.phone_number} />
          <Info label="Lead Source" value={trial.lead_source} />
          <Info label="Trial Duration" value={`${trial.trial_days} days`} />
          <Info label="Expiry" value={trial.expiry_date} />
          <Info label="Attendance" value={`${trial.attendance_count} visits`} />
          <Info label="QR Code" value={trial.qr_code || 'Manual only'} />
        </div>

        {trial.status === 'Expired' && !trial.converted_to_member && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-900">Trial has expired. Choose the next CRM action.</p>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" icon={Clock} onClick={() => action(() => markTrialAttendance(trial.id), 'Attendance marked')} disabled={trial.status !== 'Active'}>Mark Attendance</Button>
          <Button variant="secondary" onClick={() => setConvertOpen(true)} disabled={trial.converted_to_member}>Enroll Member</Button>
          <Button variant="danger" onClick={() => action(() => markTrialExpired(trial.id), 'Trial marked expired')} disabled={trial.status === 'Enrolled'}>Mark Expired</Button>
          <Button variant="ghost" onClick={() => action(() => deleteTrialMember(trial.id), 'Trial deleted')}>Delete</Button>
        </div>
      </div>
      {convertOpen && <ConvertModal trial={trial} onClose={() => setConvertOpen(false)} onDone={() => { onChanged(); onClose(); }} />}
    </Modal>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl bg-background border border-border p-3">
      <p className="text-xs text-textSecondary">{label}</p>
      <p className="font-semibold text-textPrimary mt-1 break-words">{value}</p>
    </div>
  );
}

function ConvertModal({ trial, onClose, onDone }) {
  const [loading, setLoading] = useState(false);
  const [prefill, setPrefill] = useState(null);
  const [form, setForm] = useState({
    membership_plan: 'Monthly',
    duration_months: 1,
    payment_method: 'Cash',
    revenue_generated: '',
    email: '',
    address: '',
    emergency_contact: '',
  });

  useEffect(() => {
    getTrialConversionPrefill(trial.id)
      .then((data) => {
        setPrefill(data);
        setForm((current) => ({
          ...current,
          membership_plan: data.suggested_plan || current.membership_plan,
          duration_months: data.suggested_duration_months || current.duration_months,
        }));
      })
      .catch(() => setPrefill(null));
  }, [trial.id]);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await convertTrialMember(trial.id, {
        ...form,
        duration_months: Number(form.duration_months),
        revenue_generated: Number(form.revenue_generated || 0),
      });
      toast.success('Trial enrolled as paid member');
      onDone();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not enroll member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Enroll Trial Member" maxWidth="max-w-lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Info label="Name" value={prefill?.name || trial.name} />
          <Info label="Phone" value={prefill?.phone_number || trial.phone_number} />
          <Info label="Age" value={prefill?.age || 'Not added'} />
          <Info label="Gender" value={prefill?.gender || 'Not added'} />
        </div>
        <Input label="Membership Plan" value={form.membership_plan} onChange={(e) => setForm({ ...form, membership_plan: e.target.value })} />
        <Input label="Duration Months" type="number" value={form.duration_months} onChange={(e) => setForm({ ...form, duration_months: e.target.value })} />
        <FieldSelect label="Payment Method" value={form.payment_method} onChange={(value) => setForm({ ...form, payment_method: value })} options={['Cash', 'UPI', 'Card', 'Bank Transfer']} />
        <Input label="Revenue Generated" type="number" value={form.revenue_generated} onChange={(e) => setForm({ ...form, revenue_generated: e.target.value })} />
        <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input label="Emergency Contact" value={form.emergency_contact} onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })} />
        <div className="flex justify-end gap-3 pt-3">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Enroll</Button>
        </div>
      </form>
    </Modal>
  );
}

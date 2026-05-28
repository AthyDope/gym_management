import { useEffect, useState } from 'react';
import { Building2, Plus, Search } from 'lucide-react';
import toast from 'react-hot-toast';

import { createPlatformGym, getPlatformGyms, updatePlatformGymStatus } from '../services/platformApi';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { formatCurrency } from '../finance/currency';

export default function GymManagement() {
  const [gyms, setGyms] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showCreate, setShowCreate] = useState(false);

  const loadGyms = async () => {
    try {
      setGyms(await getPlatformGyms(search, statusFilter));
    } catch {
      toast.error('Failed to load gyms');
    }
  };

  useEffect(() => {
    loadGyms();
  }, [search, statusFilter]);

  const changeStatus = async (gymId, status) => {
    try {
      await updatePlatformGymStatus(gymId, status);
      toast.success('Gym status updated');
      loadGyms();
    } catch {
      toast.error('Could not update gym');
    }
  };

  return (
    <div className="space-y-6 page-fade">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Gym Management</h1>
          <p className="text-textSecondary mt-1">Create tenants, manage owners, and control SaaS subscriptions.</p>
        </div>
        <Button icon={Plus} onClick={() => setShowCreate(true)}>Create Gym</Button>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <Input icon={Search} placeholder="Search gyms..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select
          className="px-4 py-2.5 border border-border rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 w-full md:w-56"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option>All</option>
          <option>Active</option>
          <option>Deactivated</option>
          <option>Expired</option>
        </select>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-background border-b border-border text-textSecondary">
              <tr>
                <th className="px-5 py-4 font-medium">Gym</th>
                <th className="px-5 py-4 font-medium">Owner</th>
                <th className="px-5 py-4 font-medium">Database</th>
                <th className="px-5 py-4 font-medium">Expiry</th>
                <th className="px-5 py-4 font-medium">Revenue</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {gyms.map((gym) => (
                <tr key={gym.id} className="hover:bg-background/50">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                        {gym.logo ? <img src={gym.logo} alt="" className="w-full h-full object-cover rounded-lg" /> : <Building2 size={18} />}
                      </div>
                      <div>
                        <p className="font-semibold text-textPrimary">{gym.gym_name}</p>
                        <p className="text-xs text-textSecondary">{gym.subdomain}.gymflow.local</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-medium text-textPrimary">{gym.owner_name || '-'}</p>
                    <p className="text-xs text-textSecondary">{gym.owner_email || '-'}</p>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-textSecondary">{gym.db_name}</td>
                  <td className="px-5 py-4 text-textSecondary">{gym.subscription_expiry || '-'}</td>
                  <td className="px-5 py-4 font-semibold">{formatCurrency(gym.revenue_generated || 0)}</td>
                  <td className="px-5 py-4">
                    <span className="px-2.5 py-1 rounded-md bg-background border border-border text-xs">{gym.gym_status}</span>
                  </td>
                  <td className="px-5 py-4 text-right space-x-2">
                    <button onClick={() => changeStatus(gym.id, 'Active')} className="text-xs text-green-700 hover:underline">Activate</button>
                    <button onClick={() => changeStatus(gym.id, 'Deactivated')} className="text-xs text-orange-700 hover:underline">Deactivate</button>
                    <button onClick={() => changeStatus(gym.id, 'Expired')} className="text-xs text-red-700 hover:underline">Expire</button>
                  </td>
                </tr>
              ))}
              {gyms.length === 0 && (
                <tr>
                  <td colSpan="7" className="px-5 py-10 text-center text-textSecondary">No gyms found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {showCreate && <CreateGymModal onClose={() => setShowCreate(false)} onCreated={loadGyms} />}
    </div>
  );
}

function CreateGymModal({ onClose, onCreated }) {
  const today = new Date().toISOString().split('T')[0];
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);

  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    gym_name: '',
    owner_name: '',
    owner_email: '',
    owner_password: 'owner123',
    owner_phone: '',
    monthly_price: 999,
    payment_method: 'UPI',
    subscription_start: today,
    subscription_expiry: nextMonth.toISOString().split('T')[0],
    logo: '',
  });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await createPlatformGym({ ...form, monthly_price: Number(form.monthly_price) });
      toast.success('Gym created and tenant provisioned');
      onCreated();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create gym');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Create Gym Tenant" size="lg">
      <form onSubmit={submit} className="space-y-4 pt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="Gym Name" value={form.gym_name} onChange={(e) => setForm({ ...form, gym_name: e.target.value })} required />
          <Input label="Owner Name" value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} required />
          <Input label="Owner Email" type="email" value={form.owner_email} onChange={(e) => setForm({ ...form, owner_email: e.target.value })} required />
          <Input label="Owner Phone" value={form.owner_phone} onChange={(e) => setForm({ ...form, owner_phone: e.target.value })} />
          <Input label="Owner Password" value={form.owner_password} onChange={(e) => setForm({ ...form, owner_password: e.target.value })} required />
          <Input label="Monthly Price (INR)" type="number" value={form.monthly_price} onChange={(e) => setForm({ ...form, monthly_price: e.target.value })} required />
          <Input label="Start Date" type="date" value={form.subscription_start} onChange={(e) => setForm({ ...form, subscription_start: e.target.value })} required />
          <Input label="Expiry Date" type="date" value={form.subscription_expiry} onChange={(e) => setForm({ ...form, subscription_expiry: e.target.value })} required />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1.5 text-textSecondary">Payment Method</label>
          <select
            className="w-full px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20"
            value={form.payment_method}
            onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
          >
            <option>UPI</option>
            <option>Cash</option>
            <option>Card</option>
          </select>
        </div>
        <Input label="Logo URL" value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} />
        <div className="flex justify-end gap-3 pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Create Tenant</Button>
        </div>
      </form>
    </Modal>
  );
}

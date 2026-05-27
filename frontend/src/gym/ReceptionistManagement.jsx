import { useEffect, useState } from 'react';
import { Plus, UserCog } from 'lucide-react';
import toast from 'react-hot-toast';

import { createReceptionist, getReceptionists, resetReceptionistPassword, updateReceptionistStatus } from '../services/platformApi';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';

export default function ReceptionistManagement() {
  const [rows, setRows] = useState([]);
  const [showCreate, setShowCreate] = useState(false);

  const load = async () => {
    try {
      setRows(await getReceptionists());
    } catch {
      toast.error('Failed to load receptionist accounts');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeStatus = async (id, status) => {
    try {
      await updateReceptionistStatus(id, status);
      toast.success('Receptionist updated');
      load();
    } catch {
      toast.error('Could not update receptionist');
    }
  };

  const resetPassword = async (id) => {
    const newPassword = window.prompt('Enter new password with at least 8 characters, letters, and numbers');
    if (!newPassword) return;
    try {
      await resetReceptionistPassword(id, newPassword);
      toast.success('Password reset');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not reset password');
    }
  };

  return (
    <div className="space-y-6 page-fade">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Receptionist Accounts</h1>
          <p className="text-textSecondary mt-1">Create, suspend, and reset staff access for this gym only.</p>
        </div>
        <Button icon={Plus} onClick={() => setShowCreate(true)}>Create Receptionist</Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-background border-b border-border text-textSecondary">
              <tr>
                <th className="px-5 py-4 font-medium">Receptionist</th>
                <th className="px-5 py-4 font-medium">Permissions</th>
                <th className="px-5 py-4 font-medium">Status</th>
                <th className="px-5 py-4 font-medium">Last Login</th>
                <th className="px-5 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                        <UserCog size={18} />
                      </div>
                      <div>
                        <p className="font-semibold text-textPrimary">{row.receptionist_name}</p>
                        <p className="text-xs text-textSecondary">{row.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-textSecondary">{row.permissions}</td>
                  <td className="px-5 py-4">
                    <span className="px-2.5 py-1 rounded-md bg-background border border-border text-xs">{row.account_status}</span>
                  </td>
                  <td className="px-5 py-4 text-textSecondary">{row.last_login ? new Date(row.last_login).toLocaleString() : '-'}</td>
                  <td className="px-5 py-4 text-right space-x-2">
                    <button onClick={() => changeStatus(row.id, 'Active')} className="text-xs text-green-700 hover:underline">Activate</button>
                    <button onClick={() => changeStatus(row.id, 'Suspended')} className="text-xs text-orange-700 hover:underline">Suspend</button>
                    <button onClick={() => resetPassword(row.id)} className="text-xs text-primary hover:underline">Reset Password</button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-textSecondary">No receptionist accounts yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {showCreate && <CreateReceptionistModal onClose={() => setShowCreate(false)} onCreated={load} />}
    </div>
  );
}

function CreateReceptionistModal({ onClose, onCreated }) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    receptionist_name: '',
    email: '',
    password: '',
    phone_number: '',
    permissions: 'members:write,attendance:write,payments:write',
  });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await createReceptionist(form);
      toast.success('Receptionist created');
      onCreated();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create receptionist');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Create Receptionist" size="md">
      <form onSubmit={submit} className="space-y-4 pt-4">
        <Input label="Name" value={form.receptionist_name} onChange={(e) => setForm({ ...form, receptionist_name: e.target.value })} required />
        <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <Input label="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        <Input label="Phone" value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
        <Input label="Permissions" value={form.permissions} onChange={(e) => setForm({ ...form, permissions: e.target.value })} />
        <div className="flex justify-end gap-3 pt-4">
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Create Account</Button>
        </div>
      </form>
    </Modal>
  );
}

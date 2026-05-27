import React, { useState, useEffect } from 'react';
import { getMembers } from '../../services/api';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

export default function PaymentForm({ onClose, onSubmit }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    member_id: '',
    amount: '',
    payment_method: 'Card',
    payment_status: 'Paid',
    package_name: '',
    notes: '',
    payment_date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchMembers();
  }, []);

  const fetchMembers = async () => {
    const data = await getMembers();
    setMembers(data);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(formData);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="Record Payment" size="md">
      <form onSubmit={handleSubmit} className="space-y-4 pt-4">
        <div>
          <label className="block text-sm font-medium mb-1.5 text-textSecondary">Select Member *</label>
          <select
            required
            className="w-full px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            value={formData.member_id}
            onChange={(e) => setFormData({ ...formData, member_id: parseInt(e.target.value) })}
          >
            <option value="">Choose a member...</option>
            {members.map(m => (
              <option key={m.id} value={m.id}>{m.full_name} ({m.member_id})</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Amount ($) *"
            required
            type="number"
            step="0.01"
            value={formData.amount}
            onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) })}
          />
          <Input
            label="Date *"
            required
            type="date"
            value={formData.payment_date}
            onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5 text-textSecondary">Method</label>
            <select
              className="w-full px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              value={formData.payment_method}
              onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })}
            >
              <option>Card</option>
              <option>Cash</option>
              <option>UPI</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5 text-textSecondary">Status</label>
            <select
              className="w-full px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              value={formData.payment_status}
              onChange={(e) => setFormData({ ...formData, payment_status: e.target.value })}
            >
              <option>Paid</option>
              <option>Pending</option>
            </select>
          </div>
        </div>

        <Input
          label="Package Name"
          placeholder="e.g. Pro Membership (Monthly)"
          value={formData.package_name}
          onChange={(e) => setFormData({ ...formData, package_name: e.target.value })}
        />

        <div>
          <label className="block text-sm font-medium mb-1.5 text-textSecondary">Notes</label>
          <textarea
            className="w-full px-4 py-2.5 border border-border rounded-xl bg-background text-sm resize-none outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            rows="2"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          />
        </div>

        <div className="pt-4 flex justify-end gap-3">
          <Button variant="ghost" type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>Save Payment</Button>
        </div>
      </form>
    </Modal>
  );
}

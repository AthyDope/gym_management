import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';

import { requestPasswordReset } from '../services/platformApi';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: '', subdomain: '' });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await requestPasswordReset(form);
      toast.success(response.message);
    } catch {
      toast.error('Could not request password reset');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-card border border-border rounded-xl shadow-soft p-8">
        <h1 className="text-2xl font-bold text-textPrimary">Reset Password</h1>
        <p className="text-sm text-textSecondary mt-2 mb-6">Enter your account email. Tenant users should include their gym subdomain.</p>
        <form onSubmit={submit} className="space-y-4">
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <Input label="Gym Subdomain" value={form.subdomain} onChange={(e) => setForm({ ...form, subdomain: e.target.value })} />
          <Button type="submit" loading={loading} className="w-full justify-center">Request Reset</Button>
        </form>
        <Link to="/login" className="block text-xs text-textSecondary hover:text-primary mt-5">Back to login</Link>
      </div>
    </div>
  );
}

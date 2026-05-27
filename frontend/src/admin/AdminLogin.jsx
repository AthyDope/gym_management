import { useState } from 'react';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';

import { superAdminLogin } from '../services/platformApi';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ email: 'admin@gymflow.com', password: 'admin123' });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const data = await superAdminLogin(form);
      setSession(data);
      toast.success('Welcome back');
      navigate('/admin');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-card border border-border rounded-xl shadow-soft overflow-hidden">
        <div className="p-8 border-b border-border">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-5">
            <Lock size={24} />
          </div>
          <h1 className="text-2xl font-bold text-textPrimary">Super Admin Login</h1>
          <p className="text-sm text-textSecondary mt-2">Manage gyms, subscriptions, and platform revenue.</p>
        </div>
        <form onSubmit={submit} className="p-8 space-y-4">
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <Input
            label="Password"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <Button type="submit" loading={loading} className="w-full justify-center">
            Sign In
          </Button>
        </form>
      </div>
    </div>
  );
}

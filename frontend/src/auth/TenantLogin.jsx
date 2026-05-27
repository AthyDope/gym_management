import { useState } from 'react';
import { Building2, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';

import { gymOwnerLogin, receptionistLogin } from '../services/platformApi';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useTenant } from '../tenant/TenantContext';

export default function TenantLogin({ mode = 'owner' }) {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const { subdomain, setSubdomain, tenantConfig } = useTenant();
  const isReceptionist = mode === 'receptionist';
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ subdomain: subdomain || '', email: '', password: '' });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const login = isReceptionist ? receptionistLogin : gymOwnerLogin;
      const data = await login(form);
      setSubdomain(form.subdomain);
      setSession(data);
      toast.success('Signed in successfully');
      navigate('/');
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
            {isReceptionist ? <Lock size={24} /> : <Building2 size={24} />}
          </div>
          <h1 className="text-2xl font-bold text-textPrimary">
            {isReceptionist ? 'Receptionist Login' : 'Gym Owner Login'}
          </h1>
          <p className="text-sm text-textSecondary mt-2">
            {tenantConfig?.gym_name ? `Sign in to ${tenantConfig.gym_name}.` : 'Sign in to your gym workspace.'}
          </p>
        </div>
        <form onSubmit={submit} className="p-8 space-y-4">
          <Input label="Gym Subdomain" placeholder="goldsgym" value={form.subdomain} onChange={(e) => setForm({ ...form, subdomain: e.target.value })} required />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <Input label="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <Button type="submit" loading={loading} className="w-full justify-center">Sign In</Button>
          <div className="flex justify-between text-xs text-textSecondary">
            <Link to="/forgot-password" className="hover:text-primary">Forgot password?</Link>
            <Link to={isReceptionist ? '/login' : '/receptionist/login'} className="hover:text-primary">
              {isReceptionist ? 'Owner login' : 'Receptionist login'}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { ImageUp, Palette, ReceiptText, Save, Upload } from 'lucide-react';
import toast from 'react-hot-toast';

import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { getMyBranding, updateMyBranding, uploadBrandAsset } from '../services/platformApi';
import { useTenant } from '../tenant/TenantContext';

export default function BrandingSettings() {
  const { refreshTenantConfig } = useTenant();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    gym_name: '',
    primary_color: '#4F46E5',
    secondary_color: '#10B981',
    invoice_footer: '',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    date_format: 'DD/MM/YYYY',
    dashboard_preferences: '{}',
    custom_domain: '',
    logo: '',
    favicon: '',
  });

  useEffect(() => {
    getMyBranding()
      .then((data) => setForm((current) => ({ ...current, ...data, custom_domain: data.custom_domain || '' })))
      .catch(() => toast.error('Could not load branding settings'))
      .finally(() => setLoading(false));
  }, []);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const upload = async (assetType, file) => {
    if (!file) return;
    try {
      const result = await uploadBrandAsset(assetType, file);
      update(assetType === 'logo' ? 'logo' : 'favicon', result.url);
      await refreshTenantConfig();
      toast.success(`${assetType === 'logo' ? 'Logo' : 'Favicon'} uploaded`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Upload failed');
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await updateMyBranding({
        gym_name: form.gym_name,
        primary_color: form.primary_color,
        secondary_color: form.secondary_color,
        invoice_footer: form.invoice_footer,
        timezone: form.timezone,
        currency: form.currency,
        date_format: form.date_format,
        dashboard_preferences: form.dashboard_preferences,
        custom_domain: form.custom_domain,
      });
      await refreshTenantConfig();
      toast.success('Branding updated');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Could not save branding');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-sm text-textSecondary">Loading branding settings...</div>;
  }

  return (
    <form onSubmit={submit} className="max-w-7xl mx-auto pb-12 space-y-6 page-fade">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-textPrimary">Branding & Portal Settings</h1>
          <p className="text-textSecondary mt-1">Customize your tenant portal, invoices, favicon, and ERP theme.</p>
        </div>
        <Button type="submit" icon={Save} loading={saving}>Save Branding</Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 space-y-6">
          <SectionTitle icon={ImageUp} title="Identity" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Gym Name" value={form.gym_name} onChange={(e) => update('gym_name', e.target.value)} required />
            <Input label="Custom Domain" placeholder="portal.yourgym.com" value={form.custom_domain} onChange={(e) => update('custom_domain', e.target.value)} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <UploadBox label="Logo" preview={form.logo} onChange={(file) => upload('logo', file)} />
            <UploadBox label="Favicon" preview={form.favicon} onChange={(file) => upload('favicon', file)} />
          </div>

          <SectionTitle icon={Palette} title="Theme" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ColorInput label="Primary Color" value={form.primary_color} onChange={(value) => update('primary_color', value)} />
            <ColorInput label="Secondary Color" value={form.secondary_color} onChange={(value) => update('secondary_color', value)} />
          </div>

          <SectionTitle icon={ReceiptText} title="Invoice & Locale" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label="Timezone" value={form.timezone} onChange={(e) => update('timezone', e.target.value)} />
            <Input label="Currency" value={form.currency} onChange={(e) => update('currency', e.target.value.toUpperCase())} />
            <Input label="Date Format" value={form.date_format} onChange={(e) => update('date_format', e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium text-textSecondary mb-1.5">Invoice Footer</label>
            <textarea
              value={form.invoice_footer || ''}
              onChange={(e) => update('invoice_footer', e.target.value)}
              className="w-full min-h-28 px-4 py-3 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-textPrimary">Theme Preview</h2>
          <p className="text-sm text-textSecondary mt-1">This is how your tenant ERP shell will feel.</p>
          <div className="mt-6 border border-border rounded-xl overflow-hidden">
            <div className="p-4 text-white" style={{ backgroundColor: form.primary_color }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white/20 overflow-hidden flex items-center justify-center">
                  {form.logo ? <img src={form.logo} alt="" className="w-full h-full object-cover" /> : <Upload size={18} />}
                </div>
                <div>
                  <p className="font-semibold">{form.gym_name || 'Your Gym'}</p>
                  <p className="text-xs text-white/75">Management Suite</p>
                </div>
              </div>
            </div>
            <div className="p-4 bg-white space-y-3">
              <div className="h-3 w-32 rounded-full" style={{ backgroundColor: form.primary_color }} />
              <div className="h-3 w-44 rounded-full bg-slate-200" />
              <div className="h-20 rounded-lg border border-border bg-slate-50 p-3">
                <div className="h-2 w-24 rounded-full" style={{ backgroundColor: form.secondary_color }} />
                <div className="h-2 w-36 rounded-full bg-slate-200 mt-3" />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </form>
  );
}

function SectionTitle({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2 pt-2 first:pt-0">
      <Icon size={18} className="text-primary" />
      <h2 className="text-lg font-semibold text-textPrimary">{title}</h2>
    </div>
  );
}

function ColorInput({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-textSecondary mb-1.5">{label}</span>
      <div className="flex items-center gap-3">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="w-12 h-10 rounded-lg border border-border bg-white" />
        <input value={value} onChange={(e) => onChange(e.target.value)} className="flex-1 px-4 py-2.5 border border-border rounded-xl bg-background text-sm outline-none focus:ring-2 focus:ring-primary/20" />
      </div>
    </label>
  );
}

function UploadBox({ label, preview, onChange }) {
  return (
    <label className="block border border-dashed border-border rounded-xl p-4 hover:border-primary transition cursor-pointer">
      <span className="text-sm font-medium text-textSecondary">{label}</span>
      <div className="mt-3 flex items-center gap-3">
        <div className="w-14 h-14 rounded-xl bg-background border border-border overflow-hidden flex items-center justify-center text-textSecondary">
          {preview ? <img src={preview} alt="" className="w-full h-full object-cover" /> : <Upload size={18} />}
        </div>
        <div>
          <p className="text-sm font-semibold text-textPrimary">Upload {label}</p>
          <p className="text-xs text-textSecondary">PNG, JPG, WEBP, ICO. Max 2MB.</p>
        </div>
      </div>
      <input type="file" accept="image/png,image/jpeg,image/webp,image/x-icon" className="hidden" onChange={(e) => onChange(e.target.files?.[0])} />
    </label>
  );
}

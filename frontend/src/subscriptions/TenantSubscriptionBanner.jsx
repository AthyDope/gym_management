import { useEffect, useState } from 'react';
import { AlertTriangle, ShieldX } from 'lucide-react';

import { getMySubscription } from '../services/api';

export default function TenantSubscriptionBanner() {
  const [warning, setWarning] = useState(null);
  const [expiredMessage, setExpiredMessage] = useState('');

  useEffect(() => {
    let mounted = true;
    getMySubscription()
      .then((data) => {
        if (mounted && data?.warning) setWarning(data);
      })
      .catch(() => {});

    const onExpired = (event) => {
      setExpiredMessage(event.detail || 'Subscription Expired. Contact Administrator.');
    };
    window.addEventListener('gymflow:subscription-expired', onExpired);
    return () => {
      mounted = false;
      window.removeEventListener('gymflow:subscription-expired', onExpired);
    };
  }, []);

  if (expiredMessage) {
    return (
      <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 flex items-center gap-3">
        <ShieldX size={18} />
        <span className="text-sm font-semibold">{expiredMessage}</span>
      </div>
    );
  }

  if (!warning) return null;

  return (
    <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 flex items-center gap-3">
      <AlertTriangle size={18} />
      <span className="text-sm font-medium">
        {warning.warning}. Please renew before {warning.subscription_expiry}.
      </span>
    </div>
  );
}

import { createContext, useContext, useEffect, useMemo, useState } from 'react';

import { getTenantConfig } from '../services/platformApi';
import { detectTenantSubdomain } from './subdomain';
import { applyTenantTheme, resetTenantTheme } from '../themes/themeEngine';

const TenantContext = createContext(null);

export function TenantProvider({ children }) {
  const [subdomain, setSubdomain] = useState(() => detectTenantSubdomain());
  const [tenantConfig, setTenantConfig] = useState(null);
  const [loading, setLoading] = useState(Boolean(subdomain));

  useEffect(() => {
    if (!subdomain) {
      resetTenantTheme();
      return;
    }
    localStorage.setItem('lastTenantSubdomain', subdomain);
    setLoading(true);
    getTenantConfig(subdomain)
      .then((config) => {
        setTenantConfig(config);
        applyTenantTheme(config);
      })
      .catch(() => {
        setTenantConfig(null);
        resetTenantTheme();
      })
      .finally(() => setLoading(false));
  }, [subdomain]);

  const refreshTenantConfig = async () => {
    if (!subdomain) return null;
    const config = await getTenantConfig(subdomain);
    setTenantConfig(config);
    applyTenantTheme(config);
    return config;
  };

  const value = useMemo(() => ({
    subdomain,
    setSubdomain,
    tenantConfig,
    refreshTenantConfig,
    loading,
  }), [subdomain, tenantConfig, loading]);

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const context = useContext(TenantContext);
  if (!context) {
    throw new Error('useTenant must be used inside TenantProvider');
  }
  return context;
}

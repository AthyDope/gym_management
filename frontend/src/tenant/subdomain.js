const RESERVED = new Set(['localhost', '127', 'www', 'admin', 'api']);

export function detectTenantSubdomain(hostname = window.location.hostname) {
  const parts = hostname.split('.');
  if (hostname === 'localhost' || hostname.startsWith('127.') || parts.length < 3) {
    return localStorage.getItem('lastTenantSubdomain') || '';
  }
  const subdomain = parts[0].toLowerCase();
  return RESERVED.has(subdomain) ? '' : subdomain;
}

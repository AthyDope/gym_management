const DEFAULTS = {
  primary: '#4F46E5',
  primaryHover: '#4338CA',
  secondary: '#10B981',
  title: import.meta.env.VITE_PLATFORM_NAME || 'GymFlow',
};

function darker(hex) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return DEFAULTS.primaryHover;
  const value = hex.slice(1).match(/.{2}/g).map((part) => Math.max(0, parseInt(part, 16) - 18));
  return `#${value.map((num) => num.toString(16).padStart(2, '0')).join('')}`;
}

function setFavicon(href) {
  if (!href) return;
  let link = document.querySelector("link[rel='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function applyTenantTheme(config) {
  const root = document.documentElement;
  const primary = config?.primary_color || config?.theme_primary || DEFAULTS.primary;
  const secondary = config?.secondary_color || config?.theme_accent || DEFAULTS.secondary;
  root.style.setProperty('--color-primary', primary);
  root.style.setProperty('--color-primaryHover', darker(primary));
  root.style.setProperty('--color-success', secondary);
  document.title = config?.portal_title || (config?.gym_name ? `${config.gym_name} Portal` : DEFAULTS.title);
  setFavicon(config?.favicon);
}

export function resetTenantTheme() {
  const root = document.documentElement;
  root.style.setProperty('--color-primary', DEFAULTS.primary);
  root.style.setProperty('--color-primaryHover', DEFAULTS.primaryHover);
  root.style.setProperty('--color-success', DEFAULTS.secondary);
  document.title = DEFAULTS.title;
}

import { currencyConfig } from '../../config/currency';

export function formatIndianNumber(value, options = {}) {
  const number = Number(value || 0);
  return new Intl.NumberFormat(currencyConfig.locale, {
    maximumFractionDigits: options.maximumFractionDigits ?? 2,
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
  }).format(number);
}

export function formatCurrency(value, options = {}) {
  const number = Number(value || 0);
  return new Intl.NumberFormat(currencyConfig.locale, {
    style: 'currency',
    currency: currencyConfig.code,
    maximumFractionDigits: options.maximumFractionDigits ?? currencyConfig.maximumFractionDigits,
    minimumFractionDigits: options.minimumFractionDigits ?? currencyConfig.minimumFractionDigits,
  }).format(number);
}

export function formatCompactCurrency(value) {
  const number = Number(value || 0);
  const abs = Math.abs(number);
  if (abs >= 10000000) return `${currencyConfig.symbol}${formatIndianNumber(number / 10000000, { maximumFractionDigits: 1 })}Cr`;
  if (abs >= 100000) return `${currencyConfig.symbol}${formatIndianNumber(number / 100000, { maximumFractionDigits: 1 })}L`;
  if (abs >= 1000) return `${currencyConfig.symbol}${formatIndianNumber(number / 1000, { maximumFractionDigits: 1 })}K`;
  return formatCurrency(number, { maximumFractionDigits: 0 });
}

export function formatCurrencyLabel(label) {
  return `${label} (${currencyConfig.code})`;
}

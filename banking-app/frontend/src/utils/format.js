export const fmtCurrency = (val, currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2 }).format(val ?? 0);

export const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

export const fmtDateTime = (d) =>
  new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export const txBadge = (type) => ({
  deposit:    'badge-success',
  withdrawal: 'badge-warning',
  transfer:   'badge-info',
  fee:        'badge-danger',
}[type] || 'badge-neutral');

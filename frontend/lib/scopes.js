// Shared scope metadata (GHG Protocol) and number formatting.

export const SCOPES = ['scope_1', 'scope_2', 'scope_3'];

export const SCOPE_INFO = {
  scope_1: {
    label: 'Scope 1',
    title: 'Direct emissions',
    color: '#0b6e4f',
    short: 'Direct: fuel, fleet, refrigerants',
    description:
      'Greenhouse gases released directly from sources the university owns or controls — fuel burned on campus, ' +
      'the university vehicle fleet, and refrigerant gases leaking from cooling equipment.',
    includes: [
      { name: 'Stationary combustion', detail: 'Natural gas boilers, diesel generator (DG) sets' },
      { name: 'Mobile combustion', detail: 'Diesel and petrol used by university-owned vehicles' },
      { name: 'Fugitive emissions', detail: 'Refrigerant leakage / recharge in HVAC, chillers, lab freezers' },
    ],
  },
  scope_2: {
    label: 'Scope 2',
    title: 'Purchased energy',
    color: '#1fb278',
    short: 'Purchased electricity & heat',
    description:
      'Indirect emissions from electricity and heat the university buys. Grid electricity is converted with the ' +
      'CEA India grid emission factor; on-site solar and renewable energy certificates (RECs) lower this scope.',
    includes: [
      { name: 'Purchased electricity', detail: 'Grid electricity, location-based (CEA grid factor)' },
      { name: 'Purchased heat / steam', detail: 'District heating, if connected' },
      { name: 'On-site renewables', detail: 'Solar generation and self-consumption (zero emissions)' },
      { name: 'RECs & PPAs', detail: 'Renewable energy certificates purchased' },
    ],
  },
  scope_3: {
    label: 'Scope 3',
    title: 'Value chain',
    color: '#9db3a6',
    short: 'Value chain: travel, waste, procurement',
    description:
      'All other indirect emissions caused by university activity but from sources it does not own — goods it buys, ' +
      'waste it sends away, business travel, and how staff and students commute.',
    includes: [
      { name: 'Cat 1 · Purchased goods', detail: 'Procurement spend (spend-based factor)' },
      { name: 'Cat 5 · Waste', detail: 'Waste sent to landfill, recycled or composted' },
      { name: 'Cat 6 · Business travel', detail: 'Air, rail and taxi travel' },
      { name: 'Cat 7 · Commuting', detail: 'Staff and student commuting, study-abroad travel' },
    ],
  },
};

export const isScope = (s) => SCOPES.includes(s);

export const fmt = (n, digits = 1) =>
  n === undefined || n === null || Number.isNaN(n)
    ? '—'
    : Number(n).toLocaleString('en-IN', { maximumFractionDigits: digits });

export const fmtTonnes = (n, digits = 2) => {
  if (n === undefined || n === null || Number.isNaN(n)) return '—';
  const value = Number(n);
  if (value !== 0 && Math.abs(value) < 0.01) return '<0.01';
  return value.toLocaleString('en-IN', { maximumFractionDigits: digits });
};

/** "diesel_backup_generators" -> "Diesel backup generators" */
export const prettyKey = (k = '') => {
  const s = k.replaceAll('_', ' ').replace(/\b(kwh|mwh|km|inr)\b/gi, (m) => m.toUpperCase());
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** "2026-06" -> "Jun 2026" */
export const monthLabel = (p, withYear = false) =>
  new Date(`${p}-01T00:00:00`).toLocaleString('en-IN', withYear ? { month: 'short', year: 'numeric' } : { month: 'short' });

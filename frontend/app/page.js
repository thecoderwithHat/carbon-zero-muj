'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useApiData } from '@/lib/useApiData';
import Link from 'next/link';
import { currentFiscalYear, fiscalYearOptions, SCOPE_LABELS } from '@/lib/fiscal';
import { SCOPES, SCOPE_INFO, fmt, fmtTonnes } from '@/lib/scopes';

const SCOPE_COLORS = Object.fromEntries(SCOPES.map((s) => [s, SCOPE_INFO[s].color]));
// Official UN SDG colours, used only to identify a goal.
const SDG_COLORS = {
  1: '#E5243B', 2: '#DDA63A', 3: '#4C9F38', 4: '#C5192D', 5: '#FF3A21', 6: '#26BDE2', 7: '#FCC30B',
  8: '#A21942', 9: '#FD6925', 10: '#DD1367', 11: '#FD9D24', 12: '#BF8B2E', 13: '#3F7E44', 14: '#0A97D9',
  15: '#56C02B', 16: '#00689D', 17: '#19486A',
};

export default function DashboardPage() {
  const [fy, setFy] = useState(currentFiscalYear());
  const q = `?fy=${encodeURIComponent(fy)}`;
  const { data, error, loading } = useApiData(
    () =>
      Promise.all([
        apiFetch(`/dashboard/summary${q}`),
        apiFetch(`/dashboard/trends${q}`),
        apiFetch(`/dashboard/sdg${q}`),
      ]),
    `dashboard${q}`
  );
  const summary = data?.[0] ?? null;
  const trends = data?.[1]?.trends || [];
  const sdg = data?.[2]?.sdgScores || [];

  // Backend sends one row per (month, scope); regroup into one row per month.
  const byMonth = {};
  for (const t of trends) {
    byMonth[t.reportingPeriod] ??= {};
    byMonth[t.reportingPeriod][t.scope] = t.tonnesCo2e;
  }
  const months = fiscalMonths(fy).map((m) => ({ month: m, ...byMonth[m], hasData: Boolean(byMonth[m]) }));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Campus Net-Zero Progress</h1>
          <p className="page-sub">Target: carbon neutral by {summary?.netZeroTargetYear ?? 2040} · GHG Protocol Scope 1, 2 &amp; 3</p>
        </div>
        <label className="field">
          <span>Fiscal year</span>
          <select className="input" value={fy} onChange={(e) => setFy(e.target.value)}>
            {fiscalYearOptions().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>

      {error && <div className="alert">{error}</div>}
      {loading && !data && <div className="loading">Loading dashboard…</div>}

      {summary && (
        <>
          <div className="grid grid-hero">
            <ReductionCard summary={summary} />
            <div className="card">
              <div className="card-head">
                <div className="card-title">Monthly emissions by scope</div>
                <Legend />
              </div>
              <MonthlyChart months={months} />
            </div>
          </div>

          <h2 className="section-title">
            Key metrics <span className="mono-label">{summary.fiscalYear} · year to date</span>
          </h2>
          <div className="grid grid-kpi">
            {Object.entries(summary.scopeBreakdownTonnes || {}).map(([scope, t]) => (
              <Kpi key={scope} label={`${SCOPE_LABELS[scope]} emissions`} value={fmtTonnes(t)} unit="tCO₂e"
                foot={SCOPE_INFO[scope]?.short} href={`/scopes/${scope}?fy=${encodeURIComponent(fy)}`} />
            ))}
            <Kpi label="Renewable energy share" value={fmt(summary.renewableSharePct)} unit="%"
              foot="Solar + RECs ÷ total electricity" />
          </div>

          {/*
          <h2 className="section-title">
            Not tracked yet <span className="mono-label">no data source in the backend</span>
          </h2>
          <div className="grid grid-kpi">
            {['Energy intensity', 'Water recycled', 'Waste diverted from landfill', 'Green cover', 'EV & sustainable mobility'].map((l) => (
              <Kpi key={l} label={l} value="—" foot="Awaiting data" none />
            ))}
          </div>
          */}

          <h2 className="section-title">
            SDG scores <span className="mono-label">UN Sustainable Development Goals</span>
          </h2>
          <SdgCard sdg={sdg} />
        </>
      )}

      <div className="footer-note">Manipal University Jaipur · Office of Sustainability · Live data from the Carbon 0 API</div>
    </div>
  );
}

function ReductionCard({ summary }) {
  const pct = Math.max(0, Math.min(100, summary.reductionVsBaselinePct ?? 0));
  const r = 52;
  const c = 2 * Math.PI * r;
  const scopes = summary.scopeBreakdownTonnes || {};
  const total = summary.totalEmissionsTonnes || 0;

  return (
    <div className="card dark" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="mono-label">Emissions reduction vs 2019</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
        <svg width="128" height="128" viewBox="0 0 128 128">
          <circle cx="64" cy="64" r={r} stroke="#1e3428" strokeWidth="10" fill="none" />
          <circle cx="64" cy="64" r={r} stroke="#1fb278" strokeWidth="10" fill="none" strokeLinecap="round"
            strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 64 64)" />
          <text x="64" y="66" textAnchor="middle" fill="#fff" style={{ font: '600 24px var(--font-head)' }}>
            {Math.round(pct)}%
          </text>
          <text x="64" y="84" textAnchor="middle" fill="#8fa79a" style={{ font: '9px var(--font-mono)', letterSpacing: '0.15em' }}>
            REDUCED
          </text>
        </svg>
        <div>
          <div className="mono" style={{ fontSize: 26, whiteSpace: 'nowrap' }}>
            {fmtTonnes(total)}<span style={{ fontSize: 13, color: '#8fa79a' }}> t</span>
          </div>
          <div style={{ fontSize: 12, color: '#cfdad3' }}>tCO₂e this fiscal year</div>
          <div style={{ fontSize: 12, color: '#8fa79a', marginTop: 8 }}>Baseline 2019 · {fmt(summary.baseline2019Tonnes, 0)} t</div>
        </div>
      </div>
      <div className="grid" style={{ gap: 14 }}>
        {Object.entries(scopes).map(([scope, t]) => (
          <div key={scope}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span>{SCOPE_LABELS[scope]}</span>
              <span className="mono">{fmtTonnes(t)} t</span>
            </div>
            <div className="bar"><span style={{ width: `${total ? (t / total) * 100 : 0}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div style={{ display: 'flex', gap: 14 }}>
      {Object.entries(SCOPE_COLORS).map(([s, color]) => (
        <span key={s} className="mono" style={{ fontSize: 11, color: 'var(--ink-2)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: color }} />{SCOPE_LABELS[s]}
        </span>
      ))}
    </div>
  );
}

function MonthlyChart({ months }) {
  if (months.length === 0) return <div className="loading">No entries for this fiscal year</div>;

  const W = 720, H = 280, padL = 48, padB = 32, padT = 20;
  const innerW = W - padL - 12, innerH = H - padT - padB;
  const totals = months.map((m) => m.hasData ? (m.scope_1 || 0) + (m.scope_2 || 0) + (m.scope_3 || 0) : 0);
  const max = Math.max(...totals) * 1.15 || 1;
  const slot = innerW / months.length;
  const barW = Math.min(46, slot * 0.55);
  const y = (v) => padT + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const monthName = (p) => new Date(`${p}-01T00:00:00`).toLocaleString('en-IN', { month: 'short' });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - 12} y1={y(t)} y2={y(t)} stroke="#edefea" />
          <text x={padL - 8} y={y(t) + 4} textAnchor="end" fill="#8a9990" style={{ font: '11px var(--font-mono)' }}>
            {fmt(t, 0)}
          </text>
        </g>
      ))}
      {months.map((m, i) => {
        const x = padL + slot * i + (slot - barW) / 2;
        let acc = 0;
        return (
          <g key={m.month}>
            {m.hasData ? ['scope_1', 'scope_2', 'scope_3'].map((s) => {
                const v = m[s] || 0;
                const top = y(acc + v);
                const h = y(acc) - top;
                acc += v;
                return <rect key={s} x={x} y={top} width={barW} height={Math.max(h, 0)} fill={SCOPE_COLORS[s]} rx="2" />;
              }) : (
                <>
                  <rect x={x} y={y(0) - 8} width={barW} height="8" fill="none" stroke="#b7c2bb" strokeDasharray="3 3" rx="2" />
                  <text x={x + barW / 2} y={y(0) - 14} textAnchor="middle" fill="#8a9990" style={{ font: '9px var(--font-mono)' }}>No data</text>
                </>
            )}
            <text x={x + barW / 2} y={y(totals[i]) - 6} textAnchor="middle" fill="#14201b" style={{ font: '11px var(--font-mono)' }}>
              {m.hasData ? fmtTonnes(totals[i]) : ''}
            </text>
            <text x={x + barW / 2} y={H - 10} textAnchor="middle" fill="#8a9990" style={{ font: '11px var(--font-mono)' }}>
              {monthName(m.month)}
            </text>
          </g>
        );
      })}
      <text x={padL} y={12} fill="#8a9990" style={{ font: '10px var(--font-mono)' }}>tCO₂e</text>
    </svg>
  );
}

function fiscalMonths(fiscalYear) {
  const startYear = Number(String(fiscalYear).slice(0, 4));
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(startYear, 3 + index, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  });
}

// With `href`, the whole card is a link to a detail view.
function Kpi({ label, value, unit, foot, none, href }) {
  const body = (
    <>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value" style={none ? { color: 'var(--ink-3)' } : undefined}>
        {value}{unit && <span className="kpi-unit">{unit}</span>}
      </div>
      {foot && <div className={`kpi-foot ${none ? 'none' : ''}`}>{foot}</div>}
      {href && <div className="card-link-hint">View details →</div>}
    </>
  );
  return href ? <Link href={href} className="card card-link">{body}</Link> : <div className="card">{body}</div>;
}

function SdgCard({ sdg }) {
  if (sdg.length === 0) return <div className="card muted">No SDG scores for this fiscal year.</div>;
  return (
    <div className="grid grid-2">
      <div className="card">
        <div className="card-head">
          <div className="card-title">Scores this edition</div>
          <span className="mono-label">0–100</span>
        </div>
        <div className="grid" style={{ gap: 14 }}>
          {sdg.map((s) => (
            <div key={s._id} style={{ display: 'grid', gridTemplateColumns: '28px 1fr 1.4fr 44px', gap: 12, alignItems: 'center' }}>
              <span style={{
                width: 28, height: 28, borderRadius: 6, background: SDG_COLORS[s.sdgNumber] || '#5b6b63',
                color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 600, fontSize: 12,
              }}>{s.sdgNumber}</span>
              <span style={{ fontSize: 13 }}>{s.sdgTitle}</span>
              <div className="bar"><span style={{ width: `${Math.min(100, s.score)}%`, background: '#1e5a5a' }} /></div>
              <span className="mono" style={{ textAlign: 'right' }}>{fmt(s.score)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="card-head">
          <div className="card-title">UGC SATAT green campus checks</div>
          <span className="mono-label">compliance</span>
        </div>
        <UgcChecks checks={sdg[0]?.ugcComplianceChecks} />
      </div>
    </div>
  );
}

function UgcChecks({ checks }) {
  if (!checks) return <p className="muted">No compliance data.</p>;
  const rows = [
    ['Plastic-free campus', checks.plasticFreeCampus ? 'Compliant' : 'Not yet', checks.plasticFreeCampus],
    ['LED lighting coverage', `${checks.ledLightingCoveragePct}%`, checks.ledLightingCoveragePct >= 80],
    ['3R waste segregation', checks.wasteSegregation3R ? 'Compliant' : 'Not yet', checks.wasteSegregation3R],
  ];
  return (
    <div>
      {rows.map(([label, value, ok]) => (
        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderBottom: '1px solid var(--line-2)' }}>
          <span>{label}</span>
          <span className={`pill ${ok ? '' : 'amber'}`}>{value}</span>
        </div>
      ))}
    </div>
  );
}

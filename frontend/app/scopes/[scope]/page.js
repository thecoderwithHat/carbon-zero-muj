'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth, isAdmin } from '@/lib/auth';
import { useApiData } from '@/lib/useApiData';
import { currentFiscalYear, fiscalYearOptions } from '@/lib/fiscal';
import { SCOPES, SCOPE_INFO, isScope, fmt, prettyKey, monthLabel } from '@/lib/scopes';

export default function ScopeDetailPage() {
  const { scope } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const fy = searchParams.get('fy') || currentFiscalYear();

  if (!isScope(scope)) {
    return (
      <div className="page">
        <div className="alert">Unknown scope “{scope}”.</div>
        <Link href="/" className="btn">← Back to overview</Link>
      </div>
    );
  }

  const info = SCOPE_INFO[scope];
  const go = (s, y) => router.push(`/scopes/${s}?fy=${encodeURIComponent(y)}`);

  return (
    <div className="page">
      <Link href="/" className="faint" style={{ display: 'inline-block', marginBottom: 14 }}>← Overview</Link>

      <div className="page-head">
        <div>
          <div className="mono-label" style={{ color: info.color === '#9db3a6' ? 'var(--ink-2)' : info.color }}>
            {info.label} · GHG Protocol
          </div>
          <h1 className="page-title" style={{ marginTop: 4 }}>{info.label} — {info.title}</h1>
          <p className="page-sub" style={{ maxWidth: 720 }}>{info.description}</p>
        </div>
        <div className="toolbar">
          <nav className="tabs">
            {SCOPES.map((s) => (
              <button key={s} className={`tab ${s === scope ? 'active' : ''}`} style={{ border: 'none', cursor: 'pointer', font: 'inherit' }}
                onClick={() => go(s, fy)}>
                {SCOPE_INFO[s].label}
              </button>
            ))}
          </nav>
          <label className="field">
            <span>Fiscal year</span>
            <select className="input" value={fy} onChange={(e) => go(scope, e.target.value)}>
              {fiscalYearOptions().map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        </div>
      </div>

      <ScopeOverview scope={scope} fy={fy} />
      <SourceBreakdown scope={scope} fy={fy} />
      <FactorsForScope scope={scope} />
    </div>
  );
}

/* ---------- Public: totals, share, monthly trend, what's included ---------- */

function ScopeOverview({ scope, fy }) {
  const info = SCOPE_INFO[scope];
  const q = `?fy=${encodeURIComponent(fy)}`;
  const { data, error, loading } = useApiData(
    () => Promise.all([apiFetch(`/dashboard/summary${q}`), apiFetch(`/dashboard/trends${q}`)]),
    `scope-overview${q}`
  );

  if (error) return <div className="alert">{error}</div>;
  if (loading && !data) return <div className="loading">Loading…</div>;

  const summary = data[0];
  const total = summary.scopeBreakdownTonnes?.[scope] ?? 0;
  const campusTotal = summary.totalEmissionsTonnes || 0;
  const share = campusTotal ? (total / campusTotal) * 100 : 0;

  const months = (data[1].trends || [])
    .filter((t) => t.scope === scope)
    .sort((a, b) => a.reportingPeriod.localeCompare(b.reportingPeriod));
  const reported = months.filter((m) => m.tonnesCo2e > 0);
  const avg = reported.length ? reported.reduce((s, m) => s + m.tonnesCo2e, 0) / reported.length : 0;
  const peak = reported.reduce((p, m) => (!p || m.tonnesCo2e > p.tonnesCo2e ? m : p), null);

  return (
    <>
      <div className="grid grid-kpi">
        <Stat label={`${info.label} total · ${fy}`} value={fmt(total)} unit="tCO₂e" />
        <Stat label="Share of campus emissions" value={fmt(share)} unit="%" bar={share} color={info.color} />
        <Stat label="Monthly average" value={fmt(avg)} unit="tCO₂e / month" foot={`${reported.length} month(s) with data`} />
        <Stat label="Highest month" value={peak ? fmt(peak.tonnesCo2e) : '—'} unit="tCO₂e"
          foot={peak ? monthLabel(peak.reportingPeriod, true) : 'No data'} />
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Monthly {info.label} emissions</div>
            <span className="mono-label">tCO₂e</span>
          </div>
          <ScopeChart months={months} color={info.color} />
        </div>
        <div className="card">
          <div className="card-head">
            <div className="card-title">What {info.label} covers</div>
            <span className="mono-label">{info.includes.length} categories</span>
          </div>
          {info.includes.map((c) => (
            <div key={c.name} style={{ padding: '12px 0', borderBottom: '1px solid var(--line-2)' }}>
              <div style={{ fontWeight: 500 }}>{c.name}</div>
              <div className="faint">{c.detail}</div>
            </div>
          ))}
          <p className="faint" style={{ marginTop: 12 }}>
            Emissions (kgCO₂e) = activity value × emission factor.
          </p>
        </div>
      </div>
    </>
  );
}

function ScopeChart({ months, color }) {
  if (months.length === 0) return <div className="loading">No data for this fiscal year</div>;
  const W = 560, H = 240, padL = 44, padB = 28, padT = 18;
  const innerW = W - padL - 8, innerH = H - padT - padB;
  const max = Math.max(...months.map((m) => m.tonnesCo2e)) * 1.18 || 1;
  const slot = innerW / months.length;
  const barW = Math.min(40, slot * 0.55);
  const y = (v) => padT + innerH - (v / max) * innerH;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }}>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={W - 8} y1={y(f * max)} y2={y(f * max)} stroke="#edefea" />
          <text x={padL - 6} y={y(f * max) + 4} textAnchor="end" fill="#8a9990" style={{ font: '10px var(--font-mono)' }}>
            {fmt(f * max, 0)}
          </text>
        </g>
      ))}
      {months.map((m, i) => {
        const x = padL + slot * i + (slot - barW) / 2;
        return (
          <g key={m.reportingPeriod}>
            <rect x={x} y={y(m.tonnesCo2e)} width={barW} height={Math.max(y(0) - y(m.tonnesCo2e), 0)} fill={color} rx="2" />
            <text x={x + barW / 2} y={y(m.tonnesCo2e) - 5} textAnchor="middle" fill="#14201b" style={{ font: '10px var(--font-mono)' }}>
              {fmt(m.tonnesCo2e, 1)}
            </text>
            <text x={x + barW / 2} y={H - 8} textAnchor="middle" fill="#8a9990" style={{ font: '10px var(--font-mono)' }}>
              {monthLabel(m.reportingPeriod)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Signed-in: breakdown by source + recent entries ---------- */

function SourceBreakdown({ scope, fy }) {
  const { user, ready } = useAuth();
  const info = SCOPE_INFO[scope];

  if (!ready) return null;
  if (!user) {
    return (
      <>
        <h2 className="section-title">Breakdown by source</h2>
        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <span className="muted">Sign in to see which sources make up {info.label} and the individual entries.</span>
          <Link href="/login" className="btn primary">Sign in</Link>
        </div>
      </>
    );
  }
  return <SourceBreakdownData scope={scope} fy={fy} admin={isAdmin(user)} department={user.department} />;
}

function SourceBreakdownData({ scope, fy, admin, department }) {
  const { authFetch } = useAuth();
  const info = SCOPE_INFO[scope];
  const path = `/entries?${new URLSearchParams({ fy, scope })}`;
  const { data, error, loading } = useApiData(() => authFetch(path), path);

  if (error) return <div className="alert" style={{ marginTop: 16 }}>{error}</div>;
  if (loading && !data) return <div className="loading">Loading breakdown…</div>;

  const entries = data.entries || [];

  // Group by sub-category, then by input.
  const groups = {};
  for (const e of entries) {
    const g = (groups[e.subCategory] ??= { kg: 0, inputs: {} });
    g.kg += e.calculatedCo2eKg || 0;
    const inp = (g.inputs[e.inputKey] ??= { kg: 0, value: 0, unit: e.unit, count: 0 });
    inp.kg += e.calculatedCo2eKg || 0;
    inp.value += e.value || 0;
    inp.count += 1;
  }
  const totalKg = entries.reduce((s, e) => s + (e.calculatedCo2eKg || 0), 0);
  const sortedGroups = Object.entries(groups).sort((a, b) => b[1].kg - a[1].kg);

  return (
    <>
      <h2 className="section-title">
        Breakdown by source
        <span className="mono-label">{admin ? 'all departments' : `${department} only`} · {entries.length} entries</span>
      </h2>
      {entries.length === 0 ? (
        <div className="card muted">No {info.label} entries for {fy}{admin ? '' : ' from your department'}.</div>
      ) : (
        <div className="card" style={{ padding: 8 }}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th className="num">Activity</th>
                  <th className="num">Entries</th>
                  <th className="num">tCO₂e</th>
                  <th style={{ width: '28%' }}>Share of {info.label}</th>
                </tr>
              </thead>
              <tbody>
                {sortedGroups.map(([sub, g]) => (
                  <SubCategoryRows key={sub} sub={sub} group={g} totalKg={totalKg} color={info.color} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!admin && (
        <p className="faint" style={{ marginTop: 8 }}>
          Department accounts only see their own department’s entries, so this may not add up to the {info.label} total above.
        </p>
      )}
      {entries.length >= 200 && (
        <p className="faint" style={{ marginTop: 4 }}>Showing the 200 most recent entries (backend limit).</p>
      )}
      <RecentEntries entries={entries} />
    </>
  );
}

function SubCategoryRows({ sub, group, totalKg, color }) {
  const pct = totalKg ? (group.kg / totalKg) * 100 : 0;
  return (
    <>
      <tr style={{ background: 'var(--surface-2)' }}>
        <td style={{ fontWeight: 600 }}>{sub}</td>
        <td />
        <td />
        <td className="num" style={{ fontWeight: 600 }}>{fmt(group.kg / 1000, 2)}</td>
        <td>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="bar" style={{ flex: 1 }}><span style={{ width: `${pct}%`, background: color }} /></div>
            <span className="mono faint" style={{ width: 44, textAlign: 'right' }}>{fmt(pct, 1)}%</span>
          </div>
        </td>
      </tr>
      {Object.entries(group.inputs).sort((a, b) => b[1].kg - a[1].kg).map(([key, inp]) => (
        <tr key={key}>
          <td style={{ paddingLeft: 28 }}>{prettyKey(key)}</td>
          <td className="num">{fmt(inp.value, 2)} <span className="faint">{inp.unit}</span></td>
          <td className="num">{inp.count}</td>
          <td className="num">{fmt(inp.kg / 1000, 2)}</td>
          <td className="faint">{totalKg ? `${fmt((inp.kg / totalKg) * 100, 1)}%` : '—'}</td>
        </tr>
      ))}
    </>
  );
}

function RecentEntries({ entries }) {
  if (entries.length === 0) return null;
  const recent = entries.slice(0, 10); // backend returns newest first
  return (
    <>
      <h2 className="section-title">Recent entries <span className="mono-label">latest {recent.length}</span></h2>
      <div className="card" style={{ padding: 8 }}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Input</th>
                <th className="num">Value</th>
                <th>Details</th>
                <th className="num">kgCO₂e</th>
                <th>Department</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((e) => (
                <tr key={e._id}>
                  <td className="mono">{e.reportingPeriod}</td>
                  <td>{prettyKey(e.inputKey)}<div className="faint">{e.subCategory}</div></td>
                  <td className="num">{e.value?.toLocaleString('en-IN')} <span className="faint">{e.unit}</span></td>
                  <td className="faint">{Object.entries(e.metadata || {}).map(([k, v]) => `${k}: ${v}`).join(', ') || '—'}</td>
                  <td className="num">{e.calculatedCo2eKg?.toLocaleString('en-IN')}</td>
                  <td>{e.department}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Link href="/entries" className="faint" style={{ display: 'inline-block', marginTop: 8 }}>All entries →</Link>
    </>
  );
}

/* ---------- Public: emission factors for this scope ---------- */

function FactorsForScope({ scope }) {
  const info = SCOPE_INFO[scope];
  const { data, error } = useApiData(() => apiFetch('/emission-factors'), 'factors');
  const factors = (data?.factors || []).filter((f) => f.scope === scope);
  if (error || factors.length === 0) return null;

  return (
    <>
      <h2 className="section-title">Emission factors used <span className="mono-label">{factors.length} factors</span></h2>
      <div className="card" style={{ padding: 8 }}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Factor</th>
                <th className="num">Value</th>
                <th>Unit</th>
                <th>Source</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {factors.map((f) => (
                <tr key={f._id}>
                  <td>{prettyKey(f.factorKey)}<div className="faint">{f.category}</div></td>
                  <td className="num">{f.value}</td>
                  <td className="faint mono">{f.unit}</td>
                  <td>{f.source}</td>
                  <td>{f.isPlaceholder ? <span className="pill amber">Placeholder</span> : <span className="pill grey">In use</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Link href="/emission-factors" className="faint" style={{ display: 'inline-block', marginTop: 8 }}>
        All emission factors →
      </Link>
      <p className="faint" style={{ marginTop: 24 }}>{info.label} figures come from department data × these factors, calculated by the backend.</p>
    </>
  );
}

function Stat({ label, value, unit, foot, bar, color }) {
  return (
    <div className="card">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}{unit && <span className="kpi-unit">{unit}</span>}</div>
      {bar !== undefined && (
        <div className="bar" style={{ marginTop: 12 }}><span style={{ width: `${Math.min(bar, 100)}%`, background: color }} /></div>
      )}
      {foot && <div className="kpi-foot none">{foot}</div>}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useApiData } from '@/lib/useApiData';
import { useAuth, isAdmin } from '@/lib/auth';
import { SCOPE_LABELS } from '@/lib/fiscal';

// Public page: anyone can view factors; only ADMIN sees edit controls.
export default function EmissionFactorsPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApiData(() => apiFetch('/emission-factors'), 'factors');
  const factors = data?.factors || [];
  const admin = isAdmin(user);

  // Group by scope for readability.
  const byScope = {};
  for (const f of factors) (byScope[f.scope] ??= []).push(f);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Emission factors</h1>
          <p className="page-sub">
            Emissions (kgCO₂e) = activity value × emission factor. {admin ? 'As admin you can edit values and sources.' : 'View only.'}
          </p>
        </div>
        {!loading && <span className="pill grey">{factors.length} factors</span>}
      </div>

      {error && <div className="alert">{error}</div>}
      {loading && <div className="loading">Loading factors…</div>}

      {Object.keys(SCOPE_LABELS).filter((s) => byScope[s]).map((scope) => (
        <section key={scope}>
          <h2 className="section-title">{SCOPE_LABELS[scope]} <span className="mono-label">{byScope[scope].length} factors</span></h2>
          <div className="card" style={{ padding: 8 }}>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Factor</th>
                    <th className="num">Value</th>
                    <th>Unit</th>
                    <th>Source</th>
                    <th>Year</th>
                    <th>Status</th>
                    {admin && <th />}
                  </tr>
                </thead>
                <tbody>
                  {byScope[scope].map((f) =>
                    admin ? <EditableRow key={f._id} factor={f} onSaved={reload} /> : <ReadRow key={f._id} factor={f} />
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

function FactorName({ factor }) {
  return (
    <td>
      <div>{factor.factorKey.replaceAll('_', ' ')}</div>
      <div className="faint">{factor.category}</div>
    </td>
  );
}

function ReadRow({ factor: f }) {
  return (
    <tr>
      <FactorName factor={f} />
      <td className="num">{f.value}</td>
      <td className="faint mono">{f.unit}</td>
      <td>{f.source}</td>
      <td className="mono">{f.effectiveYear}</td>
      <td>{f.isPlaceholder ? <span className="pill amber">Placeholder</span> : <span className="pill grey">In use</span>}</td>
    </tr>
  );
}

function EditableRow({ factor, onSaved }) {
  const { authFetch } = useAuth();
  const [value, setValue] = useState(String(factor.value));
  const [source, setSource] = useState(factor.source);
  const [effectiveYear, setEffectiveYear] = useState(String(factor.effectiveYear));
  const [placeholder, setPlaceholder] = useState(!!factor.isPlaceholder);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const changed =
    value !== String(factor.value) || source !== factor.source || effectiveYear !== String(factor.effectiveYear) || placeholder !== !!factor.isPlaceholder;

  async function save() {
    const n = Number(value);
    if (value.trim() === '' || !Number.isFinite(n) || n < 0) {
      setMsg({ ok: false, text: 'Value must be a number ≥ 0' });
      return;
    }
    if (!source.trim()) {
      setMsg({ ok: false, text: 'Source is required' });
      return;
    }
    const year = Number(effectiveYear);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setMsg({ ok: false, text: 'Effective year must be between 2000 and 2100' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await authFetch(`/emission-factors/${factor._id}`, {
        method: 'PATCH',
        body: { value: n, source: source.trim(), effectiveYear: year, isPlaceholder: placeholder },
      });
      setMsg({ ok: true, text: 'Saved' });
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <FactorName factor={factor} />
      <td className="num">
        <input className="input" type="number" step="any" min={0} value={value} onChange={(e) => setValue(e.target.value)} style={{ width: 100, textAlign: 'right' }} />
      </td>
      <td className="faint mono">{factor.unit}</td>
      <td><input className="input" value={source} onChange={(e) => setSource(e.target.value)} style={{ minWidth: 220 }} /></td>
      <td><input className="input" type="number" min={2000} max={2100} step="1" value={effectiveYear} onChange={(e) => setEffectiveYear(e.target.value)} style={{ width: 92 }} /></td>
      <td>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, whiteSpace: 'nowrap' }}>
          <input type="checkbox" checked={placeholder} onChange={(e) => setPlaceholder(e.target.checked)} /> Placeholder
        </label>
      </td>
      <td style={{ whiteSpace: 'nowrap' }}>
        <button className="btn small primary" onClick={save} disabled={busy || !changed}>{busy ? 'Saving…' : 'Save'}</button>
        {msg && <div className={`msg ${msg.ok ? 'success' : 'error'}`}>{msg.text}</div>}
      </td>
    </tr>
  );
}

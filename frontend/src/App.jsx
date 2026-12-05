import { useCallback, useEffect, useState } from 'react';
import { api, money } from './api.js';
import InvoiceForm from './InvoiceForm.jsx';
import InvoiceDetail from './InvoiceDetail.jsx';

const TABS = [
  ['', 'All'], ['flagged', 'Flagged'], ['under_review', 'Under review'],
  ['approved', 'Approved'], ['rejected', 'Rejected'], ['clear', 'Clear'],
];

export default function App() {
  const [invoices, setInvoices] = useState([]);
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('flagged');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const params = {};
      if (status) params.status = status;
      if (q) params.q = q;
      const [list, s] = await Promise.all([api.list(params), api.stats()]);
      setInvoices(list); setStats(s); setError('');
    } catch (e) { setError(e.message); }
  }, [status, q]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="app">
      <header>
        <h1>🛡️ InvoiceShield</h1>
        <button className="btn primary" onClick={() => setShowForm(true)}>+ New invoice</button>
      </header>

      {stats && (
        <section className="stats">
          <div><b>{stats.total}</b><span>Total invoices</span></div>
          <div><b>{stats.flagged}</b><span>Flagged</span></div>
          <div><b>{stats.under_review}</b><span>Under review</span></div>
          <div><b>{money(stats.amount_at_risk)}</b><span>Amount at risk</span></div>
        </section>
      )}

      <div className="toolbar">
        <div className="tabs">
          {TABS.map(([v, label]) => (
            <button key={v} className={status === v ? 'tab active' : 'tab'} onClick={() => setStatus(v)}>{label}</button>
          ))}
        </div>
        <input placeholder="Search vendor, invoice no., txn ref…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {error && <p className="error">{error} — is the backend running?</p>}

      <main className={selected ? 'split' : ''}>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Vendor</th><th>Invoice</th><th>Amount</th><th>Risk</th><th>Status</th></tr></thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id} className={selected === i.id ? 'sel' : ''} onClick={() => setSelected(i.id)}>
                  <td>{i.vendor}</td>
                  <td>{i.invoice_number}</td>
                  <td>{money(i.amount)}</td>
                  <td><span className={`badge risk-${i.risk_level}`}>{i.risk_level} · {i.risk_score}</span></td>
                  <td><span className={`badge ${i.status}`}>{i.status.replace('_', ' ')}</span></td>
                </tr>
              ))}
              {invoices.length === 0 && <tr><td colSpan="5" className="muted center">No invoices found.</td></tr>}
            </tbody>
          </table>
        </div>
        {selected && <InvoiceDetail id={selected} onChanged={load} />}
      </main>

      {showForm && (
        <InvoiceForm
          onClose={() => setShowForm(false)}
          onCreated={(inv) => { setShowForm(false); setStatus(''); setSelected(inv.id); load(); }}
        />
      )}
    </div>
  );
}

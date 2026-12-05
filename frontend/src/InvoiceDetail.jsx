import { useEffect, useState } from 'react';
import { api, money } from './api.js';

export default function InvoiceDetail({ id, onChanged }) {
  const [inv, setInv] = useState(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { setInv(null); setNote(''); setErr(''); api.get(id).then(setInv).catch((e) => setErr(e.message)); }, [id]);

  async function run(fn) {
    try { setInv(await fn()); setNote(''); setErr(''); onChanged(); }
    catch (e) { setErr(e.message); }
  }

  if (err && !inv) return <aside className="panel"><p className="error">{err}</p></aside>;
  if (!inv) return <aside className="panel"><p className="muted">Loading…</p></aside>;

  return (
    <aside className="panel">
      <h2>{inv.vendor}</h2>
      <p className="muted">Invoice {inv.invoice_number} · {money(inv.amount)}</p>
      <p>
        <span className={`badge ${inv.status}`}>{inv.status.replace('_', ' ')}</span>{' '}
        <span className={`badge risk-${inv.risk_level}`}>{inv.risk_level} risk · {inv.risk_score}</span>
      </p>
      <dl>
        <dt>Date</dt><dd>{String(inv.invoice_date).slice(0, 10)}</dd>
        <dt>Transaction ref</dt><dd>{inv.transaction_ref || '—'}</dd>
        <dt>Description</dt><dd>{inv.description || '—'}</dd>
      </dl>

      <h3>Alerts</h3>
      {inv.alerts.length === 0 && <p className="muted">No alerts.</p>}
      {inv.alerts.map((a) => (
        <div key={a.id} className={`alert ${a.severity} ${a.resolved ? 'done' : ''}`}>
          <strong>{a.type.replace(/_/g, ' ')}</strong>{a.resolved && ' (resolved)'}
          <div>{a.message}</div>
        </div>
      ))}

      <h3>Review</h3>
      <textarea rows="2" placeholder="Add a review note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      {err && <p className="error">{err}</p>}
      <div className="row wrap">
        <button className="btn ok" onClick={() => run(() => api.action(inv.id, { action: 'approve', note }))}>Approve</button>
        <button className="btn danger" onClick={() => run(() => api.action(inv.id, { action: 'reject', note }))}>Reject</button>
        <button className="btn" onClick={() => run(() => api.action(inv.id, { action: 'review', note }))}>Needs review</button>
        <button className="btn" onClick={() => run(() => api.verify(inv.id))}>Re-verify</button>
      </div>

      <h3>History</h3>
      {inv.actions.length === 0 && <p className="muted">No actions yet.</p>}
      {inv.actions.map((a) => (
        <p key={a.id} className="hist">
          <strong>{a.action}</strong> by {a.actor} · {new Date(a.created_at).toLocaleString()}
          {a.note && <><br />{a.note}</>}
        </p>
      ))}
    </aside>
  );
}

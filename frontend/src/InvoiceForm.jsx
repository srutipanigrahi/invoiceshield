import { useState } from 'react';
import { api } from './api.js';

const empty = { vendor: '', invoice_number: '', amount: '', invoice_date: '', transaction_ref: '', description: '' };

export default function InvoiceForm({ onCreated, onClose }) {
  const [f, setF] = useState(empty);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit() {
    setBusy(true); setErr('');
    try { onCreated(await api.create(f)); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Submit invoice for verification</h2>
        <label>Vendor *<input value={f.vendor} onChange={set('vendor')} /></label>
        <label>Invoice number *<input value={f.invoice_number} onChange={set('invoice_number')} /></label>
        <div className="row">
          <label>Amount *<input type="number" min="0" step="0.01" value={f.amount} onChange={set('amount')} /></label>
          <label>Invoice date<input type="date" value={f.invoice_date} onChange={set('invoice_date')} /></label>
        </div>
        <label>Transaction reference<input value={f.transaction_ref} onChange={set('transaction_ref')} /></label>
        <label>Description<textarea rows="2" value={f.description} onChange={set('description')} /></label>
        {err && <p className="error">{err}</p>}
        <div className="row end">
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy} onClick={submit}>{busy ? 'Verifying…' : 'Verify & save'}</button>
        </div>
      </div>
    </div>
  );
}

// Core verification logic: duplicate + suspicious invoice detection.
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const dayDiff = (a, b) => Math.abs(new Date(a) - new Date(b)) / 864e5;

async function verifyInvoice(db, inv) {
  const alerts = [];
  let score = 0;
  const add = (pts, type, severity, message) => { score += pts; alerts.push({ type, severity, message }); };
  const amount = Number(inv.amount);

  // Other invoices from the same vendor (vendor name normalised)
  const { rows: others } = await db.query(
    `SELECT * FROM invoices WHERE id <> $1
     AND regexp_replace(lower(vendor), '[^a-z0-9]', '', 'g') = $2`,
    [inv.id, norm(inv.vendor)]
  );

  // 1. Same vendor + same invoice number (ignoring case, spaces, dashes)
  const exact = others.filter((o) => norm(o.invoice_number) === norm(inv.invoice_number));
  if (exact.length)
    add(60, 'DUPLICATE_INVOICE', 'high',
      `Invoice number matches existing invoice #${exact[0].id} (${exact[0].invoice_number}) from the same vendor.`);

  // 2. Same transaction reference used on any invoice
  if (inv.transaction_ref) {
    const { rows: tx } = await db.query(
      `SELECT id, vendor, invoice_number FROM invoices
       WHERE id <> $1 AND lower(transaction_ref) = lower($2)`,
      [inv.id, inv.transaction_ref]
    );
    if (tx.length)
      add(50, 'DUPLICATE_TRANSACTION', 'high',
        `Transaction reference already used on invoice #${tx[0].id} (${tx[0].vendor} / ${tx[0].invoice_number}).`);
  }

  // 3. Same vendor + same amount within 7 days but different invoice number
  if (!exact.length) {
    const near = others.find((o) => Number(o.amount) === amount && dayDiff(o.invoice_date, inv.invoice_date) <= 7);
    if (near)
      add(35, 'POSSIBLE_DUPLICATE', 'medium',
        `Same vendor and amount as invoice #${near.id} (${near.invoice_number}) within 7 days.`);
  }

  // 4. Amount much higher than vendor history
  const prior = others.filter((o) => o.status !== 'rejected');
  if (prior.length >= 3) {
    const avg = prior.reduce((s, o) => s + Number(o.amount), 0) / prior.length;
    if (amount > avg * 3)
      add(25, 'UNUSUAL_AMOUNT', 'medium',
        `Amount is ${(amount / avg).toFixed(1)}x this vendor's average (${avg.toFixed(2)}).`);
  }

  // 5. Large round number
  if (amount >= 10000 && amount % 1000 === 0)
    add(10, 'ROUND_AMOUNT', 'low', 'Large round-figure amount.');

  // 6. Date anomalies
  const days = (Date.now() - new Date(inv.invoice_date)) / 864e5;
  if (days < -1) add(15, 'FUTURE_DATE', 'medium', 'Invoice is dated in the future.');
  if (days > 180) add(10, 'STALE_INVOICE', 'low', 'Invoice is older than 180 days.');

  score = Math.min(100, score);
  const level = score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low';
  return { score, level, alerts };
}

async function saveResult(db, inv, result) {
  await db.query('DELETE FROM alerts WHERE invoice_id = $1 AND resolved = false', [inv.id]);
  for (const a of result.alerts)
    await db.query(
      'INSERT INTO alerts (invoice_id, type, severity, message) VALUES ($1,$2,$3,$4)',
      [inv.id, a.type, a.severity, a.message]
    );
  // Only auto-set status while the invoice hasn't been reviewed by an employee
  const status = ['clear', 'flagged'].includes(inv.status)
    ? (result.level === 'low' ? 'clear' : 'flagged') : inv.status;
  await db.query(
    'UPDATE invoices SET risk_score=$1, risk_level=$2, status=$3, updated_at=now() WHERE id=$4',
    [result.score, result.level, status, inv.id]
  );
}

async function getInvoice(db, id) {
  const { rows } = await db.query('SELECT * FROM invoices WHERE id = $1', [id]);
  if (!rows[0]) return null;
  const alerts = (await db.query('SELECT * FROM alerts WHERE invoice_id=$1 ORDER BY id', [id])).rows;
  const actions = (await db.query('SELECT * FROM invoice_actions WHERE invoice_id=$1 ORDER BY id DESC', [id])).rows;
  return { ...rows[0], alerts, actions };
}

async function createInvoice(db, d) {
  const { rows: [inv] } = await db.query(
    `INSERT INTO invoices (vendor, invoice_number, amount, invoice_date, transaction_ref, description)
     VALUES ($1,$2,$3,COALESCE($4, CURRENT_DATE),$5,$6) RETURNING *`,
    [d.vendor.trim(), d.invoice_number.trim(), d.amount, d.invoice_date || null,
     (d.transaction_ref || '').trim() || null, d.description || null]
  );
  await saveResult(db, inv, await verifyInvoice(db, inv));
  return getInvoice(db, inv.id);
}

module.exports = { verifyInvoice, saveResult, getInvoice, createInvoice };

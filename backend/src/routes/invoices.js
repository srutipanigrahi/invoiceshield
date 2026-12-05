const router = require('express').Router();
const pool = require('../db');
const { verifyInvoice, saveResult, getInvoice, createInvoice } = require('../verify');

const ACTIONS = { approve: 'approved', reject: 'rejected', review: 'under_review' };

// List invoices (filters: status, risk, q)
router.get('/invoices', async (req, res, next) => {
  try {
    const { status, risk, q } = req.query;
    const w = [], p = [];
    if (status) { p.push(status); w.push(`status = $${p.length}`); }
    if (risk) { p.push(risk); w.push(`risk_level = $${p.length}`); }
    if (q) {
      p.push(`%${q}%`);
      w.push(`(vendor ILIKE $${p.length} OR invoice_number ILIKE $${p.length} OR transaction_ref ILIKE $${p.length})`);
    }
    const { rows } = await pool.query(
      `SELECT * FROM invoices ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
       ORDER BY risk_score DESC, created_at DESC LIMIT 200`, p);
    res.json(rows);
  } catch (e) { next(e); }
});

// Submit + verify a new invoice
router.post('/invoices', async (req, res, next) => {
  try {
    const { vendor, invoice_number, amount } = req.body;
    if (!vendor?.trim() || !invoice_number?.trim())
      return res.status(400).json({ error: 'Vendor and invoice number are required.' });
    if (!(Number(amount) > 0))
      return res.status(400).json({ error: 'Amount must be greater than 0.' });
    res.status(201).json(await createInvoice(pool, { ...req.body, amount: Number(amount) }));
  } catch (e) { next(e); }
});

// Invoice details with alerts + review history
router.get('/invoices/:id', async (req, res, next) => {
  try {
    const inv = await getInvoice(pool, req.params.id);
    if (!inv) return res.status(404).json({ error: 'Invoice not found.' });
    res.json(inv);
  } catch (e) { next(e); }
});

// Re-run verification
router.post('/invoices/:id/verify', async (req, res, next) => {
  try {
    const inv = await getInvoice(pool, req.params.id);
    if (!inv) return res.status(404).json({ error: 'Invoice not found.' });
    await saveResult(pool, inv, await verifyInvoice(pool, inv));
    res.json(await getInvoice(pool, inv.id));
  } catch (e) { next(e); }
});

// Approve / reject / mark for review
router.post('/invoices/:id/action', async (req, res, next) => {
  try {
    const { action, note, actor } = req.body;
    const status = ACTIONS[action];
    if (!status) return res.status(400).json({ error: 'Action must be approve, reject or review.' });
    const who = actor || 'employee';
    const { rowCount } = await pool.query(
      `UPDATE invoices SET status=$1, reviewed_by=$2, review_note=$3, updated_at=now() WHERE id=$4`,
      [status, who, note || null, req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Invoice not found.' });
    await pool.query(
      'INSERT INTO invoice_actions (invoice_id, action, note, actor) VALUES ($1,$2,$3,$4)',
      [req.params.id, action, note || null, who]);
    if (action !== 'review')
      await pool.query('UPDATE alerts SET resolved = true WHERE invoice_id = $1', [req.params.id]);
    res.json(await getInvoice(pool, req.params.id));
  } catch (e) { next(e); }
});

// Alerts (default: unresolved)
router.get('/alerts', async (req, res, next) => {
  try {
    const resolved = req.query.resolved === 'true';
    const { rows } = await pool.query(
      `SELECT a.*, i.vendor, i.invoice_number FROM alerts a
       JOIN invoices i ON i.id = a.invoice_id
       WHERE a.resolved = $1 ORDER BY a.created_at DESC LIMIT 200`, [resolved]);
    res.json(rows);
  } catch (e) { next(e); }
});

// Dashboard stats
router.get('/stats', async (req, res, next) => {
  try {
    const { rows: [s] } = await pool.query(`
      SELECT COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status='flagged')::int AS flagged,
        COUNT(*) FILTER (WHERE status='under_review')::int AS under_review,
        COUNT(*) FILTER (WHERE status='approved')::int AS approved,
        COUNT(*) FILTER (WHERE status='rejected')::int AS rejected,
        COALESCE(SUM(amount) FILTER (WHERE status IN ('flagged','under_review')),0)::float AS amount_at_risk
      FROM invoices`);
    res.json(s);
  } catch (e) { next(e); }
});

module.exports = router;

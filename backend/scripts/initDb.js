// Usage: npm run db:init   (create tables)   |   npm run db:seed  (tables + sample data)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../src/db');
const { createInvoice } = require('../src/verify');

const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

const samples = [
  { vendor: 'Acme Supplies', invoice_number: 'INV-1001', amount: 1200, invoice_date: daysAgo(20), transaction_ref: 'TXN-9001' },
  { vendor: 'Acme Supplies', invoice_number: 'INV-1002', amount: 1350, invoice_date: daysAgo(15), transaction_ref: 'TXN-9002' },
  { vendor: 'Acme Supplies', invoice_number: 'INV-1003', amount: 1100, invoice_date: daysAgo(10), transaction_ref: 'TXN-9003' },
  { vendor: 'Acme Supplies', invoice_number: 'inv 1001', amount: 1200, invoice_date: daysAgo(2), transaction_ref: 'TXN-9010', description: 'Re-submitted invoice' },
  { vendor: 'Acme Supplies', invoice_number: 'INV-1004', amount: 9800, invoice_date: daysAgo(1), transaction_ref: 'TXN-9011' },
  { vendor: 'Globex Corp', invoice_number: 'G-554', amount: 5400, invoice_date: daysAgo(6), transaction_ref: 'TXN-7777' },
  { vendor: 'Globex Corp', invoice_number: 'G-601', amount: 5400, invoice_date: daysAgo(3), transaction_ref: 'TXN-7777' },
  { vendor: 'Initech', invoice_number: 'I-20', amount: 25000, invoice_date: daysAgo(4), transaction_ref: 'TXN-5500' },
  { vendor: 'Hooli Services', invoice_number: 'H-88', amount: 740.5, invoice_date: daysAgo(5), transaction_ref: 'TXN-4410' },
];

(async () => {
  try {
    const sql = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8');
    await pool.query(sql);
    console.log('Tables ready.');
    if (process.argv.includes('--seed')) {
      const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM invoices');
      if (rows[0].n > 0) console.log('Invoices already exist, skipping seed.');
      else {
        for (const s of samples) await createInvoice(pool, s);
        console.log(`Seeded ${samples.length} sample invoices.`);
      }
    }
  } catch (e) {
    console.error('DB setup failed:', e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();

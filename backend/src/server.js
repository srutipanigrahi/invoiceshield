require('dotenv').config();
const express = require('express');
const cors = require('cors');
const routes = require('./routes/invoices');

const app = express();
app.use(cors());
app.use(express.json());
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', routes);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`InvoiceShield API running on http://localhost:${port}`));

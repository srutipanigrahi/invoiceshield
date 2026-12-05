# 🛡️ InvoiceShield – Invoice Verification & Risk Review System

Full-stack app (React · Node.js · Express.js · PostgreSQL) that checks invoices for duplicates and
suspicious patterns **before payment**, and lets employees approve, reject or escalate flagged invoices.

## Features
- Verification engine: duplicate invoice number (same vendor), reused transaction reference,
  same vendor + amount within 7 days, amount far above vendor average, round-figure amounts, future/stale dates
- Risk score (0–100) → low / medium / high, with an alert per finding
- Employee dashboard: stats, status tabs, search, detail panel, approve / reject / needs review, re-verify, history
- REST API for invoices, verification results, alerts and review status

## Project structure
```
invoiceshield/
├── database/schema.sql
├── backend/   (Express API, verification logic, DB scripts)
└── frontend/  (React + Vite dashboard)
```

## Run locally
**Prerequisites:** Node.js 18+, PostgreSQL 13+

1. Create the database
   ```bash
   createdb invoiceshield        # or: psql -U postgres -c "CREATE DATABASE invoiceshield;"
   ```
2. Backend
   ```bash
   cd backend
   cp .env.example .env          # edit DATABASE_URL with your Postgres user/password
   npm install
   npm run db:seed               # creates tables + sample invoices (use db:init for tables only)
   npm run dev                   # http://localhost:5000
   ```
3. Frontend (new terminal)
   ```bash
   cd frontend
   npm install
   npm run dev                   # http://localhost:5173
   ```

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/invoices?status=&risk=&q=` | List / filter invoices |
| POST | `/api/invoices` | Submit + verify an invoice |
| GET | `/api/invoices/:id` | Details, alerts, review history |
| POST | `/api/invoices/:id/verify` | Re-run verification |
| POST | `/api/invoices/:id/action` | `{action: approve｜reject｜review, note, actor}` |
| GET | `/api/alerts?resolved=false` | List alerts |
| GET | `/api/stats` | Dashboard numbers |

## Push to GitHub
```bash
cd invoiceshield
git init
git add .
git commit -m "Initial commit: InvoiceShield"
git branch -M main
git remote add origin https://github.com/<your-username>/invoiceshield.git
git push -u origin main
```
(Create the empty repository on GitHub first. `.env` and `node_modules` are git-ignored.)

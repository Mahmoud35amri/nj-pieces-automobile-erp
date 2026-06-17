# NJ Pièces Automobile — ERP

ERP web application for managing an automotive spare-parts business: product
catalog and vehicle compatibility, client management, invoicing, margins and
pricing, dashboards and reporting, with role-based access control.

## Tech stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19 (Create React App), React Router, Chart.js, jsPDF |
| Backend  | Node.js, Express 5, JWT auth, Helmet, rate limiting |
| Database | MySQL 8 (mysql2) |
| Tests    | Jest (backend), React Testing Library (frontend) |

## Features

- **Authentication & RBAC** — JWT access/refresh tokens, roles (superadmin / admin / user), account lockout on repeated failed logins
- **Products & catalog** — products, price history, vehicle **compatibility** lookup
- **Margins & pricing** — configurable margins and price calculations
- **Clients & invoicing** — client records, invoice generation, PDF export
- **Dashboard & reports** — KPIs, monthly reports, activity log and notifications
- **Company settings** — company profile and branding

## Project structure

```
.
├── backend/            # Express REST API
│   ├── config/         # Database pool (reads from .env)
│   ├── database/       # init.sql (schema) + migration_pfe.sql
│   ├── middleware/     # auth, validation, rate limiting
│   ├── routes/         # auth, products, clients, invoices, reports, ...
│   ├── helpers/        # pricing, invoice totals, reporting
│   └── server.js       # API entry point
└── frontend/           # React single-page app
    ├── public/
    └── src/
```

## Getting started

### Prerequisites
- Node.js 18+
- MySQL 8+

### 1. Database
```bash
mysql -u root -p < backend/database/init.sql
mysql -u root -p nj_pieces_auto < backend/database/migration_pfe.sql
```

### 2. Backend
```bash
cd backend
cp .env.example .env      # then edit .env with your DB credentials and JWT secrets
npm install
npm start                 # http://localhost:5000
```

### 3. Frontend
```bash
cd frontend
npm install
npm start                 # http://localhost:3000
```

## Environment variables

Backend configuration lives in `backend/.env` (see `backend/.env.example`):

| Variable | Description |
|----------|-------------|
| `PORT` | API port (default 5000) |
| `DB_HOST` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | MySQL connection |
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | Token signing secrets (use long random values) |
| `JWT_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | Token lifetimes |

> **Never commit a real `.env`.** Secrets are git-ignored by design.

## Tests

```bash
cd backend && npm test          # Jest unit tests
cd frontend && npm test         # React Testing Library
```

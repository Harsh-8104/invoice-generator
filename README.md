# Invoicer

A full-stack invoice generator built for freelancers and small businesses — create, save, and export professional invoices with live preview, multi-currency support, and cloud-synced storage.

**Live app:** https://invoiceegenerator.netlify.app

---

## Overview

Invoicer solves a real problem: most free invoice tools are either bloated SaaS products with paywalls, or ugly single-purpose generators with no persistence. This is a lightweight, self-contained alternative — sign in with email, build an invoice with live totals, save it to your account, and export a clean PDF, all from one screen.

## Features

- **Live invoice preview** — every field updates the rendered invoice in real time as you type, side by side with the editor
- **Line items with auto-calculated totals** — quantity × rate, with automatic subtotal, discount %, tax %, and grand total
- **Multi-currency support** — INR, USD, EUR, GBP
- **Cloud-synced storage** — invoices persist across devices via Supabase (Postgres), not just local browser storage
- **Secure, passwordless auth** — email magic link sign-in, no passwords to manage
- **Row-level security** — each user's invoices are private by default, enforced at the database level
- **Auto-incrementing invoice numbers** — no manual tracking or duplicate invoice numbers
- **Status tracking** — mark invoices as draft, sent, paid, or overdue
- **PDF export** — print-optimized stylesheet for clean, client-ready PDF output
- **Save, load, and duplicate invoices** — reuse past invoices for recurring clients instead of starting from scratch

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite) |
| Backend / Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth (email magic link) |
| Security | Postgres Row-Level Security (RLS) |
| Styling | Custom CSS — Cormorant Garamond, DM Sans, DM Mono |
| Deployment | Netlify |

## Design

The editor interface uses a dark, editorial aesthetic with gold accents — distinct from typical SaaS dashboard styling. The invoice preview itself renders on a clean, neutral light background, since the exported document needs to look professional and printable regardless of the app's own theme.

## Architecture Notes

- Invoice data is stored as structured JSON columns (line items, client/business info) inside a single `invoices` table, keyed to the authenticated user via `user_id`
- All read/write access is scoped through Supabase RLS policies — a user can only ever query their own rows, enforced at the database layer rather than in application code
- Environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are injected at build time via Netlify and excluded from version control

## Running Locally

```bash
git clone https://github.com/Harsh-8104/invoice-generator.git
cd invoice-generator
npm install
```

Create a `.env` file in the root with your own Supabase project credentials:

```
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Then run the database schema (found in `supabase-schema.sql`) in your Supabase project's SQL editor to create the `invoices` table and its security policies.

```bash
npm run dev
```

## Roadmap

- Custom SMTP for production-scale email delivery
- Direct PDF download (without relying on browser print)
- Recurring invoice templates
- Client-facing shareable invoice links

---

Built by [Harsh Chauhan](https://github.com/Harsh-8104) — BCA student and full-stack developer.

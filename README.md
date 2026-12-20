# Budget Lover

A clean, responsive personal finance and expense-tracking web application built with Astro SSR and PostgreSQL. Budget Lover lets you record income and expenses, filter your ledger by type, category, or month, and visualize category spending breakdowns in real time.

## Tech Stack

- **Framework:** [Astro](https://astro.build/) (Server-Side Rendering)
- **Language:** JavaScript (ES Modules)
- **Database:** PostgreSQL via [`postgres`](https://github.com/porsager/postgres) (compatible with Neon / Supabase)
- **Deployment:** [Vercel](https://vercel.com/) (`@astrojs/vercel`)

## Core Features

- **Dashboard Summaries:** Real-time Total Income, Total Expenses, and Net Balance cards calculated from the current view.
- **Add & Delete Transactions:** Create income or expense entries with integer-cent storage (`amount_cents`) to avoid floating-point rounding errors, and delete entries with confirmation.
- **URL-Based Ledger Filtering:** Filter transactions by type (`ALL`, `INCOME`, `EXPENSE`), category, and month (`YYYY-MM`) via shareable URL query parameters.
- **Category Spending Breakdown:** Visual progress-bar breakdown of expenses grouped by category, sorted from highest to lowest spend with percentage shares.

## Local Setup & Onboarding

### 1. Clone the repository

```bash
git clone <repository-url>
cd budget-lover
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root with your PostgreSQL connection string:

```env
DATABASE_URL="postgresql://user:password@host:5432/budget_lover?sslmode=require"
```

### 4. Run database migrations

Create the `transaction_type` enum, `categories` and `transactions` tables, and seed default categories:

```bash
npm run db:migrate
```

### 5. Start the development server

```bash
npm run dev
```

The app will be available at `http://localhost:4321`.

## Available Scripts

| Command              | Description                                      |
| :------------------- | :----------------------------------------------- |
| `npm run dev`        | Start the Astro SSR development server           |
| `npm run build`      | Build the application for production on Vercel   |
| `npm run preview`    | Preview the production build locally             |
| `npm run db:migrate` | Run database schema migration and seed script    |

# MoneyFlow Expense Tracker

MoneyFlow is a full-stack personal finance application for tracking income, expenses, accounts, budgets, savings goals, recurring payments, reports, and notifications. It provides a responsive dashboard, secure user authentication, and an AI-powered website assistant.

## Live Features

- Create and manage income and expense transactions
- Track cash, bank, wallet, and credit-card accounts
- Transfer funds between accounts
- Set monthly overall and category budgets
- Create savings goals and contributions
- Schedule recurring income, bills, subscriptions, and expenses
- View financial trends, forecasts, and category insights
- Export reports as CSV or PDF
- Receive bill and budget notifications
- Use light and dark themes
- Chat with a context-aware assistant that can access the signed-in user's finance data

## Technology Stack

### Frontend

- **React 19** for the component-based interface
- **TypeScript** for static type checking
- **Vite** for development and optimized production builds
- **React Router** for application navigation
- **TanStack Query** for server state and caching
- **Axios** for API communication
- **Zustand** for client-side application state
- **Tailwind CSS** for responsive styling
- **Recharts** for dashboards and financial charts
- **Radix/Base UI** primitives for accessible interface components
- **React Hook Form** and **Zod** for forms and validation
- **Sonner** for notifications
- **GSAP** and **Motion** for interface animations

### Backend

- **Python** and **FastAPI** for REST API services
- **SQLAlchemy** for database models and queries
- **PostgreSQL** for persistent data storage
- **Neon** for the hosted PostgreSQL database
- **Pydantic** for request and response validation
- **python-jose** for JWT authentication
- **bcrypt** for password hashing
- **Groq** for the website chatbot
- **fpdf2** for PDF report generation
- **Vercel Serverless Functions** for backend hosting
- **Vercel Cron** for recurring-payment and bill-reminder jobs

### Development and Deployment

- **Git and GitHub** for source control
- **npm** for frontend dependencies
- **Vercel** for frontend and backend deployment
- **Neon PostgreSQL** for managed database hosting

## Local Development

### Prerequisites

- Python 3.10 or newer
- Node.js 18 or newer
- npm
- PostgreSQL or a Neon PostgreSQL database

### Backend

```powershell
cd backend
python -m pip install -r requirements.txt
copy .env.example .env
python migrations.py
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Configure `DATABASE_URL`, `SECRET_KEY`, and optionally `GROQ_API_KEY` in `backend/.env`.

Generate a secure application key with:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

### Frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The frontend is available at `http://localhost:5173`. Local API requests are forwarded to `http://127.0.0.1:8000`.

To call a different backend while developing, create `frontend/.env.local`:

```text
VITE_API_URL=https://your-api-domain.vercel.app
```

Do not place private API keys or database credentials in frontend environment variables.

## Production Deployment on Vercel

The application is deployed as a single Vercel project:

- React and Vite build the frontend into `frontend/dist`
- FastAPI runs in `api/index.py`
- Requests beginning with `/api/` are forwarded to FastAPI
- Neon PostgreSQL provides the database
- Vercel Cron runs recurring transactions and bill reminders daily at 00:00 UTC

### Deploy Steps

1. Create a PostgreSQL database in Neon.
2. Import the GitHub repository in Vercel.
3. Keep the project root as the repository root.
4. Add the following environment variables in Vercel:
   - `DATABASE_URL`
   - `SECRET_KEY`
   - `CRON_SECRET`
   - `GROQ_API_KEY`
   - `GROQ_MODEL`
5. Run `python migrations.py` once from `backend/` with `DATABASE_URL` set for the target database.
6. Deploy the project.

Database migrations run as a one-time deployment step, not when a Vercel serverless function starts. This avoids repeating schema and data cleanup work on cold starts.

`CORS_ORIGINS` is optional for same-project Vercel deployment. Set it only when the frontend and backend use separate domains.

Use values that are different from repository examples. Generate secrets locally and store them only in Vercel and local environment files.

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

## Security

- Environment files and private credentials are ignored by Git
- Passwords are hashed before database storage
- Protected API routes require JWT bearer authentication
- Database and API secrets must be configured outside the source code
- CORS and security response headers are configured in the backend
- The chatbot knowledge base is stored on the backend

## Project Structure

```text
backend/       FastAPI application, routes, models, migrations, and utilities
frontend/      React and Vite application
api/           Vercel Python serverless entry point
vercel.json    Vercel build, routing, and cron configuration
```

## Available Commands

```powershell
npm --prefix frontend run dev
npm --prefix frontend run build
npm --prefix frontend run lint
python -m compileall -q backend api
```

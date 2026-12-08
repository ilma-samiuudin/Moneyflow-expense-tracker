# MoneyFlow Expense Tracker

A personal finance app for tracking income, expenses, accounts, budgets, and recurring payments. It uses FastAPI and PostgreSQL on the backend, with React and Vite on the frontend.

## Start the app

In VS Code, open the project folder and run the **Start expense tracker** task. It starts the backend on port 8000 and the frontend on port 5173. If prompted, allow automatic tasks.

You can also start both servers from PowerShell:

```powershell
.\start-dev.ps1
```

To start them separately:

```powershell
# Backend
cd backend
python -m uvicorn main:app --port 8000 --host 0.0.0.0 --reload

# Frontend (open a second terminal)
cd frontend
npm run dev
```

## First-time setup

Install the backend and frontend dependencies, then create the database tables:

```powershell
cd backend
pip install -r requirements.txt
python migrations.py

cd ..\frontend
npm install
```

Set `DATABASE_URL` and `SECRET_KEY` in `backend/.env`. Use `backend/.env.example` as a template. After pulling an update that changes the database schema, run `python migrations.py` from the `backend` folder before starting the API.

## Website chatbot

The chat button is available on the login, registration, and signed-in pages. The Groq API key and chatbot knowledge base stay on the backend.

1. Install the backend dependencies from the project root:

   ```powershell
   cd backend
   pip install -r requirements.txt
   ```

2. Copy `backend/.env.example` to `backend/.env` if you have not created the file yet. Add `GROQ_API_KEY=your_key_here` and keep your existing `DATABASE_URL` and `SECRET_KEY`. The default model is `openai/gpt-oss-120b`. To use another model supported by your Groq account, set `GROQ_MODEL` in `backend/.env`. Do not put the API key in a frontend environment file.

3. Copy `backend/knowledge_base.example.txt` to `backend/knowledge_base.txt` and add the website information you want the chatbot to use. This private file is ignored by Git. Only include information you are comfortable sending to Groq when a visitor asks a question.

4. Start the app and select the chat button in the bottom-right corner. The frontend sends messages through Vite to the FastAPI `/chat` endpoint. Login is not required.

The chatbot is asked to use only the knowledge base and a fixed fallback when information is missing. This guides its responses but cannot guarantee that every answer will be accurate.

## How the frontend connects

The frontend sends API requests to `/api/...`. Vite forwards them to the backend at `127.0.0.1:8000`, so local development does not require CORS configuration. To connect directly to the backend instead, set `VITE_API_URL=http://127.0.0.1:8000` in `frontend/.env`.

Login sessions are stored in the browser for 30 days by default. Change `ACCESS_TOKEN_EXPIRE_MINUTES` to use a different duration.

## Deploy to Render with Neon

The root `render.yaml` defines a free Render web service for the FastAPI backend and a free static site for the frontend. The frontend is configured to call the backend, and the backend allows requests from the deployed frontend.

1. Create a PostgreSQL database on Neon and copy its connection string. Keep this value private.
2. In Render, choose **New > Blueprint** and connect this GitHub repository on the `master` branch.
3. When Render requests `DATABASE_URL`, paste the Neon connection string. Render generates `SECRET_KEY` automatically.
4. Deploy the Blueprint. Do not commit the Neon connection string or add it to `backend/.env.example`.

The backend runs `migrations.py` when it starts. Render's free web service can sleep when idle, so the first request after inactivity may take longer. Check Neon's free-plan limits and keep database backups; free-plan availability and limits can change.

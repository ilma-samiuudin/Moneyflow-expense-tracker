# Expense Tracker

Personal expense tracker — FastAPI + Neon PostgreSQL backend, React + Vite + Tailwind v4 frontend.

## Roz start karna

Sabse aasan tareeqa (VS Code): project folder kholo — `Start expense tracker` task khud chal jata hai
aur backend (8000) + frontend (5173) dono start ho jate hain. Ek dafa "Allow automatic tasks" par
Allow karna hoga.

Ya terminal me:

```powershell
.\start-dev.ps1
```

Isse do window khulti hain: backend `http://127.0.0.1:8000` par aur frontend `http://localhost:5173` par.

## Alag alag chalana

```powershell
# backend
cd backend
python -m uvicorn main:app --port 8000 --host 0.0.0.0 --reload

# frontend (doosri terminal)
cd frontend
npm run dev
```

## Setup (sirf pehli dafa)

```powershell
cd backend
pip install -r requirements.txt
python migrations.py          # tables + indexes

cd ..\frontend
npm install
```

After pulling a code update that changes the database schema, run `python migrations.py` again from `backend` before starting the API. This applies account/category budget fields and safely consolidates duplicate category and notification rows.

`backend/.env` me `DATABASE_URL` aur `SECRET_KEY` hona zaroori hai (`.env.example` dekho).

## Website information chatbot

The floating chat button is available on login, registration, and signed-in pages. Its Groq API key and knowledge base stay in the backend.

1. From the project root, install the backend dependencies (this includes the official `groq` Python package):

   ```powershell
   cd backend
   pip install -r requirements.txt
   ```

2. If `backend/.env` does not exist, copy `backend/.env.example` to `backend/.env`. Otherwise, edit the existing file and add `GROQ_API_KEY=your_key_here`; preserve its current `DATABASE_URL` and `SECRET_KEY`. The default model is `openai/gpt-oss-120b`. Never put the key in a frontend environment file.

Groq shut down `llama-3.3-70b-versatile` for free and developer tiers on August 16, 2026, which is why the app now defaults to its listed replacement, `openai/gpt-oss-120b`. Enterprise accounts with committed spend can still use the Llama model by setting `GROQ_MODEL=llama-3.3-70b-versatile`. See [Groq's supported models](https://console.groq.com/docs/models) and [deprecation notes](https://console.groq.com/docs/deprecations).

3. Copy `backend/knowledge_base.example.txt` to `backend/knowledge_base.txt` and replace its prompts with the website information and personal experience you want to share. This private file is ignored by Git. Only include information you are comfortable sending to Groq's API when a visitor asks a question.

4. Start the app as usual with `./start-dev.ps1` and use the chat button in the bottom-right corner. The frontend sends messages to `POST /api/chat` through Vite; FastAPI serves that as `POST /chat` without requiring a login.

The assistant is instructed to answer only from `backend/knowledge_base.txt` and to use a fixed fallback when the information is missing. This prompt-based restriction guides model behavior but cannot guarantee that an AI model will never produce an unsupported answer.

## Kaise connect hota hai

Frontend `/api/...` par request bhejta hai, Vite dev server usko backend (`127.0.0.1:8000`) par proxy
karta hai. Is liye CORS ka masla nahi aata aur kisi bhi host/IP se kholne par bhi kaam karta hai.
Direct backend use karna ho to `frontend/.env` me `VITE_API_URL=http://127.0.0.1:8000` set kar do.

Login session 30 din tak localStorage me rehta hai (`ACCESS_TOKEN_EXPIRE_MINUTES`), is liye project
dobara kholne par seedha dashboard khulta hai.

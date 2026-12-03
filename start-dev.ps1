# Expense Tracker - ek command me dono server

$root = $PSScriptRoot

Write-Host "Backend start ho raha hai (port 8000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "cd '$root\backend'; python -m uvicorn main:app --port 8000 --host 0.0.0.0 --reload"
)

Start-Sleep -Seconds 4

Write-Host "Frontend start ho raha hai (port 5173)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "cd '$root\frontend'; npm run dev"
)

Start-Sleep -Seconds 8

Write-Host "Browser khul raha hai: http://localhost:5173" -ForegroundColor Green
Start-Process "http://localhost:5173"

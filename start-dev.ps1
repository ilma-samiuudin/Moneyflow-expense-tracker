# Start the backend and frontend servers.

$root = $PSScriptRoot
$python = Join-Path $root ".venv\Scripts\python.exe"
if (-not (Test-Path $python)) {
    $python = "python"
}

Write-Host "Starting the backend on port 8000..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "cd '$root\backend'; & '$python' -m uvicorn main:app --port 8000 --host 0.0.0.0 --reload"
)

Start-Sleep -Seconds 4

Write-Host "Starting the frontend on port 5173..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "cd '$root\frontend'; npm run dev"
)

Start-Sleep -Seconds 8

Write-Host "Opening the app: http://localhost:5173" -ForegroundColor Green
Start-Process "http://localhost:5173"

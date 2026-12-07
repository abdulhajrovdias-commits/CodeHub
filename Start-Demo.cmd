@echo off
setlocal
cd /d "%~dp0"
docker info >nul 2>&1 || goto failed
if not exist .env powershell -NoProfile -Command "$r=[System.Security.Cryptography.RandomNumberGenerator]::Create();$b=New-Object byte[] 32;$r.GetBytes($b);$r.Dispose();Set-Content -Encoding ascii .env ('CODEHUB_DB_PASSWORD='+[BitConverter]::ToString($b).Replace('-',''))"
docker compose up -d --build || goto failed
docker compose exec -T web node -e "(async()=>{for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:3000/login')).ok)return}catch{}await new Promise(r=>setTimeout(r,1000))}process.exit(1)})()" || goto failed
docker compose exec web node scripts/demo.mjs || goto failed
docker compose exec web npm run seed || goto failed
start "" http://localhost:3000
pause
exit /b 0
:failed
echo Check Docker or the error above. Existing database is preserved.
pause
exit /b 1

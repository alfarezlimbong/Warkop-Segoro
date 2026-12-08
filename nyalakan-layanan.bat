@echo off
cd /d "%~dp0"
echo Menyalakan MySQL, Layanan AI, dan Backend Segoro 401...
call pm2 start ecosystem.config.cjs
call pm2 save
echo.
echo Status layanan saat ini:
call pm2 list
echo.
echo Frontend (jika belum jalan): jalankan "npm run dev" di terminal terpisah.
pause

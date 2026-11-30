@echo off
cd /d "%~dp0.."
echo Seeding database with demo data...
cd server
node scripts/seed.js
cd ..
pause

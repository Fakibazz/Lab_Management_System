@echo off
setlocal
cd /d "%~dp0backend"
if not exist .env copy .env.example .env
 echo Installing backend packages...
call npm install
if errorlevel 1 goto failed
 echo Starting PostgreSQL...
call docker compose up -d
if errorlevel 1 goto failed
 echo Generating Prisma client...
call npx prisma generate
if errorlevel 1 goto failed
 echo Creating database tables...
call npm run db:push
if errorlevel 1 goto failed
 echo Loading demo data...
call npm run db:seed
if errorlevel 1 goto failed
 echo Starting Lab Management System...
call npm start
goto end
:failed
echo.
echo Setup failed. Read the error above and check README.md.
pause
:end
endlocal

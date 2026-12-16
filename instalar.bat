@echo off
chcp 65001 >nul
title iPatrimonio - instalación
cd /d "%~dp0"
echo.
echo === iPatrimonio: instalación en Windows ===
echo.
where node >nul 2>nul || (echo No se encontró Node.js. Instálelo desde https://nodejs.org ^(versión LTS 22 o superior^) y vuelva a ejecutar este archivo. & pause & exit /b 1)
for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 22 (echo Se necesita Node.js 22 o superior. Tiene la versión %NODEMAJOR%. & pause & exit /b 1)
echo 1/3 Instalando dependencias...
call npm install --omit=dev || (echo Falló npm install. Revise su conexión a internet. & pause & exit /b 1)
if not exist .env (
  copy .env.example .env >nul
  echo 2/3 Se creó el archivo .env. Ábralo con el Bloc de notas, complete DB_PASSWORD y, si va a usar Google, GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET.
  notepad .env
) else (echo 2/3 El archivo .env ya existe.)
echo 3/3 Verificando MySQL...
call npm run verificar-mysql || (echo. & echo Revise que MySQL esté encendido y que los datos de .env sean correctos. Ver LEEME.md & pause & exit /b 1)
echo.
echo Listo. Para iniciar la app ejecute:  npm start   y abra http://localhost:3000
pause

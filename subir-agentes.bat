@echo off
cd /d "%~dp0"
echo Subiendo los agentes a iPatrimonio...
echo.
git add .env.example LEEME.md package.json database/schema.mysql.sql docs/AGENTES.md src/agentes.js src/app.js src/cambios.js public/index.html public/sw.js public/voces test/agentes.test.js test/fake-ia.js test/e2e_agentes.py
if errorlevel 1 goto mal
git commit -m "Agentes: Director, Brick y Legacy"
git push
if errorlevel 1 goto mal
echo.
echo LISTO. En unos minutos se actualiza la app publicada.
pause
exit /b 0
:mal
echo.
echo NO SE PUDO SUBIR. Saca una foto de esta ventana y mandasela a Claude.
pause
exit /b 1

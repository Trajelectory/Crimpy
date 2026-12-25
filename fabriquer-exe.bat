@echo off
setlocal
cd /d "%~dp0"
rem Fabrique dist\Crimpy.exe. Les outils vivent hors du dossier du projet.
set "VENV=%LOCALAPPDATA%\Crimpy\venv-exe"
if exist "%VENV%\Scripts\python.exe" goto paquets
py -3 -m venv "%VENV%" 2>nul || python -m venv "%VENV%"
if not exist "%VENV%\Scripts\python.exe" (
  echo Python 3.10 ou plus est introuvable. Installe-le depuis python.org puis relance.
  pause
  exit /b 1
)
:paquets
"%VENV%\Scripts\python.exe" -m pip install -q -r requirements.txt pyinstaller || goto rate
"%VENV%\Scripts\python.exe" -m PyInstaller --noconfirm --clean --workpath "%TEMP%\crimpy-build" crimpy.spec || goto rate
echo.
echo Termine : dist\Crimpy.exe
pause
exit /b 0
:rate
echo La fabrication a echoue.
pause
exit /b 1

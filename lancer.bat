@echo off
setlocal
cd /d "%~dp0"
rem L'environnement Python vit hors du dossier du projet, pour ne pas etre synchronise par Dropbox.
set "VENV=%LOCALAPPDATA%\Crimpy\venv"
if exist "%VENV%\Scripts\python.exe" goto paquets
echo Premiere installation...
py -3 -m venv "%VENV%" 2>nul || python -m venv "%VENV%"
if not exist "%VENV%\Scripts\python.exe" (
  echo Python 3.10 ou plus est introuvable. Installe-le depuis python.org puis relance.
  pause
  exit /b 1
)
:paquets
"%VENV%\Scripts\python.exe" -c "import flask, yaml" 2>nul || "%VENV%\Scripts\python.exe" -m pip install -r requirements.txt
"%VENV%\Scripts\python.exe" app.py
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul && (set PY=py -3) || (set PY=python)
%PY% -c "import sys; sys.exit(sys.version_info < (3,11))" 2>nul || (echo Python 3.11 or newer is needed. Install it from https://www.python.org/downloads/ and tick "Add Python to PATH". & pause & exit /b 1)
if not exist .venv\Scripts\python.exe (echo First run: installing. This needs internet and takes a few minutes. & %PY% -m venv .venv || (pause & exit /b 1))
if not exist .venv\ready (.venv\Scripts\python -m pip install -q --disable-pip-version-check -r requirements.txt && echo ok> .venv\ready || (echo Install failed. Check the internet and run this again. & pause & exit /b 1))
.venv\Scripts\python manage.py start --open --phones %*
pause

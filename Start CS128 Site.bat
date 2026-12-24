@echo off
rem Double-click to start the CS 128 study site. Keep the window open while you study.
cd /d "%~dp0"
set "PY=python"
where py >nul 2>nul && set "PY=py -3"
%PY% server.py %* --open
if errorlevel 1 pause

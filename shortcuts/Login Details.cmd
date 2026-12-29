@echo off
cd /d "%~dp0.."
powershell.exe -NoProfile -File "%~dp0..\tools\PrintShare.ps1" Login
if errorlevel 1 pause

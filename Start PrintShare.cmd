@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0tools\PrintShare.ps1" Start
if errorlevel 1 pause

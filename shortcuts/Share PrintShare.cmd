@echo off
cd /d "%~dp0.."
powershell.exe -NoProfile -File "%~dp0..\tools\PrintShare.ps1" Share
if errorlevel 1 pause

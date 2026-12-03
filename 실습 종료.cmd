@echo off
chcp 65001 >nul
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\learning.ps1" stop
if errorlevel 1 (
  pause
  exit /b 1
)

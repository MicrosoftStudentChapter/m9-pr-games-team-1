@echo off
rem double click on Windows
title Space Runners
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stall\server.ps1" %*
if errorlevel 1 pause

@echo off
title TaskMaster - Build
cd /d "%~dp0"
echo.
echo  Building TaskMaster Windows installer...
echo  Output will be in: release\
echo.
call npm install --no-fund --no-audit
call npm run build
echo.
echo  Done! Check the release\ folder for the installer.
pause

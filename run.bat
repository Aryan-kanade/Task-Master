@echo off
title TaskMaster - Dev Mode
cd /d "%~dp0"
echo.
echo  Starting TaskMaster in development mode...
echo  (Hot reload enabled)
echo.
call npm install --no-fund --no-audit
call npm start

@echo off
title TaskMaster - Clear Data
echo.
echo  This will delete ALL TaskMaster data:
echo  - Tasks, notes, analytics
echo  - API key (you will need to re-enter it)
echo.
set /p CONFIRM=Type YES to confirm: 
if /i "%CONFIRM%" NEQ "YES" (
    echo  Cancelled.
    pause & exit /b 0
)
echo.
echo  Clearing data...
if exist "%APPDATA%\taskmaster" (
    del /f /q "%APPDATA%\taskmaster\taskmaster.db" 2>nul
    del /f /q "%APPDATA%\taskmaster\ai_config.json" 2>nul
    echo  Done! All data cleared.
) else (
    echo  No data found.
)
echo.
pause

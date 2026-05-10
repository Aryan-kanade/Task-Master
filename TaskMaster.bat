@echo off
title TaskMaster
cd /d "%~dp0"

:: ── Check Node.js ────────────────────────────────────────────────────────
node --version >nul 2>&1
if errorlevel 1 (
    echo.
    echo  [!] Node.js not installed. Download: https://nodejs.org
    echo.
    start https://nodejs.org/en/download
    pause
    exit /b 1
)

:: ── Install packages if needed ──────────────────────────────────────────
if not exist "node_modules\electron\dist\electron.exe" (
    echo.
    echo  [1/3] Installing packages... (first run only ~3 min)
    echo.
    call npm install --no-fund --no-audit
    if errorlevel 1 (
        echo  [!] npm install failed.
        pause & exit /b 1
    )
)

:: ── Build renderer if needed ────────────────────────────────────────────
if not exist "dist\index.html" (
    echo.
    echo  [2/3] Building app...
    echo.
    call npm run build:renderer
    if errorlevel 1 (
        echo  [!] Build failed.
        pause & exit /b 1
    )
)

:: ── Wipe all data (tasks, board, API key) — fresh start every run ────────
echo  Clearing all previous data...

:: Delete the SQLite database (tasks, board, notes, analytics)
if exist "%APPDATA%\TaskMaster\taskmaster.db" (
    del /f /q "%APPDATA%\TaskMaster\taskmaster.db" >nul 2>&1
)

:: Delete the AI config file (API key + provider)
if exist "%APPDATA%\TaskMaster\ai_config.json" (
    del /f /q "%APPDATA%\TaskMaster\ai_config.json" >nul 2>&1
)

:: Delete the installed flag so the app also runs its own first-run wipe
if exist ".installed" (
    del /f /q ".installed" >nul 2>&1
)

echo  [OK] Data cleared.

:: ── Desktop shortcut ────────────────────────────────────────────────────
echo  [3/3] Checking desktop shortcut...

set "APPDIR=%~dp0"
if "%APPDIR:~-1%"=="\" set "APPDIR=%APPDIR:~0,-1%"

if not exist "%USERPROFILE%\Desktop\TaskMaster.lnk" (
    set "PS1=%TEMP%\mk_tm_sc.ps1"
    set "ELEC=%APPDIR%\node_modules\electron\dist\electron.exe"
    set "MAIN=%APPDIR%\src\main\main.js"
    set "ICO=%APPDIR%\public\icon.ico"
    set "LNK=%USERPROFILE%\Desktop\TaskMaster.lnk"

    call :make_shortcut
    echo  [OK] Desktop shortcut created!
) else (
    echo  [OK] Desktop shortcut already exists.
)

:: ── Launch ───────────────────────────────────────────────────────────────
echo.
echo  ============================================
echo   Setup complete! Launching TaskMaster...
echo  ============================================
echo.

set "NODE_ENV=production"
start "" "%APPDIR%\node_modules\electron\dist\electron.exe" "%APPDIR%\src\main\main.js"
goto :eof

:: ── Subroutine: write and run the PowerShell shortcut script ─────────────
:make_shortcut
echo $ws = New-Object -ComObject WScript.Shell > "%PS1%"
echo $lnk = $ws.CreateShortcut('%LNK%') >> "%PS1%"
echo $lnk.TargetPath = '%ELEC%' >> "%PS1%"
echo $lnk.Arguments = '"%MAIN%"' >> "%PS1%"
echo $lnk.IconLocation = '%ICO%,0' >> "%PS1%"
echo $lnk.WorkingDirectory = '%APPDIR%' >> "%PS1%"
echo $lnk.Description = 'TaskMaster - AI Task Manager' >> "%PS1%"
echo $lnk.WindowStyle = 1 >> "%PS1%"
echo $lnk.Save() >> "%PS1%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"
del "%PS1%" >nul 2>&1
goto :eof

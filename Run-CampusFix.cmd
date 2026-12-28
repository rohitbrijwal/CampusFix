@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.13 or later, then try again. & pause & exit /b 1)
where npm.cmd >nul 2>&1 || (echo Install npm with Node.js, then try again. & pause & exit /b 1)
if not exist node_modules\.bin\vinext.cmd (
  call npm.cmd run install:ci
  if errorlevel 1 goto failure
)
call npm.cmd run build
if errorlevel 1 goto failure
node scripts/local-demo.mjs
if errorlevel 1 goto failure
exit /b 0
:failure
echo Review the error above. See README.md for setup instructions.
pause
exit /b 1

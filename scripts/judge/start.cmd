@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 goto extract
if not exist "scripts\judge\start.cjs" goto extract
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Can Node.js 20 tro len. Cai Node.js roi mo lai file nay.
  pause
  exit /b 1
)
node -e "if (+process.versions.node.split('.')[0] < 20) process.exit(1)"
if errorlevel 1 (
  echo Can Node.js 20 tro len.
  pause
  exit /b 1
)
chcp 65001 >nul
node scripts\judge\start.cjs
if errorlevel 1 (
  pause
  exit /b 1
)
exit /b 0

:extract
echo Chua giai nen day du goi EchoLac.
echo Dong cua so nay, bam chuot phai vao file ZIP va chon Extract All.
echo Mo thu muc da giai nen, sau do bam dup BAT-DAU.cmd.
pause
exit /b 1

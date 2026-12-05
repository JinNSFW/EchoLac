@echo off
setlocal
cd /d "%~dp0"
echo Dong cua so chay EchoLac truoc khi tiep tuc.
echo Du lieu Admin va bai soan se duoc chuyen sang mot ban sao luu.
choice /C YN /M "Dat lai du lieu mau"
if errorlevel 2 exit /b 0
node scripts\judge\reset.cjs
if errorlevel 1 (
  echo Chua dat lai duoc. Kiem tra Node.js va dong ban EchoLac dang chay.
) else (
  echo Xong. Mo lai BAT-DAU.cmd. Tien do hoc vien co the dat lai trong Ho so.
)
pause

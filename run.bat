@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title SERVER VIDEOTRON PTSP - PENGADILAN NEGERI SUNGGUMINASA KELAS IA
color 0A

cd /d "%~dp0"

echo ========================================================================
echo    SERVER VIDEOTRON ^& ANTREAN PTSP
echo    PENGADILAN NEGERI SUNGGUMINASA KELAS IA
echo ========================================================================
echo.

:: 1. Pastikan Node.js terpasang
where node >nul 2>&1
if errorlevel 1 (
    color 0C
    echo [ERROR] Node.js belum terpasang di komputer ini!
    echo Silakan instal Node.js LTS dari https://nodejs.org lalu coba lagi.
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Node.js terdeteksi: %NODE_VER%

:: 2. Cek apakah port 3000 sudah aktif (mencegah double-run bentrok)
netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>&1
if not errorlevel 1 (
    color 0E
    echo.
    echo [INFO] Server Videotron PTSP SUDAH BERJALAN di port 3000!
    echo Membuka tampilan Videotron di browser...
    start "" "http://localhost:3000/"
    echo.
    echo Tutup jendela server yang lama terlebih dahulu jika ingin restart.
    timeout /t 6 >nul
    exit /b 0
)

:: 3. Instal paket otomatis jika baru pindah ke laptop/PC baru
if not exist "backend\node_modules" (
    echo.
    echo [SETUP] Memasang library backend...
    pushd backend
    call npm install
    popd
    if errorlevel 1 (
        color 0C
        echo [ERROR] Gagal menginstal library backend. Periksa koneksi internet.
        pause
        exit /b 1
    )
)

if not exist "frontend\dist\index.html" (
    if not exist "frontend\node_modules" (
        echo.
        echo [SETUP] Memasang library frontend...
        pushd frontend
        call npm install
        popd
        if errorlevel 1 (
            color 0C
            echo [ERROR] Gagal menginstal library frontend. Periksa koneksi internet.
            pause
            exit /b 1
        )
    )
    echo.
    echo [BUILD] Membangun tampilan frontend produksi...
    pushd frontend
    call npm run build
    popd
    if errorlevel 1 (
        color 0C
        echo [ERROR] Gagal build frontend.
        pause
        exit /b 1
    )
)

echo.
echo ------------------------------------------------------------------------
echo  ALAMAT AKSES LOKAL:
echo    Layar Videotron : http://localhost:3000/
echo    Kios Antrean    : http://localhost:3000/antrean
echo    Meja Operator   : http://localhost:3000/operator/ecourt
echo    Super Admin     : http://localhost:3000/admin
echo    Status Server   : http://localhost:3000/api/health
echo ------------------------------------------------------------------------
echo  Alamat IP LAN untuk TV / PC Meja lain akan tampil di bawah ini.
echo  JANGAN tutup jendela ini selama pelayanan PTSP berlangsung!
echo  Tekan Ctrl+C lalu Y untuk mematikan server.
echo ------------------------------------------------------------------------
echo.

:: Buka browser otomatis 3 detik setelah server mulai
start /b cmd /c "ping -n 4 127.0.0.1 >nul && start http://localhost:3000/"

:LOOP_SERVER
node backend\src\app.js
set EXIT_CODE=%ERRORLEVEL%
echo.
echo [PERINGATAN] Server berhenti (kode: %EXIT_CODE%).
echo Menyalakan ulang otomatis dalam 3 detik... (Tekan Ctrl+C untuk batal)
timeout /t 3 /nobreak >nul
goto LOOP_SERVER

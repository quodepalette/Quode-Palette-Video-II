@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Quode Palette Video - build Windows installer

echo ============================================================
echo   Quode Palette Video  -  Windows build  (Rust + Tauri + NSIS)
echo ============================================================

rem ---- 1. tools -------------------------------------------------
where cargo >nul 2>nul || ( echo [!] Rust not found. Install it from https://rustup.rs and re-run. & goto :fail )
where link >nul 2>nul
if errorlevel 1 echo [i] If the build fails with "linker link.exe not found", install "Desktop development with C++" from Visual Studio Build Tools.

set "MAKENSIS="
where makensis >nul 2>nul && set "MAKENSIS=makensis"
if not defined MAKENSIS if exist "%ProgramFiles(x86)%\NSIS\makensis.exe" set "MAKENSIS=%ProgramFiles(x86)%\NSIS\makensis.exe"
if not defined MAKENSIS if exist "%ProgramFiles%\NSIS\makensis.exe" set "MAKENSIS=%ProgramFiles%\NSIS\makensis.exe"
if not defined MAKENSIS ( echo [!] NSIS not found. Install it: winget install NSIS.NSIS  ^(or https://nsis.sourceforge.io^) & goto :fail )

cargo tauri --version >nul 2>nul
if errorlevel 1 (
  echo [..] Installing the Tauri CLI ^(one time, a few minutes^)
  cargo install tauri-cli --version "^2" --locked || goto :fail
)

rem ---- 2. version from tauri.conf.json -----------------------------
for /f "usebackq delims=" %%v in (`powershell -NoProfile -Command "(Get-Content src-tauri\tauri.conf.json -Raw | ConvertFrom-Json).version"`) do set "VERSION=%%v"
if not defined VERSION set "VERSION=1.0.0"
rem installer uses a 4-part version (1.0.0 -> 1.0.0.0)
set "VDOTS=%VERSION:.= %"
set /a VN=0
for %%a in (%VDOTS%) do set /a VN+=1
if %VN% LSS 4 set "VERSION=%VERSION%.0"
echo [i] Version %VERSION%

rem ---- 3. app icon sanity check (must be the Quode Palette logo) -----------
if not exist "src-tauri\icons\icon.ico" ( echo [!] src-tauri\icons\icon.ico missing & goto :fail )
if not exist "installer\icon.ico" copy /y "src-tauri\icons\icon.ico" "installer\icon.ico" >nul

rem ---- 3b. ffmpeg: the codec engine (plays every format; bundled into the installer) --------
set "FFDIR=%CD%\src-tauri\ffmpeg"
if exist "%FFDIR%\ffmpeg.exe" if exist "%FFDIR%\ffprobe.exe" goto :ffready
echo [..] Downloading ffmpeg ^(one time, about 90 MB^)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $z=Join-Path $env:TEMP 'qpv-ffmpeg.zip'; $x=Join-Path $env:TEMP 'qpv-ffmpeg'; Invoke-WebRequest 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip' -OutFile $z; if (Test-Path $x) { Remove-Item $x -Recurse -Force }; Expand-Archive $z $x; $b=(Get-ChildItem $x -Recurse -Filter ffmpeg.exe | Select-Object -First 1).Directory.FullName; New-Item -ItemType Directory -Force '%FFDIR%' | Out-Null; Copy-Item (Join-Path $b 'ffmpeg.exe'), (Join-Path $b 'ffprobe.exe') '%FFDIR%'; Get-ChildItem (Split-Path $b -Parent) -Filter 'LICENSE*' | Copy-Item -Destination '%FFDIR%'; Remove-Item $z -Force; Remove-Item $x -Recurse -Force"
if errorlevel 1 echo [!] Could not download ffmpeg. Download "ffmpeg-release-essentials.zip" from gyan.dev, and put ffmpeg.exe + ffprobe.exe into src-tauri\ffmpeg
:ffready
set "FFARG="
if exist "%FFDIR%\ffmpeg.exe" if exist "%FFDIR%\ffprobe.exe" set "FFARG=/DFFMPEG_DIR=%FFDIR%"
if not defined FFARG echo [!] Building WITHOUT ffmpeg: AVI/WMV/HEVC/AC3 files will not play.

rem ---- 3c. mpv: the video engine (plays everything VLC plays; bundled into the installer) --------
set "MPVDIR=%CD%\src-tauri\mpv"
if exist "%MPVDIR%\mpv.exe" goto :mpvready
echo [..] Downloading mpv ^(one time, about 100 MB^)
powershell -NoProfile -ExecutionPolicy Bypass -File "%CD%\get-mpv.ps1" "%MPVDIR%"
if errorlevel 1 echo [!] Could not download mpv. Get an "mpv-x86_64" build from https://github.com/shinchiro/mpv-winbuild-cmake/releases , unpack it and put its files into src-tauri\mpv
:mpvready
set "MPVARG="
if exist "%MPVDIR%\mpv.exe" set "MPVARG=/DMPV_DIR=%MPVDIR%"
if not defined MPVARG echo [!] Building WITHOUT mpv: the app falls back to the built-in player.

rem ---- 4. build the release exe (no Tauri bundler: NSIS below makes the installer) ----
echo [..] Building the app ^(first build takes several minutes^)
pushd src-tauri
cargo tauri build --no-bundle || ( popd & goto :fail )
popd
set "EXE=%CD%\src-tauri\target\release\quode-palette-video.exe"
if not exist "%EXE%" ( echo [!] %EXE% not found & goto :fail )

rem ---- 5. installer with makensis ------------------------------------
if not exist dist mkdir dist
set "OUT=%CD%\dist\Quode-Palette-Video-Setup-%VERSION%.exe"
echo [..] Creating installer
"%MAKENSIS%" /V2 /DVERSION=%VERSION% "/DEXE_PATH=%EXE%" "/DOUT_FILE=%OUT%" %FFARG% %MPVARG% installer\installer.nsi || goto :fail

echo.
echo ============================================================
echo   Done:  %OUT%
echo ============================================================
explorer /select,"%OUT%"
exit /b 0

:fail
echo.
echo Build failed. Scroll up for the first error.
pause
exit /b 1

; Quode Palette Video - Windows installer (NSIS 3, Unicode).
; Built by build.bat:  makensis /DVERSION=1.0.0.0 /DEXE_PATH=<release exe> /DOUT_FILE=<setup exe> [/DFFMPEG_DIR=<dir with ffmpeg.exe, ffprobe.exe>] installer\installer.nsi
; Installs per-user (no admin prompt) with the Quode Palette logo on the installer, uninstaller, shortcuts and file icon.

Unicode true
SetCompressor /SOLID lzma

!ifndef VERSION
  !define VERSION "1.0.0.0"
!endif
!ifndef EXE_PATH
  !error "Pass /DEXE_PATH=<path to quode-palette-video.exe>"
!endif
!ifndef OUT_FILE
  !define OUT_FILE "Quode-Palette-Video-Setup-${VERSION}.exe"
!endif

!define APP_NAME   "Quode Palette Video"
!define APP_EXE    "Quode-Palette-Video.exe"
!define PROG_ID    "QuodePalette.Video"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuodePaletteVideo"
!define WV2_GUID   "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"

Name "${APP_NAME}"
OutFile "${OUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\${APP_NAME}"
InstallDirRegKey HKCU "Software\QuodePaletteVideo" "InstallDir"
RequestExecutionLevel user
BrandingText "${APP_NAME} ${VERSION}"
ShowInstDetails nevershow
ShowUninstDetails nevershow

; ---- the app logo, not the NSIS default ----
Icon   "icon.ico"
UninstallIcon "icon.ico"

VIProductVersion "${VERSION}"
VIAddVersionKey "ProductName"     "${APP_NAME}"
VIAddVersionKey "FileDescription" "${APP_NAME} Setup"
VIAddVersionKey "FileVersion"     "${VERSION}"
VIAddVersionKey "ProductVersion"  "${VERSION}"
VIAddVersionKey "LegalCopyright"  "Quode Palette"

!include "MUI2.nsh"
!include "LogicLib.nsh"

!define MUI_ICON   "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP   "header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "header.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP   "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_BGCOLOR "0A0B10"
!define MUI_TEXTCOLOR "EEF0F6"
!define MUI_WELCOMEPAGE_TITLE "Welcome to ${APP_NAME}"
!define MUI_WELCOMEPAGE_TEXT "This will install ${APP_NAME} ${VERSION} on your computer.$\r$\n$\r$\nA modern, dark video player with folders, playlists, subtitles and hidden files.$\r$\n$\r$\nClick Next to continue."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Start ${APP_NAME}"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
; must be defined right before the page it belongs to (MUI2 applies it to the NEXT page inserted)
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishShow
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; Must come AFTER MUI_PAGE_FINISH: that macro is what declares $mui.FinishPage.Run.
; The "Start ..." checkbox is drawn by Windows theming (black text on our dark page): switch the theme off for it and colour it.
Function FinishShow
  System::Call 'uxtheme::SetWindowTheme(i $mui.FinishPage.Run, w " ", w " ")'
  SetCtlColors $mui.FinishPage.Run "EEF0F6" "0A0B10"
FunctionEnd

; Windows 10/11 ship the WebView2 runtime; fetch it only if it is really missing.
Function EnsureWebView2
  ReadRegStr $0 HKLM "SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\${WV2_GUID}" "pv"
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\Microsoft\EdgeUpdate\Clients\${WV2_GUID}" "pv"
  ${EndIf}
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    DetailPrint "Installing Microsoft WebView2 runtime..."
    nsExec::ExecToLog 'powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest https://go.microsoft.com/fwlink/p/?LinkId=2124703 -OutFile $$env:TEMP\MicrosoftEdgeWebview2Setup.exe"'
    ${If} ${FileExists} "$TEMP\MicrosoftEdgeWebview2Setup.exe"
      ExecWait '"$TEMP\MicrosoftEdgeWebview2Setup.exe" /silent /install'
      Delete "$TEMP\MicrosoftEdgeWebview2Setup.exe"
    ${Else}
      MessageBox MB_OK|MB_ICONEXCLAMATION "${APP_NAME} needs the Microsoft WebView2 runtime and it could not be downloaded.$\r$\nInstall it from https://developer.microsoft.com/microsoft-edge/webview2/ and start ${APP_NAME} again."
    ${EndIf}
  ${EndIf}
FunctionEnd

; "Open with" support for the common video types (does not take over your default player)
!macro Assoc EXT
  WriteRegStr HKCU "Software\Classes\.${EXT}\OpenWithProgids" "${PROG_ID}" ""
!macroend
!macro Unassoc EXT
  DeleteRegValue HKCU "Software\Classes\.${EXT}\OpenWithProgids" "${PROG_ID}"
!macroend

Section "Install"
  SetOutPath "$INSTDIR"
  ; closing a running copy so the exe can be replaced
  nsExec::Exec 'taskkill /F /IM "${APP_EXE}"'
  Sleep 400
  File "/oname=${APP_EXE}" "${EXE_PATH}"
  File "icon.ico"
!ifdef FFMPEG_DIR
  ; codec engine: plays AVI/WMV/HEVC/AC3/DTS ... that the built-in player cannot
  SetOutPath "$INSTDIR\ffmpeg"
  File "${FFMPEG_DIR}\ffmpeg.exe"
  File "${FFMPEG_DIR}\ffprobe.exe"
  File /nonfatal "${FFMPEG_DIR}\LICENSE*"
  SetOutPath "$INSTDIR"
!endif
!ifdef MPV_DIR
  ; video engine: mpv draws the picture, so every format plays like in VLC
  SetOutPath "$INSTDIR\mpv"
  File /r "${MPV_DIR}\*.*"
  SetOutPath "$INSTDIR"
!endif
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\icon.ico" 0
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\Uninstall ${APP_NAME}.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\icon.ico" 0
  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\icon.ico" 0

  WriteRegStr HKCU "Software\QuodePaletteVideo" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "Quode Palette"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1

  ; ProgID used by "Open with"
  WriteRegStr HKCU "Software\Classes\${PROG_ID}" "" "${APP_NAME} video"
  WriteRegStr HKCU "Software\Classes\${PROG_ID}\DefaultIcon" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\Classes\${PROG_ID}\shell\open\command" "" '"$INSTDIR\${APP_EXE}" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\${APP_EXE}\shell\open\command" "" '"$INSTDIR\${APP_EXE}" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\${APP_EXE}" "FriendlyAppName" "${APP_NAME}"
  !insertmacro Assoc "mp4"
  !insertmacro Assoc "m4v"
  !insertmacro Assoc "mkv"
  !insertmacro Assoc "webm"
  !insertmacro Assoc "mov"
  !insertmacro Assoc "avi"
  !insertmacro Assoc "wmv"
  !insertmacro Assoc "flv"
  !insertmacro Assoc "mpg"
  !insertmacro Assoc "mpeg"
  !insertmacro Assoc "3gp"
  !insertmacro Assoc "ts"
  !insertmacro Assoc "m2ts"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'

  Call EnsureWebView2
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM "${APP_EXE}"'
  Sleep 400
  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir /r "$INSTDIR\ffmpeg"
  RMDir /r "$INSTDIR\mpv"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\Uninstall ${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"
  Delete "$DESKTOP\${APP_NAME}.lnk"
  DeleteRegKey HKCU "${UNINST_KEY}"
  DeleteRegKey HKCU "Software\QuodePaletteVideo"
  DeleteRegKey HKCU "Software\Classes\${PROG_ID}"
  DeleteRegKey HKCU "Software\Classes\Applications\${APP_EXE}"
  !insertmacro Unassoc "mp4"
  !insertmacro Unassoc "m4v"
  !insertmacro Unassoc "mkv"
  !insertmacro Unassoc "webm"
  !insertmacro Unassoc "mov"
  !insertmacro Unassoc "avi"
  !insertmacro Unassoc "wmv"
  !insertmacro Unassoc "flv"
  !insertmacro Unassoc "mpg"
  !insertmacro Unassoc "mpeg"
  !insertmacro Unassoc "3gp"
  !insertmacro Unassoc "ts"
  !insertmacro Unassoc "m2ts"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ; your library, thumbnails and settings (%APPDATA%\com.joerl.video) are kept on purpose
SectionEnd

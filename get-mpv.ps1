# Downloads a Windows build of mpv (the video engine) into the folder given as the first argument.
# Used by build.bat. To do it by hand: unpack any "mpv-x86_64-*.7z" from
# https://github.com/shinchiro/mpv-winbuild-cmake/releases and copy its files (mpv.exe, *.dll) into src-tauri\mpv.
param([Parameter(Mandatory = $true)][string]$Dest)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'

if (Test-Path (Join-Path $Dest 'mpv.exe')) { return }

$rel = Invoke-RestMethod 'https://api.github.com/repos/shinchiro/mpv-winbuild-cmake/releases/latest' -Headers @{ 'User-Agent' = 'QuodePaletteVideo-build' }
$asset = $rel.assets | Where-Object { $_.name -match '^mpv-x86_64-\d{8}-git-[0-9a-f]+\.7z$' } | Select-Object -First 1
if (-not $asset) { throw 'No mpv-x86_64 archive found in the latest release.' }

$tmp = Join-Path $env:TEMP 'qpv-mpv'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Force $tmp | Out-Null
$arc = Join-Path $tmp $asset.name
Write-Host "    $($asset.name)"
Invoke-WebRequest $asset.browser_download_url -OutFile $arc

$x = Join-Path $tmp 'x'
New-Item -ItemType Directory -Force $x | Out-Null
# Windows 10/11 ships bsdtar, which reads .7z; fall back to 7-Zip when it cannot
& tar.exe -xf $arc -C $x 2>$null
if (-not (Get-ChildItem $x -Recurse -Filter mpv.exe -ErrorAction SilentlyContinue)) {
    $sz = (Get-Command 7z.exe -ErrorAction SilentlyContinue).Source
    if (-not $sz) { foreach ($p in "$env:ProgramFiles\7-Zip\7z.exe", "${env:ProgramFiles(x86)}\7-Zip\7z.exe") { if (Test-Path $p) { $sz = $p; break } } }
    if (-not $sz) { throw 'Could not unpack the .7z (install 7-Zip: winget install 7zip.7zip).' }
    & $sz x $arc "-o$x" -y | Out-Null
}
$exe = Get-ChildItem $x -Recurse -Filter mpv.exe | Select-Object -First 1
if (-not $exe) { throw 'mpv.exe not found in the archive.' }

# mpv.exe + its DLLs + the fonts config (not the docs, .bat helpers or mpv.com); version.txt lets the app know when a newer build exists
New-Item -ItemType Directory -Force $Dest | Out-Null
$root = $exe.Directory.FullName
Get-ChildItem $root -File | Where-Object { $_.Name -eq 'mpv.exe' -or $_.Extension -eq '.dll' } | Copy-Item -Destination $Dest
if (Test-Path (Join-Path $root 'mpv')) { Copy-Item (Join-Path $root 'mpv') $Dest -Recurse -Force }
Set-Content -Path (Join-Path $Dest 'version.txt') -Value $rel.tag_name -Encoding ASCII
Remove-Item $tmp -Recurse -Force
Write-Host '    mpv ready.'

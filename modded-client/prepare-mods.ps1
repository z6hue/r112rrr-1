$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$mods = Join-Path $root 'mods'
$archive = Join-Path $root 'modpack-source\server-mods-1.21.11-fabric.rar'

New-Item -ItemType Directory -Force -Path $mods | Out-Null

$sevenZip = @(
  "$env:ProgramFiles\7-Zip\7z.exe",
  "$env:ProgramFiles(x86)\7-Zip\7z.exe",
  "$env:LOCALAPPDATA\Programs\7-Zip\7z.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $sevenZip) {
  Write-Host '❌ 7-Zip غير مثبت.' -ForegroundColor Red
  Write-Host 'ثبت 7-Zip ثم شغل هذا الملف مرة ثانية.'
  exit 1
}

if (-not (Test-Path $archive)) {
  Write-Host "❌ ملف المودات غير موجود: $archive" -ForegroundColor Red
  exit 1
}

& $sevenZip x $archive "*-*.jar" -o$mods -y | Out-Host

Write-Host '✅ تم تجهيز مجلد mods.' -ForegroundColor Green
node (Join-Path $root 'check-mods.js')

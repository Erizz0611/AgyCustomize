param(
    [ValidateSet('install', 'build', 'verify', 'uninstall')]
    [string]$Action = 'install',
    [switch]$NoStartup
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$PrebuiltExe = Join-Path $RepoRoot 'bin\agy-customize-win-x86_64.exe'
$LocalExe = Join-Path $RepoRoot 'target\release\agy-customize.exe'
$BinExe = if (Test-Path $PrebuiltExe) { $PrebuiltExe } else { $LocalExe }
$CargoToml = Join-Path $RepoRoot 'Cargo.toml'
$PayloadJs = Join-Path $RepoRoot 'dist\theme_payload.js'
$PidFile = Join-Path $RepoRoot 'daemon.pid'
$VbsPath = Join-Path $RepoRoot 'silent-start.vbs'

if (-not (Test-Path $BinExe)) {
    if (-not (Test-Path $CargoToml)) {
        Write-Error "Prebuilt Windows binary ($PrebuiltExe) not found."
    }
    $CargoCmd = Get-Command cargo -ErrorAction SilentlyContinue
    if (-not $CargoCmd) {
        Write-Error "Binary ($BinExe) not found and cargo was not found in PATH."
    }
    Write-Host "[install-win] Building release binary (cargo build --release)..."
    Push-Location $RepoRoot
    try {
        & $CargoCmd.Source build --release
        if ($LASTEXITCODE -ne 0) {
            Write-Error "cargo build --release failed with exit code $LASTEXITCODE."
        }
    } finally {
        Pop-Location
    }
    $BinExe = $LocalExe
}

if ($Action -ne 'install') {
    Push-Location $RepoRoot
    try {
        & $BinExe $Action
        exit $LASTEXITCODE
    } finally {
        Pop-Location
    }
}

if (-not (Test-Path $PayloadJs)) {
    Write-Host "[install-win] Building dist/theme_payload.js..."
    Push-Location $RepoRoot
    try {
        & $BinExe build
        if ($LASTEXITCODE -ne 0) {
            Write-Error "agy-customize build failed with exit code $LASTEXITCODE."
        }
    } finally {
        Pop-Location
    }
}

if (Test-Path $PidFile) {
    $OldPidText = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    $OldPid = 0
    if ([int]::TryParse(($OldPidText -as [string]), [ref]$OldPid) -and $OldPid -gt 0) {
        $ExistingProc = Get-Process -Id $OldPid -ErrorAction SilentlyContinue
        if ($ExistingProc -and $ExistingProc.ProcessName -like 'agy-customize*') {
            Write-Host "[install-win] Stopping existing daemon (PID $OldPid)..."
            Stop-Process -Id $OldPid -Force -ErrorAction SilentlyContinue
            Start-Sleep -Milliseconds 350
        }
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

$EscapedBin = $BinExe.Replace('"', '""')
$VbsContent = @"
Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "$($RepoRoot.Replace('"', '""'))"
WshShell.Run """$EscapedBin"" daemon", 0, False
"@
Set-Content -Path $VbsPath -Value $VbsContent -Encoding ASCII

if (-not $NoStartup) {
    $StartupDir = [Environment]::GetFolderPath('Startup')
    $ShortcutPath = Join-Path $StartupDir 'AgyCustomize.lnk'
    $WshShell = New-Object -ComObject WScript.Shell
    $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
    $Shortcut.TargetPath = 'wscript.exe'
    $Shortcut.Arguments = """$VbsPath"""
    $Shortcut.WorkingDirectory = $RepoRoot
    $Shortcut.WindowStyle = 7
    $Shortcut.Description = 'agy-customize Antigravity Theme Daemon'
    $Shortcut.Save()
    Write-Host "[install-win] Startup shortcut created: $ShortcutPath"
}

Write-Host "[install-win] Launching daemon via wscript.exe..."
Start-Process -FilePath 'wscript.exe' -ArgumentList """$VbsPath""" -WorkingDirectory $RepoRoot

for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Milliseconds 250
    if (Test-Path $PidFile) {
        $NewPidText = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
        $NewPid = 0
        if ([int]::TryParse(($NewPidText -as [string]), [ref]$NewPid) -and $NewPid -gt 0) {
            if (Get-Process -Id $NewPid -ErrorAction SilentlyContinue) {
                Write-Host "[install-win] Daemon running silently (PID $NewPid)."
                exit 0
            }
        }
    }
}

Write-Warning "[install-win] Daemon did not write daemon.pid in time. Check $RepoRoot\daemon.log."
exit 1

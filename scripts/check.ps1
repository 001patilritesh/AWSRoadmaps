# Runs every code-quality gate for the repo (see docs/code-quality.md).
#   powershell -ExecutionPolicy Bypass -File scripts\check.ps1                 # all services + frontend
#   powershell -ExecutionPolicy Bypass -File scripts\check.ps1 -Fix            # auto-format / auto-fix first
#   powershell -ExecutionPolicy Bypass -File scripts\check.ps1 -Only auth      # one service (or "frontend")
param([switch]$Fix, [string]$Only)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$failed = @()

function Invoke-Step([string]$Name, [string]$Dir, [scriptblock]$Command) {
    Write-Host "`n=== $Name ===" -ForegroundColor Cyan
    Push-Location $Dir
    try {
        & $Command
        if ($LASTEXITCODE -ne 0) { $script:failed += $Name }
    } finally {
        Pop-Location
    }
}

# Use the nvm-managed Node if it is not already first on PATH
if (Test-Path 'E:\nodejs\node.exe') { $env:Path = "E:\nodejs;$env:Path" }

# Every Python service under services/ follows the same template (docs/architecture.md §3)
$services = Get-ChildItem (Join-Path $root 'services') -Directory |
    Where-Object { Test-Path (Join-Path $_.FullName 'pyproject.toml') } |
    Where-Object { -not $Only -or $_.Name -eq $Only }

foreach ($svc in $services) {
    $dir = $svc.FullName
    $venv = Join-Path $dir '.venv\Scripts'
    $name = $svc.Name
    if (-not (Test-Path "$venv\python.exe")) {
        Write-Host "`n=== ${name}: missing .venv (py -3.15 -m venv .venv; pip install -r requirements-dev.txt) ===" -ForegroundColor Red
        $failed += "${name}: venv"
        continue
    }
    $typedPaths = @('app', 'tests') + @(if (Test-Path "$dir\scripts") { 'scripts' })
    if ($Fix) {
        Invoke-Step "${name}: ruff format" $dir { & "$venv\ruff.exe" format . }
        Invoke-Step "${name}: ruff fix" $dir { & "$venv\ruff.exe" check . --fix }
    }
    Invoke-Step "${name}: ruff format --check" $dir { & "$venv\ruff.exe" format --check . }
    Invoke-Step "${name}: ruff check" $dir { & "$venv\ruff.exe" check . }
    Invoke-Step "${name}: mypy" $dir { & "$venv\mypy.exe" @typedPaths }
    Invoke-Step "${name}: pytest" $dir { & "$venv\python.exe" -m pytest }
}

if (-not $Only -or $Only -eq 'frontend') {
    $frontend = Join-Path $root 'frontend'
    if ($Fix) { Invoke-Step 'frontend: prettier' $frontend { cmd /c "npm run --silent format" } }
    Invoke-Step 'frontend: typecheck + lint + format' $frontend { cmd /c "npm run --silent check" }
}

Write-Host ''
if ($failed.Count -gt 0) {
    Write-Host "FAILED: $($failed -join ', ')" -ForegroundColor Red
    exit 1
}
Write-Host 'All checks passed.' -ForegroundColor Green

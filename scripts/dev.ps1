# Starts, checks and stops the whole project locally (every service in .claude/launch.json).
#
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1                    # start everything, wait until healthy
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1 -Status            # what is running, and is it healthy
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1 -Stop              # stop what this script started
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1 -Restart           # stop, then start again
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1 -Only auth,frontend
#   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1 -SkipMigrations    # don't run `alembic upgrade head`
#
# Components: email, auth, frontend (roadmaps joins in the next phase).
# Before starting it checks each component's prerequisites (.venv, .env, node_modules, PostgreSQL),
# applies pending Alembic migrations, and skips anything already listening on its port.
# Processes run hidden, in the background; each one logs to .dev\logs\<name>.log and its process id is
# kept in .dev\pids\<name>.json, so -Stop only ever stops processes this script started.
# Exit code 0 means every selected component is healthy.
[CmdletBinding()]
param(
    [switch]$Stop,
    [switch]$Status,
    [switch]$Restart,
    [string[]]$Only,
    [switch]$SkipMigrations,
    [int]$TimeoutSeconds = 180,
    [string]$PostgresService = 'postgresql-x64-17'
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Split-Path $PSScriptRoot -Parent
$pidDir = Join-Path $root '.dev\pids'
$logDir = Join-Path $root '.dev\logs'
New-Item -ItemType Directory -Force $pidDir, $logDir | Out-Null

# Children inherit these: unbuffered Python logs, and the nvm-managed Node first on PATH.
$env:PYTHONUNBUFFERED = '1'
if (Test-Path 'E:\nodejs\node.exe') { $env:Path = "E:\nodejs;$env:Path" }

# ---------------------------------------------------------------------------------------------
# Components (start order)
# ---------------------------------------------------------------------------------------------

function New-PythonService([string]$Name, [int]$Port, [string[]]$Needs = @()) {
    $dir = Join-Path $root "services\$Name"
    $python = Join-Path $dir '.venv\Scripts\python.exe'
    [pscustomobject]@{
        Name          = $Name
        Port          = $Port
        Needs         = $Needs
        WorkDir       = $dir
        Exe           = $python
        Args          = @('-m', 'uvicorn', 'app.main:app', '--reload', '--host', '127.0.0.1',
                          '--port', "$Port", '--app-dir', $dir, '--reload-dir', (Join-Path $dir 'app'))
        HealthUrl     = "http://127.0.0.1:$Port/api/v1/health/ready"
        HealthTimeout = 5
        Migrate       = Test-Path (Join-Path $dir 'alembic.ini')
        Prereqs       = @(
            @{ Path = $python; Hint = "cd services\$Name; py -3.15 -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt" },
            @{ Path = (Join-Path $dir '.env'); Hint = "copy services\$Name\.env.example to services\$Name\.env and fill it in" }
        )
    }
}

$npm = if (Test-Path 'E:\nodejs\npm.cmd') { 'E:\nodejs\npm.cmd' } else { (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source }

$components = @(
    (New-PythonService 'email' 8102),
    (New-PythonService 'auth' 8101 @('postgres')),
    (New-PythonService 'roadmaps' 8103 @('postgres')),
    [pscustomobject]@{
        Name = 'frontend'; Port = 3100; Needs = @(); WorkDir = $root
        Exe = $npm
        Args = @('--prefix', (Join-Path $root 'frontend'), 'run', 'dev')
        # The first request compiles the page, which can take a while.
        HealthUrl = 'http://127.0.0.1:3100/login'; HealthTimeout = 30; Migrate = $false
        Prereqs = @(
            @{ Path = $npm; Hint = 'install Node (nvm-windows: nvm install lts; nvm use lts)' },
            @{ Path = (Join-Path $root 'frontend\node_modules'); Hint = 'npm install --prefix frontend' }
        )
    }
)

# -Only accepts "a,b" too, because powershell -File passes it as one string.
$names = @($components | ForEach-Object Name)
$selected = $components
if ($Only) {
    $wanted = @($Only | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ })
    $unknown = @($wanted | Where-Object { $names -notcontains $_ })
    if ($unknown.Count) { throw "Unknown component(s): $($unknown -join ', '). Known: $($names -join ', ')" }
    $selected = @($components | Where-Object { $wanted -contains $_.Name })
}

# ---------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------

function Write-Line([string]$Name, [string]$Message, [string]$Color = 'Gray') {
    Write-Host ('  {0,-10} ' -f $Name) -NoNewline
    Write-Host $Message -ForegroundColor $Color
}

function Test-Port([int]$Port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $attempt = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        return ($attempt.AsyncWaitHandle.WaitOne(500) -and $client.Connected)
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

function Get-PortOwner([int]$Port) {
    try {
        $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop | Select-Object -First 1
        $proc = Get-Process -Id $conn.OwningProcess -ErrorAction Stop
        return "$($proc.ProcessName) (pid $($proc.Id))"
    } catch {
        return 'another program'
    }
}

function Test-Health($Component) {
    if (-not $Component.HealthUrl) {
        $isUp = Test-Port $Component.Port
        return [pscustomobject]@{ Ok = $isUp; Detail = $(if ($isUp) { 'listening' } else { 'not listening' }) }
    }
    try {
        $response = Invoke-WebRequest $Component.HealthUrl -UseBasicParsing -TimeoutSec $Component.HealthTimeout
        return [pscustomobject]@{ Ok = $true; Detail = "HTTP $($response.StatusCode)" }
    } catch {
        $response = $_.Exception.Response
        if ($response) { return [pscustomobject]@{ Ok = $false; Detail = "HTTP $([int]$response.StatusCode)" } }
        return [pscustomobject]@{ Ok = $false; Detail = 'not responding' }
    }
}

# The process this script started for a component, or $null. A pid file whose process is gone,
# or whose pid now belongs to another program (different start time), is removed.
function Get-Managed([string]$Name) {
    $file = Join-Path $pidDir "$Name.json"
    if (-not (Test-Path $file)) { return $null }
    try {
        $state = Get-Content $file -Raw | ConvertFrom-Json
        $proc = Get-Process -Id $state.pid -ErrorAction Stop
        if ($proc.StartTime.Ticks -eq [long]$state.startTicks) { return $proc }
    } catch {
        Write-Verbose "stale pid file for ${Name}: $_"
    }
    Remove-Item $file -Force -ErrorAction SilentlyContinue
    return $null
}

# The process and every descendant started after it (uvicorn's reloader worker, node, ...).
function Get-ProcessTree([System.Diagnostics.Process]$Root) {
    $all = @(Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, CreationDate)
    $tree = New-Object System.Collections.Generic.List[int]
    $queue = New-Object System.Collections.Generic.Queue[object]
    $queue.Enqueue(@{ Id = $Root.Id; Since = $Root.StartTime })
    while ($queue.Count) {
        $current = $queue.Dequeue()
        $tree.Add($current.Id)
        foreach ($child in @($all | Where-Object { $_.ParentProcessId -eq $current.Id -and $_.CreationDate -ge $current.Since })) {
            $queue.Enqueue(@{ Id = [int]$child.ProcessId; Since = $child.CreationDate })
        }
    }
    return $tree
}

function Stop-Component($Component) {
    $proc = Get-Managed $Component.Name
    if (-not $proc) {
        if (Test-Port $Component.Port) {
            Write-Line $Component.Name "not started by this script, left running ($(Get-PortOwner $Component.Port))" 'Yellow'
        } else {
            Write-Line $Component.Name 'not running' 'DarkGray'
        }
        return
    }
    $tree = Get-ProcessTree $proc
    for ($i = $tree.Count - 1; $i -ge 0; $i--) {
        Stop-Process -Id $tree[$i] -Force -ErrorAction SilentlyContinue
    }
    Remove-Item (Join-Path $pidDir "$($Component.Name).json") -Force -ErrorAction SilentlyContinue
    $deadline = (Get-Date).AddSeconds(15)
    while ((Test-Port $Component.Port) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 300 }
    Write-Line $Component.Name "stopped ($($tree.Count) process(es))" 'Green'
}

function ConvertTo-CmdLine([string]$Exe, [string[]]$Arguments, [string]$Log) {
    $parts = @($Exe) + $Arguments | ForEach-Object { '"' + $_ + '"' }
    # /s: strip only the outer quotes, so every inner quoted path survives.
    return '/d /s /c "' + ($parts -join ' ') + ' > "' + $Log + '" 2>&1"'
}

# Runs a command hidden through cmd.exe, which redirects its output to a log file, so the process
# keeps logging after this script exits and needs no window.
function Start-Hidden([string]$Exe, [string[]]$Arguments, [string]$WorkDir, [string]$Log) {
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $env:ComSpec
    $info.Arguments = ConvertTo-CmdLine $Exe $Arguments $Log
    $info.WorkingDirectory = $WorkDir
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    return [System.Diagnostics.Process]::Start($info)
}

function Show-LogTail([string]$Log, [int]$Lines = 25) {
    if (-not (Test-Path $Log)) { return }
    Write-Host "    --- last $Lines lines of $Log ---" -ForegroundColor DarkGray
    Get-Content $Log -Tail $Lines -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "    $_" -ForegroundColor DarkGray }
}

function Assert-Postgres {
    $service = Get-Service $PostgresService -ErrorAction SilentlyContinue
    if ($service -and $service.Status -ne 'Running') {
        Write-Line 'postgres' "Windows service $PostgresService is $($service.Status), starting it..." 'Yellow'
        try {
            Start-Service $PostgresService -ErrorAction Stop
        } catch {
            throw "Could not start $PostgresService (needs an administrator PowerShell): Start-Service $PostgresService"
        }
    }
    $deadline = (Get-Date).AddSeconds(20)
    while (-not (Test-Port 5432)) {
        if ((Get-Date) -ge $deadline) { throw "PostgreSQL is not listening on port 5432 (service: $PostgresService)" }
        Start-Sleep -Milliseconds 500
    }
    Write-Line 'postgres' 'listening on 5432' 'Green'
}

function Invoke-Migrations($Component) {
    $log = Join-Path $logDir "$($Component.Name).migrate.log"
    $proc = Start-Hidden $Component.Exe @('-m', 'alembic', 'upgrade', 'head') $Component.WorkDir $log
    $proc.WaitForExit()
    if ($proc.ExitCode -ne 0) {
        Show-LogTail $log
        throw "$($Component.Name): alembic upgrade head failed (log: $log)"
    }
    Write-Line $Component.Name 'migrations up to date' 'Green'
}

function Show-Status {
    $rows = foreach ($c in $selected) {
        $proc = Get-Managed $c.Name
        $health = Test-Health $c
        $state = if ($health.Ok) { 'healthy' } elseif (Test-Port $c.Port) { 'unhealthy' } else { 'stopped' }
        $owner = if ($proc) { "this script (pid $($proc.Id))" } elseif (Test-Port $c.Port) { "external: $(Get-PortOwner $c.Port)" } else { '' }
        [pscustomobject]@{ Name = $c.Name; Port = $c.Port; State = $state; Check = $health.Detail; StartedBy = $owner }
    }
    $rows | Format-Table -AutoSize | Out-String | Write-Host
    Write-Host "Logs: $logDir"
    return @($rows | Where-Object { $_.State -ne 'healthy' }).Count -eq 0
}

# ---------------------------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------------------------

if ($Status) {
    if (Show-Status) { exit 0 } else { exit 1 }
}

if ($Stop -or $Restart) {
    Write-Host "`nStopping" -ForegroundColor Cyan
    # Reverse start order: the frontend first, email last.
    for ($i = $selected.Count - 1; $i -ge 0; $i--) { Stop-Component $selected[$i] }
    if ($Stop) { exit 0 }
}

Write-Host "`nChecking prerequisites" -ForegroundColor Cyan
$problems = @()
foreach ($c in $selected) {
    foreach ($prereq in $c.Prereqs) {
        if (-not $prereq.Path -or -not (Test-Path $prereq.Path)) { $problems += "$($c.Name): missing $($prereq.Path) -> $($prereq.Hint)" }
    }
}
if ($problems.Count) {
    $problems | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
    exit 1
}
if (@($selected | Where-Object { $_.Needs -contains 'postgres' }).Count) { Assert-Postgres }
$selectedNames = @($selected | ForEach-Object Name)
foreach ($c in $selected) {
    foreach ($need in @($c.Needs | Where-Object { $_ -ne 'postgres' -and $selectedNames -notcontains $_ })) {
        $dependency = $components | Where-Object Name -eq $need
        if (-not (Test-Port $dependency.Port)) { Write-Line $c.Name "warning: needs $need, which is not running" 'Yellow' }
    }
}

Write-Host "`nStarting" -ForegroundColor Cyan
$waiting = New-Object System.Collections.Generic.List[object]
$failed = New-Object System.Collections.Generic.List[string]
$logs = @{}
foreach ($c in $selected) {
    $logs[$c.Name] = Join-Path $logDir "$($c.Name).log"
    # A process this script started counts even before it opens its port (it may still be booting).
    $managed = Get-Managed $c.Name
    if ($managed -or (Test-Port $c.Port)) {
        $health = Test-Health $c
        if ($managed) { $logs[$c.Name] = (Get-Content (Join-Path $pidDir "$($c.Name).json") -Raw | ConvertFrom-Json).log }
        if ($health.Ok) {
            $by = if ($managed) { "this script, pid $($managed.Id)" } else { Get-PortOwner $c.Port }
            Write-Line $c.Name "already running on $($c.Port) ($by)" 'Green'
        } elseif ($managed) {
            Write-Line $c.Name "already starting (pid $($managed.Id)), waiting for it" 'Yellow'
            $waiting.Add($c)
        } else {
            Write-Line $c.Name "port $($c.Port) is taken by $(Get-PortOwner $c.Port), which is not healthy ($($health.Detail))" 'Red'
            $failed.Add($c.Name)
        }
        continue
    }
    try {
        if ($c.Migrate -and -not $SkipMigrations) { Invoke-Migrations $c }
    } catch {
        Write-Line $c.Name "$_" 'Red'
        $failed.Add($c.Name)
        continue
    }
    $log = $logs[$c.Name]
    if (Test-Path $log) {
        # Keep the previous run's log; if a leftover process still holds it open, log elsewhere.
        try {
            Move-Item $log "$log.prev" -Force -ErrorAction Stop
        } catch {
            $log = Join-Path $logDir "$($c.Name)-$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
            $logs[$c.Name] = $log
        }
    }
    $proc = Start-Hidden $c.Exe $c.Args $c.WorkDir $log
    @{ pid = $proc.Id; startTicks = $proc.StartTime.Ticks; log = $log } |
        ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $pidDir "$($c.Name).json")
    Write-Line $c.Name "started on $($c.Port) (pid $($proc.Id), log $(Split-Path $log -Leaf))"
    $waiting.Add($c)
}

if ($waiting.Count) { Write-Host "`nWaiting for health checks (up to $TimeoutSeconds s)" -ForegroundColor Cyan }
$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
while ($waiting.Count -and (Get-Date) -lt $deadline) {
    foreach ($c in $waiting.ToArray()) {
        if ((Test-Health $c).Ok) {
            Write-Line $c.Name 'healthy' 'Green'
            [void]$waiting.Remove($c)
        } elseif (-not (Get-Managed $c.Name)) {
            Write-Line $c.Name 'exited during startup' 'Red'
            Show-LogTail $logs[$c.Name]
            [void]$waiting.Remove($c)
            $failed.Add($c.Name)
        }
    }
    if ($waiting.Count) { Start-Sleep -Seconds 1 }
}
foreach ($c in $waiting) {
    Write-Line $c.Name "not healthy after $TimeoutSeconds s ($((Test-Health $c).Detail))" 'Red'
    Show-LogTail $logs[$c.Name]
    $failed.Add($c.Name)
}

Write-Host ''
if ($failed.Count) {
    Write-Host "Failed: $($failed -join ', ')" -ForegroundColor Red
    Write-Host "Logs: $logDir  |  Stop: powershell -ExecutionPolicy Bypass -File scripts\dev.ps1 -Stop"
    exit 1
}
Write-Host 'Everything is up: http://localhost:3100' -ForegroundColor Green
Write-Host 'Status: scripts\dev.ps1 -Status  |  Stop: scripts\dev.ps1 -Stop  |  Logs: .dev\logs\'
exit 0

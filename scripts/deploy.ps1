# Deploys a commit (default: HEAD) of AWS Roadmaps to the server it shares with other sites.
#
#   powershell -ExecutionPolicy Bypass -File scripts\deploy.ps1           # new release of HEAD
#   powershell -ExecutionPolicy Bypass -File scripts\deploy.ps1 -Setup    # also (re)configure the server
#   powershell -ExecutionPolicy Bypass -File scripts\deploy.ps1 -Ref main
#
# Only committed code is sent (git archive), so uncommitted work never reaches production. -Setup
# sends the SMTP settings from services\email\.env; every other secret is generated on the server.
# See docs/deployment.md and ADR 0016.
[CmdletBinding()]
param(
    [switch]$Setup,
    [string]$Ref = 'HEAD',
    [string]$Server = '3.232.120.193',
    [string]$SiteHost = 'roadmaps.3-232-120-193.sslip.io',
    [string]$KeyPath = (Join-Path $env:USERPROFILE 'Downloads\JOAA-server-access-key.pem')
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$ssh = Join-Path $env:SystemRoot 'System32\OpenSSH\ssh.exe'
$scp = Join-Path $env:SystemRoot 'System32\OpenSSH\scp.exe'
$tar = Join-Path $env:SystemRoot 'System32\tar.exe'
$options = @('-i', $KeyPath, '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ServerAliveInterval=30')
$remote = "ubuntu@$Server"
$remoteDir = 'awsr-deploy'
$utf8 = New-Object System.Text.UTF8Encoding $false

function Invoke-Checked([string]$What, [scriptblock]$Command) {
    & $Command
    if ($LASTEXITCODE -ne 0) { throw "$What failed (exit code $LASTEXITCODE)" }
}

function Get-EnvValue([string]$Service, [string]$Name) {
    $line = Get-Content (Join-Path $root "services\$Service\.env") -Encoding UTF8 |
        Where-Object { $_ -match "^$Name=" } | Select-Object -First 1
    if (-not $line) { return '' }
    return $line.Substring($Name.Length + 1).Trim().Trim('"').Trim("'")
}

$commit = (& git -C $root rev-parse --short $Ref).Trim()
if ($LASTEXITCODE -ne 0) { throw "Unknown git ref: $Ref" }
$work = Join-Path ([System.IO.Path]::GetTempPath()) "awsr-deploy-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory $work | Out-Null
try {
    Write-Host "Packing $commit" -ForegroundColor Cyan
    $archive = Join-Path $work 'awsr-source.tar'
    Invoke-Checked 'git archive' { & git -C $root archive --format=tar -o $archive $commit }
    # The exact package versions that were tested here.
    foreach ($dir in Get-ChildItem (Join-Path $root 'services') -Directory) {
        $out = Join-Path $work "pins\services\$($dir.Name)"
        New-Item -ItemType Directory $out | Out-Null
        $pins = & (Join-Path $dir.FullName '.venv\Scripts\python.exe') -m pip freeze --disable-pip-version-check
        if ($LASTEXITCODE -ne 0) { throw "pip freeze failed for $($dir.Name)" }
        [System.IO.File]::WriteAllText((Join-Path $out 'constraints.txt'), (($pins -join "`n") + "`n"), $utf8)
    }
    Invoke-Checked 'tar' { & $tar -rf $archive -C (Join-Path $work 'pins') services }

    Write-Host "Uploading to $Server" -ForegroundColor Cyan
    Invoke-Checked 'ssh' { & $ssh @options $remote "rm -rf $remoteDir && mkdir -m 700 $remoteDir" }
    Invoke-Checked 'scp' { & $scp -q -r @options $archive (Join-Path $root 'deploy') "${remote}:$remoteDir/" }

    if ($Setup) {
        Write-Host 'Setting up the server' -ForegroundColor Cyan
        $external = 'EMAIL_FROM', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_STARTTLS', 'SMTP_USERNAME', 'SMTP_PASSWORD' |
            ForEach-Object { "$_=$(Get-EnvValue 'email' $_)" }
        $secrets = Join-Path $work 'external.env'
        [System.IO.File]::WriteAllText($secrets, (($external -join "`n") + "`n"), $utf8)
        Invoke-Checked 'scp' { & $scp -q @options $secrets "${remote}:$remoteDir/" }
        Invoke-Checked 'setup.sh' { & $ssh @options $remote "sudo bash $remoteDir/deploy/setup.sh $SiteHost $remoteDir/external.env" }
    }

    Write-Host 'Releasing' -ForegroundColor Cyan
    Invoke-Checked 'release.sh' { & $ssh @options $remote "sudo bash $remoteDir/deploy/release.sh $remoteDir/awsr-source.tar" }
    Write-Host "Live: https://$SiteHost ($commit)" -ForegroundColor Green
} finally {
    Remove-Item $work -Recurse -Force -Confirm:$false
    & $ssh @options $remote "rm -rf $remoteDir"
}

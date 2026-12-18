# Local setup: creates one Postgres role + database per service, from the DATABASE_URL in
# each services/<name>/.env (services without DATABASE_URL, like email, are skipped).
# Safe to re-run (idempotent). Asks for the password of the
# "postgres" superuser unless PGPASSWORD is set.
#
#   powershell -ExecutionPolicy Bypass -File db\setup_db.ps1            # all services
#   powershell -ExecutionPolicy Bypass -File db\setup_db.ps1 -Service auth

param([string]$Service)

$ErrorActionPreference = 'Stop'
$psql = 'E:\PostgreSQL\17\bin\psql.exe'
$servicesDir = Join-Path $PSScriptRoot '..\services'

$envFiles = Get-ChildItem $servicesDir -Directory |
    Where-Object { -not $Service -or $_.Name -eq $Service } |
    ForEach-Object { Join-Path $_.FullName '.env' } |
    Where-Object { Test-Path $_ }
if (-not $envFiles) { throw "No services/<name>/.env files found$(if ($Service) { " for '$Service'" })" }

$sql = New-Object System.Text.StringBuilder
$targets = @()
foreach ($envFile in $envFiles) {
    $line = Get-Content $envFile | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
    if (-not $line) { continue }  # stateless service (e.g. email): no database to provision
    if ($line -notmatch '://(?<user>[^:]+):(?<pass>[^@]+)@(?<host>[^:/]+):(?<port>\d+)/(?<db>[^?]+)') {
        throw "Could not parse DATABASE_URL in $envFile"
    }
    $u = $Matches.user; $p = $Matches.pass; $db = $Matches.db
    $pgHost = $Matches.host; $pgPort = $Matches.port
    $targets += "$db (role $u)"
    [void]$sql.AppendLine(@"
DO `$`$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$u') THEN
    CREATE ROLE "$u" LOGIN PASSWORD '$p';
  ELSE
    ALTER ROLE "$u" WITH LOGIN PASSWORD '$p';
  END IF;
END
`$`$;
SELECT 'CREATE DATABASE "$db" OWNER "$u"'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$db')\gexec
-- Least privilege: only the owning service role (and superusers) may connect.
REVOKE CONNECT ON DATABASE "$db" FROM PUBLIC;
"@)
}

$tmp = New-TemporaryFile
try {
    Set-Content -Path $tmp -Value $sql.ToString() -Encoding ascii
    & $psql -h $pgHost -p $pgPort -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f $tmp
    if ($LASTEXITCODE -ne 0) { throw "psql failed with exit code $LASTEXITCODE" }
    $targets | ForEach-Object { Write-Host "Ready: $_" -ForegroundColor Green }
} finally {
    Remove-Item $tmp -Force
}

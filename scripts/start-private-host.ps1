[CmdletBinding()]
param(
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

function Read-DatabaseUrlSecurely {
    $secure = Read-Host "Enter the restricted company_os_backend PostgreSQL URL (input is hidden)" -AsSecureString
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try {
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}

function Assert-DatabaseUrl {
    param([Parameter(Mandatory)][string]$Value)
    $uri = $null
    if (-not [Uri]::TryCreate($Value, [UriKind]::Absolute, [ref]$uri)) {
        throw "DATABASE_URL is not a valid PostgreSQL URL."
    }
    if ($uri.Scheme -notin @("postgres", "postgresql")) {
        throw "DATABASE_URL must use postgres:// or postgresql://."
    }
    $userInfo = $uri.UserInfo.Split(":", 2)[0]
    $username = [Uri]::UnescapeDataString($userInfo)
    if ($username -ne "company_os_backend" -and -not $username.StartsWith("company_os_backend.", [StringComparison]::Ordinal)) {
        throw "DATABASE_URL must use the restricted company_os_backend role, not postgres or service_role."
    }
    if ($uri.Host -notin @("localhost", "127.0.0.1", "::1", "[::1]")) {
        if ($uri.Query -notmatch "(?i)(?:\?|&)sslmode=(require|verify-ca|verify-full)(?:&|$)") {
            throw "Remote DATABASE_URL must use sslmode=require, verify-ca, or verify-full."
        }
    }
}

function Protect-SecretFile {
    param([Parameter(Mandatory)][string]$Path)
    $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
    $acl = New-Object System.Security.AccessControl.FileSecurity
    $acl.SetOwner($identity.User)
    $acl.SetAccessRuleProtection($true, $false)
    $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
        $identity.User,
        [System.Security.AccessControl.FileSystemRights]::FullControl,
        [System.Security.AccessControl.AccessControlType]::Allow
    )
    $acl.AddAccessRule($rule)
    Set-Acl -LiteralPath $Path -AclObject $acl
}

if (-not $IsWindows) {
    throw "Run this helper from Windows PowerShell 7 on the selected always-on host."
}
if (-not (Test-Path -LiteralPath "compose.yaml")) {
    throw "Run this script from the Company OS repository root."
}
$branch = (& git branch --show-current).Trim()
if ($LASTEXITCODE -ne 0 -or $branch -ne "main") {
    throw "Switch to the merged main branch before deploying. Current branch: $branch"
}
$dirty = & git status --porcelain
if ($LASTEXITCODE -ne 0) {
    throw "Unable to inspect Git working tree."
}
if ($dirty) {
    throw "Working tree has uncommitted changes. Commit or stash them before deployment."
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker Desktop is required."
}
& docker compose version *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose v2 is required."
}
& docker info *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Start Docker Desktop before continuing."
}

$envPath = Join-Path (Get-Location) ".env.production"
if (Test-Path -LiteralPath $envPath) {
    Protect-SecretFile -Path $envPath
    $existing = Get-Content -LiteralPath $envPath | Where-Object { $_ -match "^DATABASE_URL=" } | Select-Object -First 1
    if (-not $existing) {
        throw ".env.production exists but has no DATABASE_URL. Correct it locally; this script will not overwrite it."
    }
    $databaseUrl = $existing.Substring("DATABASE_URL=".Length).Trim().Trim('"')
    if ($databaseUrl -match "REPLACE_ME|YOUR_DB_HOST") {
        throw ".env.production still contains the example placeholder."
    }
    Write-Host "Using the existing host-only .env.production file; its value will not be displayed."
}
else {
    $databaseUrl = Read-DatabaseUrlSecurely
    Assert-DatabaseUrl -Value $databaseUrl
    @(
        "NODE_ENV=production"
        "HOST=0.0.0.0"
        "PORT=4317"
        "APP_PRIVATE_BIND=true"
        "TRUST_PROXY=false"
        "DATABASE_URL=$databaseUrl"
    ) | Set-Content -LiteralPath $envPath -Encoding ascii
    Protect-SecretFile -Path $envPath
}
Assert-DatabaseUrl -Value $databaseUrl
$databaseUrl = $null

$configText = & docker compose config --format json
if ($LASTEXITCODE -ne 0) {
    throw "docker compose config failed."
}
$config = $configText | ConvertFrom-Json
$ports = @($config.services.app.ports)
if ($ports.Count -ne 1 -or $ports[0].host_ip -ne "127.0.0.1" -or
    [string]$ports[0].target -ne "4317" -or [string]$ports[0].published -ne "4317") {
    throw "Unsafe Compose port mapping. Expected exactly 127.0.0.1:4317 -> container 4317. No container was started."
}

if (-not $SkipBuild) {
    Write-Host "Building and starting the loopback-only Company OS container..."
    & docker compose up -d --build
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose build/start failed. No Tailscale endpoint was enabled."
    }
}
else {
    & docker compose up -d
    if ($LASTEXITCODE -ne 0) {
        throw "Docker Compose start failed."
    }
}

$ready = $false
for ($attempt = 0; $attempt -lt 36; $attempt++) {
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:4317/health/ready" -TimeoutSec 5
        if ($response.StatusCode -eq 200) { $ready = $true; break }
    }
    catch {}
    Start-Sleep -Seconds 5
}
if (-not $ready) {
    throw "The app did not become database-ready. Check 'docker compose logs app'. Private HTTPS has not been enabled."
}

try {
    $workspace = Invoke-RestMethod -Uri "http://127.0.0.1:4317/api/v1/workspace" -TimeoutSec 10
}
catch {
    throw "PostgreSQL is reachable but the Founder workspace API is not ready. Confirm the three Founder migrations are installed and inspect 'docker compose logs app'. No public/private gateway was enabled."
}

Write-Host ""
Write-Host "Company OS is running locally and its Founder database API returned HTTP 200." -ForegroundColor Green
Write-Host "Local URL: http://127.0.0.1:4317/app/"
Write-Host "The service is still loopback-only. Tailscale Serve has NOT been enabled."
if ($null -eq $workspace.document) {
    Write-Warning "The cloud workspace is empty. Do not create records on another device until the existing browser workspace has been backed up and explicitly imported."
}
Write-Host "Next: configure and verify the Tailscale device policy, then run scripts/enable-private-serve.ps1."

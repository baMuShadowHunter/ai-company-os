[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

if (-not $IsWindows) {
    throw "Run this helper from Windows PowerShell 7 on the selected Founder host."
}
if (-not (Get-Command tailscale -ErrorAction SilentlyContinue)) {
    throw "Install and sign in to Tailscale on this host first."
}

try {
    $workspace = Invoke-RestMethod -Uri "http://127.0.0.1:4317/api/v1/workspace" -TimeoutSec 8
}
catch {
    throw "The local Company OS workspace API is not healthy. Do not enable Tailscale Serve until the database-backed API returns HTTP 200."
}

$configText = & docker compose config --format json
if ($LASTEXITCODE -ne 0) { throw "Unable to verify Docker Compose port binding." }
$config = $configText | ConvertFrom-Json
$ports = @($config.services.app.ports)
if ($ports.Count -ne 1 -or $ports[0].host_ip -ne "127.0.0.1" -or
    [string]$ports[0].target -ne "4317" -or [string]$ports[0].published -ne "4317") {
    throw "Unsafe Compose port mapping. Tailscale Serve was not configured."
}

& tailscale status
if ($LASTEXITCODE -ne 0) {
    throw "Tailscale is not connected on this host."
}
$funnelStatus = (& tailscale funnel status 2>&1 | Out-String)
if ($funnelStatus -match "(?i)https://") {
    throw "Tailscale Funnel reports a public HTTPS endpoint. Disable it in Tailscale before configuring private Serve."
}

Write-Host ""
Write-Host "Before enabling Serve, verify in the Tailscale admin console that:"
Write-Host "  - only the Founder laptop and phone are approved/tagged for access;"
Write-Host "  - your tailnet grants do not contain a broad all-members/all-devices allow rule;"
Write-Host "  - Funnel/public sharing is not configured for this host."
Write-Host "Tailscale Serve is private to the tailnet; Tailscale ACL/grants still decide who can reach it."
$confirmation = Read-Host "Type I CONFIRM PRIVATE DEVICE POLICY only after those rules are in place"
if ($confirmation -cne "I CONFIRM PRIVATE DEVICE POLICY") {
    throw "Device policy was not confirmed. No Tailscale configuration was changed."
}

# Serve is private to the tailnet. This script never invokes Tailscale Funnel.
& tailscale serve --bg http://127.0.0.1:4317
if ($LASTEXITCODE -ne 0) {
    throw "Tailscale Serve could not be configured. No Funnel/public endpoint was created."
}

Write-Host ""
Write-Host "Tailscale Serve status:"
& tailscale serve status
if ($LASTEXITCODE -ne 0) {
    throw "Unable to verify Tailscale Serve status. Inspect it in the Tailscale admin console before use."
}
Write-Host ""
Write-Warning "Now test HTTPS on both approved devices using mobile data, then confirm a non-approved device is denied. Do not import or edit records until both tests pass."

[CmdletBinding()]
param([string]$ProjectRef = "maibjtwdqsjxpprpdcma")

$ErrorActionPreference = "Stop"

function Invoke-SupabaseCli {
    param([Parameter(Mandatory)][string[]]$Arguments)
    $output = & npx.cmd --yes supabase@3 @Arguments 2>&1
    $exitCode = $LASTEXITCODE
    $output | ForEach-Object { Write-Host $_ }
    if ($exitCode -ne 0) {
        throw "Supabase CLI failed (exit $exitCode): supabase $($Arguments -join ' ')"
    }
    return ($output -join [Environment]::NewLine)
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$migrationsSource = Join-Path $repoRoot "supabase\migrations"

if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
    throw "Node.js/npm is required to run the pinned Supabase CLI."
}
if (-not (Test-Path -LiteralPath $migrationsSource -PathType Container)) {
    throw "The deployable supabase/migrations directory was not found."
}

Push-Location $repoRoot
try {
    $branch = (& git branch --show-current).Trim()
    if ($LASTEXITCODE -ne 0 -or $branch -ne "main") {
        throw "Switch to merged main before checking migrations. Current branch: $branch"
    }
    $dirty = & git status --porcelain
    if ($LASTEXITCODE -ne 0) { throw "Unable to inspect the Git working tree." }
    if ($dirty) { throw "Working tree has uncommitted changes. Commit or stash them first." }
}
finally {
    Pop-Location
}

$expected = @(
    "20261204083629_company_private_storage.sql",
    "20261204090145_company_identity_foundation.sql",
    "20261204091518_company_workforce_hiring_foundation.sql",
    "20261204092046_workforce_table_privilege_hardening.sql",
    "20261204092259_secure_ai_employee_principal_provisioning.sql",
    "20261204092616_company_os_backend_login_role.sql",
    "20261204093133_organization_rbac_foundation.sql",
    "20261204100734_align_application_permissions.sql",
    "20261209000100_founder_workspace_foundation.sql",
    "20261209000200_founder_workspace_document.sql",
    "20261209000300_founder_actor_approval.sql",
    "20261209000400_permission_catalog_rls_hardening.sql"
)
$actual = @(Get-ChildItem -LiteralPath $migrationsSource -File -Filter "*.sql" | ForEach-Object { $_.Name } | Sort-Object)
$expectedSorted = @($expected | Sort-Object)

if (($actual -join [Environment]::NewLine) -cne ($expectedSorted -join [Environment]::NewLine)) {
    throw "Deployable migration inventory differs from the reviewed 8-applied + 4-pending baseline. Stop."
}

$workDir = Join-Path $env:TEMP ("company-os-migration-preflight-" + [guid]::NewGuid().ToString("N"))
$previousWorkDir = $env:SUPABASE_WORKDIR

try {
    New-Item -ItemType Directory -Path $workDir -Force | Out-Null
    $env:SUPABASE_WORKDIR = $workDir
    Invoke-SupabaseCli @("init", "--force") | Out-Null

    $tempMigrations = Join-Path $workDir "supabase\migrations"
    New-Item -ItemType Directory -Path $tempMigrations -Force | Out-Null
    Copy-Item -Path (Join-Path $migrationsSource "*.sql") -Destination $tempMigrations -Force

    Write-Host ""
    Write-Host "Sign in to Supabase CLI in this local terminal. Never paste credentials into chat or Git."
    Invoke-SupabaseCli @("login") | Out-Null

    Write-Host ""
    Write-Host "Linking this temporary CLI workspace to project $ProjectRef."
    Write-Host "Enter the database password only in the local CLI prompt."
    Invoke-SupabaseCli @("link", "--project-ref", $ProjectRef) | Out-Null

    Write-Host ""
    Write-Host "=== Local and remote migration history ==="
    $null = Invoke-SupabaseCli @("migration", "list")

    Write-Host ""
    Write-Host "=== Dry run only: this does not apply migrations ==="
    $null = Invoke-SupabaseCli @("db", "push", "--dry-run")

    Write-Host ""
    Write-Warning "Expected: the eight 20261204 versions match as applied; only 20261209000100 through 20261209000400 are pending locally."
    Write-Warning "Read the output. Stop if any other migration is pending."
    Write-Warning "This script never runs actual db push, migration repair, db reset, or live SQL."
}
finally {
    if ($null -eq $previousWorkDir) {
        Remove-Item Env:SUPABASE_WORKDIR -ErrorAction SilentlyContinue
    }
    else {
        $env:SUPABASE_WORKDIR = $previousWorkDir
    }
    if (Test-Path -LiteralPath $workDir) {
        Remove-Item -LiteralPath $workDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

[CmdletBinding()]
param(
    [string]$ProjectRef = "maibjtwdqsjxpprpdcma",
    [string]$BackupRoot = (Join-Path $HOME "CompanyOS-Backups")
)

$ErrorActionPreference = "Stop"

function Invoke-SupabaseCli {
    param([string[]]$Arguments)
    & npx.cmd --yes supabase@3 @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Supabase CLI failed (exit $LASTEXITCODE): supabase $($Arguments -join ' ')"
    }
}

function Set-PrivateWindowsAcl {
    param([Parameter(Mandatory)][string]$Path, [switch]$Directory)
    $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
    $acl = if ($Directory) {
        New-Object System.Security.AccessControl.DirectorySecurity
    } else {
        New-Object System.Security.AccessControl.FileSecurity
    }
    $acl.SetOwner($identity.User)
    $acl.SetAccessRuleProtection($true, $false)
    $rights = [System.Security.AccessControl.FileSystemRights]::FullControl
    $inheritance = if ($Directory) {
        [System.Security.AccessControl.InheritanceFlags]::ContainerInherit -bor
        [System.Security.AccessControl.InheritanceFlags]::ObjectInherit
    } else {
        [System.Security.AccessControl.InheritanceFlags]::None
    }
    $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
        $identity.User, $rights, $inheritance,
        [System.Security.AccessControl.PropagationFlags]::None,
        [System.Security.AccessControl.AccessControlType]::Allow
    )
    $acl.AddAccessRule($rule)
    Set-Acl -LiteralPath $Path -AclObject $acl
}

if (-not $IsWindows) {
    throw "This helper is for Windows PowerShell 7 on the selected Founder host."
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "Docker Desktop is required. Install/start Docker Desktop, then rerun this script."
}
if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
    throw "Node.js/npm is required so the pinned Supabase CLI can run through npx."
}
& docker info *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Docker Desktop is installed but its engine is not running."
}

$confirmation = Read-Host "This exports application database schema/data from project $ProjectRef. Type the project ref to continue"
if ($confirmation -cne $ProjectRef) {
    throw "Project confirmation did not match. No export was started."
}

$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMdd-HHmmss'Z'")
$destination = Join-Path $BackupRoot ("AICompany-" + $stamp)
New-Item -ItemType Directory -Path $destination -Force | Out-Null
Set-PrivateWindowsAcl -Path $BackupRoot -Directory
Set-PrivateWindowsAcl -Path $destination -Directory

$workDir = Join-Path $env:TEMP ("company-os-supabase-export-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $workDir -Force | Out-Null

$schemaFile = Join-Path $destination "schema.sql"
$dataFile = Join-Path $destination "data.sql"
$rolesFile = Join-Path $destination "roles.sql"
$manifestFile = Join-Path $destination "manifest.json"

try {
    Push-Location $workDir
    try {
        Invoke-SupabaseCli @("init", "--force")
        Invoke-SupabaseCli @("login")
        Invoke-SupabaseCli @("link", "--project-ref", $ProjectRef)

        # Supabase CLI v3 prompts for the database password during link.
        # The password is entered into the local CLI prompt, never this chat or Git.
        Invoke-SupabaseCli @("db", "dump", "--file", $schemaFile, "--remote")
        Invoke-SupabaseCli @("db", "dump", "--data-only", "--use-copy", "--file", $dataFile, "--remote")
        Invoke-SupabaseCli @("db", "dump", "--role-only", "--file", $rolesFile, "--remote")
    }
    finally {
        Pop-Location
    }

    foreach ($file in @($schemaFile, $dataFile, $rolesFile)) {
        if (-not (Test-Path -LiteralPath $file) -or (Get-Item -LiteralPath $file).Length -eq 0) {
            throw "The export is incomplete: $(Split-Path -Leaf $file) is missing or empty."
        }
    }

    $hashes = @{}
    foreach ($file in @($schemaFile, $dataFile, $rolesFile)) {
        $hashes[(Split-Path -Leaf $file)] = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
        Set-PrivateWindowsAcl -Path $file
    }

    $manifest = [ordered]@{
        format = "supabase-logical-app-export"
        formatVersion = 1
        projectRef = $ProjectRef
        createdAtUtc = (Get-Date).ToUniversalTime().ToString("o")
        cliMajor = 3
        files = $hashes
        restoreScope = "Application schemas and custom roles exported by Supabase CLI."
        excludedBySupabaseCli = @("auth schema", "storage schema", "schemas created by extensions")
        storageObjectBytesIncluded = $false
        fullProjectPhysicalBackup = $false
        warning = "This is an off-site logical application export, not a full physical Supabase project backup. It does not contain Auth records, Storage object bytes, or extension-managed schemas. Verify the required managed-schema backup separately before production DDL."
    }
    $manifest | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $manifestFile -Encoding utf8
    Set-PrivateWindowsAcl -Path $manifestFile

    Write-Host ""
    Write-Host "Application export completed: $destination" -ForegroundColor Green
    Write-Host "Files: schema.sql, data.sql, roles.sql, manifest.json"
    Write-Host "SHA-256 hashes are recorded in manifest.json."
    Write-Warning "This export is not a full Supabase project backup and is not, by itself, a restore proof. Do not apply production migrations based only on this export."
}
finally {
    if (Test-Path -LiteralPath $workDir) {
        Remove-Item -LiteralPath $workDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

# Craftora 3D - project clean-up (25 Nov 2026)
# Moves unused files into a backup folder instead of deleting them.
# After you have tested the site, delete the backup folder yourself.
#   Run from PowerShell:  cd "C:\Real Projects\craftora-3d";  .\cleanup-project.ps1

$ErrorActionPreference = "Stop"
$root   = "C:\Real Projects"
$backup = Join-Path $root ("_craftora_cleanup_backup_" + (Get-Date -Format "yyyy-MM-dd_HHmm"))

$items = @(
    # Frontend (craftora-3d)
    "craftora-3d\src\app\pages\admin\admin-login",        # unused copy of the admin login page (real one: pages\admin\auth\login)
    "craftora-3d\src\app\data\curated-products.ts",       # old sample products, no longer used
    "craftora-3d\craftora-3d-fixes.zip",                  # old fix bundle
    "craftora-3d\frontend-src.zip",                       # old source backup
    "craftora-3d\FIXES_README.md",                        # old fix notes (see PROJECT_OVERVIEW.md)
    "craftora-3d\node_modules_old",                       # old installed packages
    "craftora-3d\dist-test",                              # test build output (recreated by npm test)
    "craftora-3d\scratch",                                # old one-off scripts

    # Backend (craftora-backend)
    "craftora-backend\craftora-backend-fixes.zip",        # old fix bundle
    "craftora-backend\microservices-src.zip",             # old source backup
    "craftora-backend\FIXES_README.md",                   # old fix notes
    "craftora-backend\scratch.jsh",                       # scratch file
    "craftora-backend\src",                               # old single-app backend (replaced by microservices)
    "craftora-backend\pom.xml",                           # build file of that old app
    "craftora-backend\target",                            # build output of that old app
    "craftora-backend\HELP.md"                            # Spring starter help text
)

$moved = 0
foreach ($rel in $items) {
    $src = Join-Path $root $rel
    if (-not (Test-Path -LiteralPath $src)) { Write-Host "  skip (not found): $rel" -ForegroundColor DarkGray; continue }
    $dest = Join-Path $backup $rel
    New-Item -ItemType Directory -Force -Path (Split-Path $dest -Parent) | Out-Null
    Move-Item -LiteralPath $src -Destination $dest
    Write-Host "  moved: $rel" -ForegroundColor Green
    $moved++
}

Write-Host ""
Write-Host "$moved item(s) moved to: $backup" -ForegroundColor Cyan
Write-Host "Restart ng serve and the backend, test everything, then delete that folder." -ForegroundColor Cyan

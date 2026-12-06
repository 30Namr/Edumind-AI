# One-time production setup for the Vercel deployment.
#
#   1. reads your MongoDB Atlas connection string and an admin password
#   2. seeds the cloud database (lessons, topics, quizzes + the admin account)
#   3. stores the connection string in Vercel as a hidden (sensitive) variable
#   4. redeploys, so the live site picks it up
#
# Where the values come from (nothing is ever printed or committed):
#   - a file named .env.setup in the project root with these two lines (git-ignored):
#         MONGODB_URI=mongodb+srv://...
#         ADMIN_PASSWORD=choose-a-password
#     The file is deleted automatically once the setup succeeds.
#   - if that file is missing, you are asked in hidden prompts instead.
#
# Run from the project folder:   .\scripts\setup-production.ps1

$ErrorActionPreference = 'Stop'
$scope = 'rahulchaurasiya722003-6962s-projects'   # Vercel team that owns the edumind-ai project
$vercel = 'vercel@68.6.0'

Set-Location (Split-Path -Parent $PSScriptRoot)
$settingsFile = Join-Path (Get-Location) '.env.setup'

function Read-Secret([string]$prompt) {
  $secure = Read-Host $prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

function Clean([string]$value) {
  if ($null -eq $value) { return '' }
  return $value.Trim().Trim('"').Trim("'").Trim()
}

$bash = 'C:\Program Files\Git\bin\bash.exe'
if (-not (Test-Path $bash)) { throw 'Git for Windows (bash.exe) was not found. Install Git, then run this again.' }
if (-not (Test-Path 'server\node_modules')) {
  Write-Host 'Installing dependencies first (npm run install:all)...'
  npm run install:all
  if ($LASTEXITCODE -ne 0) { throw 'Dependency install failed.' }
}

$uri = ''
$admin = ''
$fromFile = Test-Path $settingsFile
if ($fromFile) {
  Write-Host 'Reading settings from .env.setup ...'
  foreach ($line in Get-Content $settingsFile) {
    if ($line -match '^\s*#' -or $line -notmatch '=') { continue }
    $pair = $line -split '=', 2          # limit 2: connection strings contain '=' in their options
    switch ($pair[0].Trim()) {
      'MONGODB_URI'    { $uri = Clean $pair[1] }
      'ADMIN_PASSWORD' { $admin = Clean $pair[1] }
    }
  }
}
if (-not $uri) { $uri = Clean (Read-Secret 'MongoDB connection string (starts with mongodb+srv://)') }
if (-not $admin) {
  $admin = Clean (Read-Secret 'Choose an ADMIN password for admin@edumind.ai (8+ characters)')
  if ($admin -ne (Clean (Read-Secret 'Type the admin password again'))) { throw 'The two admin passwords do not match.' }
}

if ($uri -notmatch '^mongodb(\+srv)?://') { throw 'MONGODB_URI does not look like a MongoDB connection string (it should start with mongodb+srv://).' }
if ($uri -match '<password>|<db_password>') { throw 'Replace <db_password> in the connection string with your real database password first.' }
if ($admin.Length -lt 8) { throw 'ADMIN_PASSWORD must be at least 8 characters.' }

try {
  $env:MONGODB_URI = $uri
  $env:ADMIN_PASSWORD = $admin

  Write-Host "`n[1/3] Seeding the cloud database..."
  npm run seed
  if ($LASTEXITCODE -ne 0) { throw 'Seeding failed. Check the connection string, the database user password, and that Atlas Network Access allows 0.0.0.0/0.' }

  Write-Host "`n[2/3] Saving MONGODB_URI in Vercel (hidden)..."
  # Replace any previous value; ignore the error if there was none.
  try { & npx --yes $vercel env rm MONGODB_URI production --yes --scope $scope 2>$null | Out-Null } catch { }
  # Git Bash pipes the exact bytes (no trailing newline) and the value never appears on a command line.
  & $bash -c "node -e `"process.stdout.write(process.env.MONGODB_URI)`" | npx --yes $vercel env add MONGODB_URI production --sensitive --scope $scope"
  if ($LASTEXITCODE -ne 0) { throw 'Could not save MONGODB_URI in Vercel.' }
}
finally {
  Remove-Item Env:MONGODB_URI -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
}

if ($fromFile) {
  Remove-Item $settingsFile -Force
  Write-Host "`nRemoved .env.setup (your secrets are no longer stored on disk)."
}

Write-Host "`n[3/3] Redeploying so the live site uses the database..."
& npx --yes $vercel deploy --prod --yes --scope $scope
if ($LASTEXITCODE -ne 0) { throw 'Deployment failed.' }

Write-Host "`nDone. Open https://edumind-ai-liart.vercel.app and sign in as admin@edumind.ai with the admin password you chose, or create a learner account."

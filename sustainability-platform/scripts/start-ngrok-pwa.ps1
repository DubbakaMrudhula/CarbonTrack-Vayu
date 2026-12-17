param(
  [switch]$BuildAndServePwa
)

$ErrorActionPreference = 'Stop'
$rootDir = Split-Path -Parent $PSScriptRoot
$frontendDir = Join-Path $rootDir 'frontend'
$envFile = Join-Path $rootDir '.env'

function Resolve-NgrokPath {
  $cmd = Get-Command ngrok -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $wingetDir = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
  if (Test-Path $wingetDir) {
    $found = Get-ChildItem $wingetDir -Filter 'ngrok.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($found) { return $found.FullName }
  }
  return $null
}

$ngrokExe = Resolve-NgrokPath
if (-not $ngrokExe) {
  Write-Error 'ngrok CLI was not found. Install it with: winget install --id Ngrok.Ngrok -e'
}

if (Test-Path $envFile) {
  Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*NGROK_AUTHTOKEN\s*=\s*(.+)$') {
      $token = $matches[1].Trim()
      if ($token) { $env:NGROK_AUTHTOKEN = $token }
    }
  }
}

try {
  $null = Invoke-RestMethod -Uri 'http://localhost:8080/api/auth/providers' -TimeoutSec 3 -ErrorAction Stop
  Write-Host 'Backend API on http://localhost:8080 is responding.'
} catch {
  Write-Warning 'Backend API does not appear to respond on http://localhost:8080 yet. Start backend first with: cd backend; .\mvnw.cmd spring-boot:run'
}

$pwaProcess = $null
try {
  if ($BuildAndServePwa) {
    $existing5173 = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
    if ($existing5173) {
      Write-Host 'Frontend/PWA is already listening on http://localhost:5173. Reusing running server.'
    } else {
      Write-Host 'Building and starting production PWA preview on http://localhost:5173...'
      $pwaProcess = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run start:pwa' -WorkingDirectory $frontendDir -PassThru
      $ready = $false
      for ($i = 0; $i -lt 45; $i++) {
        try {
          $null = Invoke-WebRequest -Uri 'http://localhost:5173/manifest.webmanifest' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
          $ready = $true
          break
        } catch {
          Start-Sleep -Seconds 2
        }
      }
      if (-not $ready) {
        Write-Warning 'Timed out waiting for http://localhost:5173/manifest.webmanifest; starting ngrok anyway.'
      }
    }
  } else {
    try {
      $null = Invoke-WebRequest -Uri 'http://localhost:5173/manifest.webmanifest' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
      Write-Host 'Frontend PWA on http://localhost:5173 is responding.'
    } catch {
      Write-Warning 'Frontend PWA is not responding on http://localhost:5173 yet. Run: cd frontend; npm run start:pwa (or pass -BuildAndServePwa).'
    }
  }

  Write-Host 'Starting ngrok HTTPS tunnel -> http://localhost:5173 (serving both PWA frontend and proxied /api backend)...'
  & $ngrokExe start --config (Join-Path $rootDir 'ngrok.yml') vayu
} finally {
  if ($pwaProcess -and -not $pwaProcess.HasExited) {
    Stop-Process -Id $pwaProcess.Id -Force -ErrorAction SilentlyContinue
  }
}

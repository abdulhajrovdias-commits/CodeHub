$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!(Test-Path .env)) {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $password = [BitConverter]::ToString($bytes).Replace("-", "").ToLowerInvariant()
    Set-Content -Encoding ascii -Path .env -Value "CODEHUB_DB_PASSWORD=$password"
}
docker compose up -d --build
if ($LASTEXITCODE -ne 0) { throw "Compose startup failed. See docker compose logs." }

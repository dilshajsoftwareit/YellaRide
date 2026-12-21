# Run from the DriversApp project root after extracting the ZIP into it.
$ErrorActionPreference = 'Stop'
$configPath = Join-Path (Get-Location) 'app.json'
if (!(Test-Path $configPath)) { throw 'Run this script from DriversApp, where app.json exists.' }
if (!(Test-Path '.\assets\yellaride\icon.png') -or !(Test-Path '.\assets\yellaride\adaptive-icon.png')) { throw 'Extract the assets folder into DriversApp first.' }
$config = Get-Content $configPath -Raw | ConvertFrom-Json
if ($null -eq $config.expo) { throw 'Expected an Expo app.json configuration.' }
$backup = "$configPath.icon-backup-$(Get-Date -Format yyyyMMdd-HHmmssfff)"
Copy-Item $configPath $backup
$config.expo | Add-Member -NotePropertyName icon -NotePropertyValue './assets/yellaride/icon.png' -Force
if ($null -eq $config.expo.android) { $config.expo | Add-Member -NotePropertyName android -NotePropertyValue ([PSCustomObject]@{}) -Force }
$config.expo.android | Add-Member -NotePropertyName adaptiveIcon -NotePropertyValue ([PSCustomObject]@{
    foregroundImage = './assets/yellaride/adaptive-icon.png'
    backgroundColor = '#07156A'
}) -Force
if ($config.expo.android.PSObject.Properties['icon']) {
    $config.expo.android.icon = './assets/yellaride/icon.png'
}
$json = $config | ConvertTo-Json -Depth 100
[System.IO.File]::WriteAllText($configPath, $json + [Environment]::NewLine, [System.Text.UTF8Encoding]::new($false))
Write-Host "YellaRide launcher icon configured. Original app.json backed up to $backup."

param([string]$Serial)
$ErrorActionPreference='Stop'
. "$PSScriptRoot\setup-project.ps1" -ToolsOnly
if (!(Test-Path $apk)) { throw 'Run build-apk.ps1 first.' }
$devices=@(adb.exe devices | ForEach-Object { if ($_ -match '^(\S+)\s+device$') { $Matches[1] } })
if (!$Serial -and $devices.Count -eq 1) { $Serial=$devices[0] }
if (!$Serial -or $Serial -notin $devices) { throw 'Connect one authorized device or specify -Serial.' }
$abis=(& adb.exe -s $Serial shell getprop ro.product.cpu.abilist).Trim() -split ','
Assert-StandaloneApk $apk $abis
Invoke-Checked apksigner.bat @('verify',$apk)
Invoke-Checked adb.exe @('-s',$Serial,'install','-r',$apk)
Write-Host "Installed $apk on $Serial"

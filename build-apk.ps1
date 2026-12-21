param([string]$Architectures='arm64-v8a,x86_64',[switch]$VerifyOnly)
$ErrorActionPreference='Stop'
. "$PSScriptRoot\setup-project.ps1" -ToolsOnly
if (!$VerifyOnly) {
    & "$PSScriptRoot\setup-project.ps1"
    $stage=Join-Path $env:USERPROFILE ('YR'+[guid]::NewGuid().ToString('N').Substring(0,6))
    New-Item -ItemType Directory $stage | Out-Null
    Push-Location $root
    try {
        Copy-Item src,assets,*.js,*.ts,*.tsx,*.json -Destination $stage -Recurse
        Set-Location $stage
        Invoke-Checked npm.cmd @('ci','--prefer-offline','--no-audit')
        $env:CI='1'
        Invoke-Checked npx.cmd @('expo','prebuild','--platform','android','--no-install')
        Set-Location android
        $env:NODE_ENV='production'
        Invoke-Checked .\gradlew.bat @(':app:assembleDebug','-PyellaStandalone',"-PreactNativeArchitectures=$Architectures",'--max-workers=3','--console=plain')
        $apk="$root\android\app\build\outputs\apk\debug\app-debug.apk"
        New-Item -ItemType Directory -Force (Split-Path $apk) | Out-Null
        Copy-Item app\build\outputs\apk\debug\app-debug.apk $apk
    } finally { Pop-Location; Write-Host "Build workspace $stage" }
}
Invoke-Checked apksigner.bat @('verify','--verbose','--print-certs',$apk)
Invoke-Checked zipalign.exe @('-c','4',$apk)
$info=& aapt.exe dump badging $apk
if ($LASTEXITCODE -or !($info -match "^package: name='com.yellaride.passenger'") -or !($info -match '^launchable-activity:')) { throw 'Unexpected manifest' }
$info | Select-String '^package:|^launchable-activity:|^sdkVersion|^targetSdkVersion|^uses-permission|^native-code'
Invoke-Checked apkanalyzer.bat @('apk','summary',$apk)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::OpenRead($apk)
try {
    if (!$zip.GetEntry('assets/index.android.bundle').Length -or !$zip.GetEntry('classes.dex')) { throw 'Missing embedded JavaScript or DEX' }
} finally { $zip.Dispose() }
New-Item -ItemType Directory -Force "$out\APK" | Out-Null
if ($apk -ne "$out\APK\app-debug.apk") { Copy-Item $apk "$out\APK\app-debug.apk" }
Get-Item $apk | Format-List FullName,Length
Get-FileHash $apk -Algorithm SHA256 | Format-List
Get-ChildItem "$out\APK","$out\SOURCE_CODE" -File -ErrorAction SilentlyContinue | ForEach-Object {
    (Get-FileHash $_.FullName).Hash+'  '+$_.FullName.Substring($out.Length+1).Replace('\','/')
} | Set-Content "$out\SHA256SUMS.txt" -Encoding ASCII


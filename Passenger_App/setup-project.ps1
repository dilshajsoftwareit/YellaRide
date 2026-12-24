param([switch]$ToolsOnly)
$ErrorActionPreference='Stop'
$root=$PSScriptRoot
if (!(Test-Path "$root\package.json") -and (Test-Path "$root\..\package.json")) { $root=Split-Path $root }
if (!(Test-Path "$root\package.json") -and (Test-Path "$root\SOURCE_CODE\Android-Project.zip")) {
    $root=Join-Path $PSScriptRoot 'project'
    if (!(Test-Path $root)) { Expand-Archive "$PSScriptRoot\SOURCE_CODE\Android-Project.zip" $root }
}
if (!(Test-Path "$root\package.json")) { throw 'Could not find YellaRide source.' }
function Invoke-Checked([string]$Program,[string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
if (!$env:JAVA_HOME) { $env:JAVA_HOME=Split-Path (Split-Path (Get-Command javac.exe).Source) }
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk" }
$sdk=$env:ANDROID_HOME
$tools="$sdk\build-tools\37.0.0"
$env:PATH="$env:JAVA_HOME\bin;$sdk\platform-tools;$sdk\cmdline-tools\latest\bin;$tools;$env:PATH"
$env:ANDROID_SDK_ROOT=$sdk
# Keep the standalone installer separate from Metro's development APK.
$apk="$root\YellaRide-offline.apk"
$out="$root\FINAL_ANDROID_BUILD"
if (Test-Path "$PSScriptRoot\SOURCE_CODE\Android-Project.zip") { $out=$PSScriptRoot }
if (!(Test-Path $apk) -and (Test-Path "$out\APK\app-debug.apk")) { $apk="$out\APK\app-debug.apk" }
if (!$ToolsOnly) {
    Push-Location $root
    try {
        Invoke-Checked java.exe @('-version')
        Invoke-Checked node.exe @('-v')
        if (!(Test-Path "$sdk\cmdline-tools\latest\bin\android.exe")) { throw 'Install Android command line tools in ANDROID_HOME\cmdline-tools\latest.' }
        foreach ($package in 'platform-tools','platforms;android-37.0','build-tools;37.0.0','build-tools;36.0.0','cmake;3.22.1','ndk;27.1.12297006') {
            if (!(Test-Path "$sdk\$($package.Replace(';','\'))\source.properties")) {
                Invoke-Checked android.exe @('--no-metrics',"--sdk=$sdk",'sdk','install',$package)
            }
        }
        if (!(Test-Path 'node_modules\.bin\expo.cmd')) { Invoke-Checked npm.cmd @('ci','--prefer-offline','--no-audit') }
        Invoke-Checked npx.cmd @('expo','install','--check')
    } finally { Pop-Location }
}


function Assert-StandaloneApk([string]$Path, [string[]]$DeviceAbis) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip=[IO.Compression.ZipFile]::OpenRead($Path)
    try {
        if (!$zip.GetEntry('assets/index.android.bundle').Length -or !$zip.GetEntry('classes.dex')) {
            throw 'Missing embedded JavaScript or DEX. Run build-apk.ps1 to create a standalone APK.'
        }
        if ($DeviceAbis -and !($DeviceAbis | Where-Object { $zip.GetEntry("lib/$_/libreactnative.so") })) {
            throw "APK is incompatible with $($DeviceAbis -join ', '). Run build-apk.ps1 for this device."
        }
    } finally { $zip.Dispose() }
}

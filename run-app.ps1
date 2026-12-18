param([string]$Serial)
$ErrorActionPreference='Stop'
. "$PSScriptRoot\setup-project.ps1" -ToolsOnly
if (!(Test-Path $apk)) { & "$PSScriptRoot\build-apk.ps1" }
if (!$Serial) {
    $ids=@(adb.exe devices | ForEach-Object { if ($_ -match '^(\S+)\s+device$') { $Matches[1] } })
    if (!$ids.Count -and (Test-Path "$sdk\emulator\emulator.exe")) {
        $avd=& "$sdk\emulator\emulator.exe" -list-avds | Select-Object -First 1
        if ($avd) {
            Start-Process "$sdk\emulator\emulator.exe" -ArgumentList @('-avd',$avd) -WindowStyle Hidden
            for ($i=0;$i -lt 90;$i++) {
                Start-Sleep 2
                $ids=@(adb.exe devices | ForEach-Object { if ($_ -match '^(emulator-\d+)\s+device$') { $Matches[1] } })
                if ($ids.Count -eq 1 -and (adb.exe -s $ids[0] shell getprop sys.boot_completed) -eq '1') { break }
            }
        }
    }
    if ($ids.Count -ne 1) { throw 'Specify one authorized device with -Serial.' }
    $Serial=$ids[0]
}
& "$PSScriptRoot\install-apk.ps1" -Serial $Serial
Invoke-Checked adb.exe @('-s',$Serial,'shell','am','start','-W','-n','com.yellaride.passenger/.MainActivity')
Start-Sleep 4
Invoke-Checked adb.exe @('-s',$Serial,'logcat','-d','-t','250','AndroidRuntime:E','ReactNativeJS:V','*:S')

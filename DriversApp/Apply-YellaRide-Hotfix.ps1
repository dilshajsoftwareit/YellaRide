$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
$edits = [ordered]@{}
function Read-Source([string]$path) {
    $full = Join-Path $root $path
    if (!(Test-Path -LiteralPath $full)) { throw "Missing $path. Run from DriversApp." }
    return [IO.File]::ReadAllText($full).Replace("`r`n", "`n")
}
function Replace-Required([string]$source, [string]$old, [string]$new, [string]$label) {
    if ($source.Contains($new)) { return $source }
    if (!$source.Contains($old)) { throw "Unexpected source at $label. No files were changed. Send this file for review." }
    return $source.Replace($old, $new)
}
$path = 'src/screens/auth/WelcomeScreen.tsx'
$s = Read-Source $path
$s = Replace-Required $s 'useRef<ScrollView>(null)' 'useRef<React.ComponentRef<typeof ScrollView>>(null)' $path
$edits[$path] = $s

$path = 'src/screens/ride/ChatScreen.tsx'
if (Test-Path (Join-Path $root $path)) {
    $s = Read-Source $path
    if ($s.Contains('useRef<ScrollView>(null)')) {
        $edits[$path] = $s.Replace('useRef<ScrollView>(null)', 'useRef<React.ComponentRef<typeof ScrollView>>(null)')
    }
}

$path = 'src/components/LiveNavMap.tsx'
$s = Read-Source $path
$s = Replace-Required $s 'demo=true;follow=true;trail=[];' "demo=true;follow=true;trail=[];post({t:'demoStart'});" 'map start event'
$s = Replace-Required $s 'window.recenter=function(){' ("window.toggleDemo=function(){if(demo)window.stopDemo();else window.startDemo();};" + "`n" + 'window.recenter=function(){') 'map toggle'
$old = @'
  const toggleDemo = () => {
    if (demo === 'off') {
      run('window.startDemo()');
      setDemo('driving');
    } else {
      run('window.stopDemo()');
      setDemo('off');
    }
  };
'@
$new = @'
  const toggleDemo = () => {
    if (showDemoButton && hasRoute) run('window.toggleDemo()');
  };
'@
$s = Replace-Required $s $old.Replace("`r`n","`n") $new.Replace("`r`n","`n") 'map button'
$old = @'
    if (demo === 'off') { run('window.startDemo()'); setDemo('driving'); }
    else { run('window.stopDemo()'); setDemo('off'); }
  }, [demoSignal, demo, hasRoute, run, showDemoButton]);
'@
$new = @'
    run('window.toggleDemo()');
  }, [demoSignal, hasRoute, run, showDemoButton]);
'@
$s = Replace-Required $s $old.Replace("`r`n","`n") $new.Replace("`r`n","`n") 'map signal effect'
$s = Replace-Required $s "      } else if (m.t === 'demoEnd') setDemo('done');" ("      } else if (m.t === 'demoStart') setDemo('driving');" + "`n" + "      else if (m.t === 'demoEnd') setDemo('done');") 'map message listener'
$edits[$path] = $s

$path = 'src/screens/home/HomeScreen.tsx'
$s = Read-Source $path
if (!$s.Contains('isDemoMode')) {
    $s = Replace-Required $s "import { useTheme } from '../../hooks/useTheme';" ("import { useTheme } from '../../hooks/useTheme';" + "`n" + "import { isDemoMode } from '../../config/policy';") 'Home demo import'
}
$s = Replace-Required $s 'demoSignal={demoMapSignal}' 'demoSignal={isDemoMode() ? demoMapSignal : undefined}' 'Home demo signal'
$edits[$path] = $s

$backup = Join-Path ([IO.Path]::GetTempPath()) ("YellaRide-Hotfix-" + [Guid]::NewGuid().ToString('N'))
foreach ($path in $edits.Keys) {
    $dest = Join-Path $backup $path
    [void](New-Item -ItemType Directory -Force -Path (Split-Path $dest -Parent))
    Copy-Item -LiteralPath (Join-Path $root $path) -Destination $dest
}
foreach ($path in $edits.Keys) {
    $file = Join-Path $root $path
    $original = [IO.File]::ReadAllText($file)
    $updated = $edits[$path]
    if ($original.Contains("`r`n")) { $updated = $updated.Replace("`n","`r`n") }
    [IO.File]::WriteAllText($file, $updated, [System.Text.UTF8Encoding]::new($false))
    Write-Host "Patched: $path"
}
Write-Host "Original files backed up to $backup"
Write-Host 'Run: npm run typecheck; npm run lint; npm test'

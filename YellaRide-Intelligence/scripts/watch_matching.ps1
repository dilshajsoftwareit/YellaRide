# Read-only local fleet dashboard. Never display the service credential.
param([switch]$Once, [ValidateRange(5,300)][int]$IntervalSeconds=15)
$ErrorActionPreference = 'Stop'
$tokenPath = Join-Path (Split-Path $PSScriptRoot -Parent) '.venv/fleet-token.txt'
$base = 'http://127.0.0.1:18002/api/v1/matching'
do {
    $headers = @{Authorization = 'Bearer ' + (Get-Content -LiteralPath $tokenPath -Raw).Trim()}
    $m = Invoke-RestMethod "$base/metrics" -Headers $headers -TimeoutSec 5 -MaximumRedirection 0
    $model = Invoke-RestMethod "$base/models/health" -Headers $headers -TimeoutSec 5 -MaximumRedirection 0
    if (!$Once) { Clear-Host }
    Write-Output "YellaRide | Local fleet | $(Get-Date -Format 'HH:mm:ss') | Ctrl+C to stop"
    Write-Output 'Blank = no samples. Demo routing is simulated.'
    [pscustomobject]@{
        'Success fraction' = $m.matching_success_rate
        'Acceptance fraction' = $m.acceptance_rate
        'Reassignment fraction' = $m.reassignment_rate
        'Pickup error (min)' = $m.pickup.pickup_mae_minutes
        'Routing baseline error (min)' = $m.pickup.routing_mae_minutes
        'Average idle (min)' = $m.pickup.idle_minutes
        'ML pickups' = $m.pickup.ml_pickups
        'Model ready' = $model.ready
        'Model version' = $model.version
        'Worker ML decisions' = $m.worker.counts.ml_decisions
        'Worker fallback decisions' = $m.worker.counts.fallback_decisions
        'Worker p95 latency (ms)' = $m.worker.samples.total_ms.p95
        'Worker p95 candidates attempted' = $m.worker.samples.candidates_routed.p95
    } | Format-List
    if (!$Once) { Start-Sleep -Seconds $IntervalSeconds }
} until ($Once)

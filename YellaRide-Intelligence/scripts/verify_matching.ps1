# Windows development only. Never use the configured application database.
param([string]$PgBin = 'C:/Program Files/PostgreSQL/17/bin',
      [int]$RedisPort = 0, [switch]$Benchmark, [switch]$MatchingOnly, [switch]$Monaco,
      [switch]$Swagger)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$py = Join-Path $project '.venv/Scripts/python.exe'
$dir = Join-Path ([IO.Path]::GetTempPath()) ('yr-' + [guid]::NewGuid().ToString('N'))
$before = @{}
foreach ($key in 'DB_PORT','DB_HOST','DB_NAME','DB_USER','DB_PASSWORD','PGPASSWORD','YR_ISOLATED_TEST','REDIS_PORT','REDIS_HOST','RUN_REDIS_TESTS','ML_INFERENCE_ENABLED','OSRM_BASE_URL','ORS_API_KEY','ORS_BASE_URL','PYTHONOPTIMIZE','SPRING_URL','SPRING_TOKEN') {
    $before[$key] = [Environment]::GetEnvironmentVariable($key)
}
function Invoke-YellaChecked {
    $exe = $args[0]
    $params = $args[1..($args.Length-1)]
    & $exe @params
    if ($LASTEXITCODE) { throw "Failed: $exe ($LASTEXITCODE)" }
}
Push-Location $project
try {
    New-Item -ItemType Directory -Path $dir | Out-Null
    New-Item -ItemType Directory -Path test-results -Force | Out-Null
    $env:DB_PORT = Get-Random -Minimum 35000 -Maximum 49000
    $env:DB_HOST = '127.0.0.1'
    $env:DB_NAME = 'yellaride_test'
    $env:DB_USER = 'yr_test'
    $env:DB_PASSWORD = [guid]::NewGuid().ToString('N')
    if ($Swagger) {
        $env:DB_PORT = '36329'
        $demoPassword = Join-Path $project '.venv/swagger-demo-db.pw'
        if (!(Test-Path -LiteralPath $demoPassword)) {
            Set-Content -LiteralPath $demoPassword -Value $env:DB_PASSWORD -Encoding ascii -NoNewline
        }
        $env:DB_PASSWORD = (Get-Content -LiteralPath $demoPassword -Raw).Trim()
        if ($env:DB_PASSWORD -notmatch '^[a-f0-9]{32}$') { throw 'Invalid Swagger demo password file' }
    }
    $env:PGPASSWORD = $env:DB_PASSWORD
    $env:REDIS_HOST = '127.0.0.1'
    $env:REDIS_PORT = if ($RedisPort) { $RedisPort } else { 1 }
    $env:RUN_REDIS_TESTS = if ($RedisPort) { '1' } else { '0' }
    $env:ML_INFERENCE_ENABLED = 'false'
    $env:OSRM_BASE_URL = 'http://127.0.0.1:1'
    $env:PYTHONOPTIMIZE = '0'
    $env:ORS_BASE_URL = 'http://127.0.0.1:1'
    $env:ORS_API_KEY = 'offline-test-placeholder'
    $env:SPRING_URL = 'https://127.0.0.1:1'
    $env:SPRING_TOKEN = [guid]::NewGuid().ToString('N')
    $env:DB_PASSWORD | Set-Content "$dir/pw" -Encoding ascii
    Invoke-YellaChecked "$PgBin/initdb.exe" -D "$dir/data" -U yr_test -A scram-sha-256 "--pwfile=$dir/pw" -E UTF8 --locale=C
    Invoke-YellaChecked "$PgBin/pg_ctl.exe" -D "$dir/data" -l "$dir/server.log" -o "-h 127.0.0.1 -p $env:DB_PORT" -w start
    Invoke-YellaChecked "$PgBin/createdb.exe" -h 127.0.0.1 -p $env:DB_PORT -U yr_test yellaride_test
    Invoke-YellaChecked "$PgBin/psql.exe" -h 127.0.0.1 -p $env:DB_PORT -U yr_test -d yellaride_test -v ON_ERROR_STOP=1 -c 'CREATE EXTENSION postgis; SELECT postgis_version();'
    Invoke-YellaChecked $py -m alembic upgrade head
    Invoke-YellaChecked $py -c "from app.database.connection import engine; import sys,pathlib; c=engine.connect(); q=c.exec_driver_sql; assert pathlib.Path(q('show data_directory').scalar()).samefile(sys.argv[1]); assert q('select current_database(),inet_server_port(),host(inet_server_addr())').one()==('yellaride_test',int(sys.argv[2]),'127.0.0.1'); assert not any(q('select count(*) from '+t).scalar() for t in ('drivers','driver_locations','ride_requests','matching_events','driver_match_results','service_areas','location_history')); print(q('select version_num from alembic_version').scalar())" "$dir/data" $env:DB_PORT
    if ($Swagger) {
        $env:REDIS_PORT = '16381'
        $env:OSRM_BASE_URL = 'http://127.0.0.1:15001'
        $demoInfo = Join-Path $project '.venv/swagger-demo-db.json'
        @{port=[int]$env:DB_PORT; passwordFile=$demoPassword} | ConvertTo-Json | Set-Content -LiteralPath $demoInfo -Encoding UTF8
        Write-Host "pgAdmin: 127.0.0.1:$env:DB_PORT / yellaride_test / yr_test"
        Invoke-YellaChecked $py -m scripts.swagger_demo "$dir/data"
        return
    }
    $env:YR_ISOLATED_TEST = '1'
    Invoke-YellaChecked $py -m pytest tests -k matching -q -rs --tb=short --junitxml=test-results/matching-results.xml
    if (!$MatchingOnly) {
        Invoke-YellaChecked $py -m pytest -q -rs --tb=short --junitxml=test-results/pytest-results.xml
    }
    if ($Monaco) {
        if ($RedisPort -ne 16381) { throw 'Monaco check requires dedicated Redis port 16381' }
        Invoke-YellaChecked $py -m scripts.verify_matching_providers
        Invoke-YellaChecked $py -m scripts.smoke_matching
    }
    if ($Benchmark) {
        Invoke-YellaChecked $py -m scripts.benchmark_matching | Tee-Object -FilePath test-results/benchmark.txt
    }
} finally {
    if (Test-Path "$dir/data/postmaster.pid") { & "$PgBin/pg_ctl.exe" -D "$dir/data" -m fast -w stop }
    foreach ($key in $before.Keys) { [Environment]::SetEnvironmentVariable($key,$before[$key]) }
    Pop-Location
    if ((Test-Path $dir) -and !(Test-Path "$dir/data/postmaster.pid") -and
        (Split-Path $dir -Leaf) -match '^yr-[a-f0-9]{32}$' -and (Resolve-Path $dir).Path -eq $dir) {
        Remove-Item -LiteralPath $dir -Recurse -Force
    }
}

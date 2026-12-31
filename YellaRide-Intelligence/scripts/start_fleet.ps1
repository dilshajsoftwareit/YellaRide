# Run in a dedicated PowerShell process, not dot-sourced.
param([switch]$ExtraDrivers)
$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$root=Join-Path $env:LOCALAPPDATA 'YellaRide/dev17'
$bin='C:/Program Files/PostgreSQL/17/bin'
$py='.venv/Scripts/python.exe'
function Invoke-DevCommand {
    $exe=$args[0]
    $params=$args[1..($args.Length-1)]
    & $exe @params
    if ($LASTEXITCODE) {throw "Failed: $exe"}
}
$env:DB_HOST='127.0.0.1'
$env:DB_PORT='36330'
$env:DB_NAME='yellaride_dev'
$env:DB_USER='yr_dev'
$env:REDIS_HOST='127.0.0.1'
$env:REDIS_PORT='16381'
$env:OSRM_BASE_URL='http://127.0.0.1:15001'
$env:ORS_API_KEY='offline'
$env:SPRING_URL='https://127.0.0.1:1'
$env:SPRING_TOKEN=[guid]::NewGuid().ToString('N')
$env:ML_INFERENCE_ENABLED='false'
New-Item -ItemType Directory -Force -Path $root | Out-Null
if (!(Test-Path "$root/pw") -and !(Test-Path "$root/data")) {
    [guid]::NewGuid().ToString('N') | Set-Content "$root/pw" -Encoding ascii -NoNewline
}
$env:DB_PASSWORD=(Get-Content "$root/pw" -Raw).Trim()
$env:PGPASSWORD=$env:DB_PASSWORD
if ($ExtraDrivers) {
    Invoke-DevCommand $py -m scripts.fleet_demo "$root/data" --extra
    exit
}
if (!(Test-Path "$root/data/PG_VERSION")) {
    Invoke-DevCommand "$bin/initdb.exe" -D "$root/data" -U yr_dev -A scram-sha-256 "--pwfile=$root/pw" -E UTF8 --locale=C
}
& "$bin/pg_ctl.exe" -D "$root/data" status
if ($LASTEXITCODE -ne 0) {
    Invoke-DevCommand "$bin/pg_ctl.exe" -D "$root/data" -l "$root/server.log" -o '-h 127.0.0.1 -p 36330' -w start
}
$pgArgs=@('-h','127.0.0.1','-p','36330','-U','yr_dev')
$actual=& "$bin/psql.exe" @pgArgs -XAt -d postgres -c 'SHOW data_directory'
if ($LASTEXITCODE -or (Resolve-Path $actual).Path -ne (Resolve-Path "$root/data").Path) {throw 'Wrong database cluster'}
$exists=& "$bin/psql.exe" @pgArgs -XAt -d postgres -c "SELECT 1 FROM pg_database WHERE datname='yellaride_dev'"
if (!$exists) {Invoke-DevCommand "$bin/createdb.exe" @pgArgs yellaride_dev}
Invoke-DevCommand "$bin/psql.exe" @pgArgs -X -d yellaride_dev -c 'CREATE EXTENSION IF NOT EXISTS postgis'
Invoke-DevCommand $py -m alembic upgrade head
Invoke-DevCommand $py -m scripts.fleet_demo "$root/data"

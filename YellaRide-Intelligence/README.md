# YellaRide Intelligence

FastAPI routing, ETA and internal driver recommendations for Spring Boot. Start with the [ADM01–12 module ledger](docs/driver_matching/ARCHITECTURE.md), [matching API](docs/driver_matching/API_DOCUMENTATION.md), [test report](docs/driver_matching/TESTING_REPORT.md), [reliability and speed changes](docs/driver_matching/CHANGES.md) and [deployment checks](docs/driver_matching/DEPLOYMENT_GUIDE.md).

## Verification first (Windows, 2026-12-29)

Use the inner project folder, not the Downloads parent. After installing the dependencies and creating local settings as below, run:

```powershell
.\scripts\verify_matching.ps1 -MatchingOnly
# Optional real Redis + full suite + synthetic benchmark
docker run --rm -d --name yr-test-cache -p 127.0.0.1:16381:6379 redis:7-alpine
.\scripts\verify_matching.ps1 -RedisPort 16381 -Benchmark
docker stop yr-test-cache
```

The runner provisions a separate disposable PostgreSQL 17 cluster with PostGIS, checks its identity and emptiness, runs migrations and writes JUnit to test-results. It never uses the application's database for fixtures. Omit RedisPort to skip the real Redis test. For a full local road and dispatch smoke, see [Monaco instructions](docs/driver_matching/DEPLOYMENT_GUIDE.md). [Current verification matrix](docs/driver_matching/TESTING_REPORT.md) distinguishes real local services from mock Spring. Do not run the manual fixture commands below on an existing database.

## Local PowerShell setup

Use Python 3.11, PostgreSQL 17 with matching PostGIS installed, and optionally Redis. Run at the project root. Skip venv creation if reusing the verified local environment. Full test and training dependencies include the runtime requirements. Runtime only uses `requirements.txt`.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-ml.txt
python -m pip check
if (!(Test-Path .env)) { Copy-Item .env.example .env }
$env:Path = "C:\Program Files\PostgreSQL\17\bin;$env:Path"
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "5432"
$env:DB_NAME = "yellaride_test"
$env:DB_USER = "yr_app"
$env:MATCHING_TOKEN = python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Keep these process variables in the same shell. Alternatively edit the ignored .env using a secret manager. Set OSRM_BASE_URL to a working base URL without the route path. ORS needs a key for fallback. Leave SPRING_URL and SPRING_TOKEN empty until a staging authority is available. Synthetic models remain disabled. The API starts without those external services but matching requires a migrated database and active area.

## New disposable local database only

Point PostgreSQL tools at an isolated server with no existing test schema. These examples use a local administrator for provisioning and a development database owner for migrations. Stop on any provisioning error. Separate owner and runtime roles for deployment. Never run fixtures on a shared server.

```powershell
createuser -h $env:DB_HOST -p $env:DB_PORT -U postgres -P yr_app
if ($LASTEXITCODE) { throw "Check isolated role setup" }
createdb -h $env:DB_HOST -p $env:DB_PORT -U postgres -O yr_app yellaride_test
if ($LASTEXITCODE) { throw "Use a fresh test database" }
psql -h $env:DB_HOST -p $env:DB_PORT -U postgres -d yellaride_test -v ON_ERROR_STOP=1 -c "CREATE EXTENSION postgis"
if ($LASTEXITCODE) { throw "PostGIS unavailable" }
$env:DB_PASSWORD = [Net.NetworkCredential]::new('',(Read-Host 'yr_app password' -AsSecureString)).Password
python -m alembic current
python -m alembic upgrade head --sql | Set-Content -Encoding utf8 "$env:TEMP\yr-upgrade.sql"
Get-Content "$env:TEMP\yr-upgrade.sql"
python -m alembic upgrade head
python -m alembic current
```

See [database design](docs/driver_matching/DATABASE_DESIGN.md) before upgrading an existing clone. Do not use init_db to evolve schemas. Configure Redis for a dedicated test instance. If Docker is available this creates a temporary loopback-only instance.

```powershell
docker run --rm -d --name yr-test-redis -p 127.0.0.1:6381:6379 redis:7-alpine
$env:REDIS_HOST = "127.0.0.1"
$env:REDIS_PORT = "6381"
python -c "import os,redis; print(redis.Redis(host=os.environ['REDIS_HOST'], port=int(os.environ['REDIS_PORT'])).ping())"
$env:RUN_REDIS_TESTS = "1"
```

## Verify and run

The lifecycle test inserts synthetic profiles and a service polygon. Use a fresh disposable database for each run. Omit RUN_REDIS_TESTS when Redis is unavailable. The benchmark creates and removes its own scratch schema.

```powershell
$env:YR_ISOLATED_TEST = "1"
python -m pytest -v
python -m scripts.simulate_matching
python -m scripts.benchmark_matching
python -m scripts.generate_synthetic_data
python -m scripts.train_matching_models datasets/synthetic/test.jsonl demo01
python -m scripts.evaluate_matching_models artifacts/models/demo01/report.json
python -m uvicorn app.main:app --reload
```

Use a new version for every training run. On an approved historical store, run `python -m scripts.export_matching` then `python -m scripts.train_matching_models datasets/historical.jsonl candidate01`. Follow [ML review](docs/driver_matching/ML_PIPELINE.md). Never promote synthetic data.

Open [Swagger UI](http://127.0.0.1:8000/docs). If occupied, add `--port 18001` and adjust the client. In a second authorized shell, supply the same internal token securely. The lifecycle fixture includes the example area. When starting from an empty database provision an approved active service area first. Without fresh drivers and a provider expect NO_DRIVER.

```powershell
$base = "http://127.0.0.1:8000/api/v1"
if (!$env:MATCHING_TOKEN) { $env:MATCHING_TOKEN = [Net.NetworkCredential]::new('',(Read-Host 'Internal token' -AsSecureString)).Password }
$headers = @{ Authorization = "Bearer $env:MATCHING_TOKEN" }
function Invoke-YellaRideRequest($Method, $Route, $Body) {
    Invoke-RestMethod -Uri "$base/$Route" -Method $Method -Headers $headers -ContentType 'application/json' -Body ($Body | ConvertTo-Json -Depth 6)
}
Invoke-YellaRideRequest PUT drivers/demo/profile @{ profile_version=1; vehicle_type='AUTO'; vehicle_capacity=3; is_active=$true; documents_verified=$true }
Invoke-YellaRideRequest PUT drivers/demo/availability @{ state_version=1; state='AVAILABLE' }
Invoke-YellaRideRequest POST drivers/location @{ driver_id='demo'; latitude=17.69; longitude=83.22; accuracy=5; timestamp=[DateTime]::UtcNow.ToString('o') }
$body = @{ ride_id=[guid]::NewGuid().ToString('N'); passenger_id='P101'; pickup=@{latitude=17.6868;longitude=83.2185}; destination=@{latitude=17.72;longitude=83.31}; vehicle_type='AUTO'; ride_type='INSTANT'; requested_at=[DateTime]::UtcNow.ToString('o') }
Invoke-YellaRideRequest POST matching/validate-request $body
Invoke-YellaRideRequest POST matching/drivers $body
Invoke-RestMethod "$base/matching/$($body.ride_id)/status" -Headers $headers
```

Stop the development process with Ctrl+C. If you created the disposable container, run `docker stop yr-test-redis`. Spring owns booking, dispatch and confirmation. See [integration contract](docs/driver_matching/SPRING_BOOT_INTEGRATION.md) and [progress](docs/driver_matching/DEVELOPMENT_PROGRESS.md).

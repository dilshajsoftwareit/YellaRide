# Intelligent pickup route optimization

**Local use only.** The service compares the passenger's original location with nearby road points. It returns advice and never changes a booking, dispatches a driver or records consent. A returned road or a walkable path cannot establish permission to stop or physical safety.

[API and map](API-Reference.md) · [Configuration and access evidence](Configuration.md) · [Testing and readiness](Completion-Report.md)

## Start a private preview

Run from PowerShell on the development machine. Use the existing project environment and local services. The optional synthetic mode requires no live routing accounts or Redis service. The main app still needs its usual import-time configuration.

```powershell
Set-Location D:\YellaRide\YellaRide-ETA\YellaRide-Intelligence
.\venv\Scripts\Activate.ps1
$env:M06_DEMO_ENABLED = 'true'
python -m uvicorn app.main:app --host 127.0.0.1 --port 8121
```

Open [the synthetic map](http://127.0.0.1:8121/api/v1/pickup/visualization#demo) and click **Optimize**. The default demonstration has five candidates with an original ETA of 360 seconds and a proposed ETA of 190 seconds. Select the red and gray markers to inspect their exclusion reasons. Disable alternatives and rerun to retain the original. These are fictional measurements. For live data use [the live map](http://127.0.0.1:8121/api/v1/pickup/visualization) and verify the mode label before submitting.

## Architecture

```mermaid
flowchart TD
    A[FastAPI pickup input] --> B[GPS and constraints]
    B --> C[Original point and permitted road discovery]
    C --> D[Access evidence]
    D -->|Restricted or unknown alternative| X[Explain exclusion]
    D -->|Original baseline or eligible road| E[M05 fastest driving route]
    E --> F[M04 ETA or common provider time]
    F --> G[Pedestrian route and walking cap]
    G --> H[Score eligible candidates]
    H --> I[Check savings and preferences]
    I --> J[Advisory response and GeoJSON]
    X --> J
    J --> K[Leaflet or coordinate preview]
```

- [Integration](../../../app/main.py) installs the router and services once. The FastAPI lifespan shares a single HTTPX client for M06 nearest-road and pedestrian calls. M05 retains its existing transports. [Dependencies](../../../app/pickup_optimization/dependencies.py) inject the same monitored M05 service as the main route endpoints. The synthetic service has separate providers, caches and counters.
- [Validation](../../../app/pickup_optimization/validation.py) checks finite coordinates and computes great-circle distance for filtering only. Missing accuracy, accuracy above 50 m, exceeding the configured GPS maximum, opting out or a zero walking allowance prevents alternatives. A 31–50 m reading produces a warning. Walking allowance is capped by the operator maximum.
- [Discovery](../../../app/pickup_optimization/candidates.py) always constructs the original. OSRM nearest uses the driving profile and longitude first. Both reported snap distance and direct separation must fit the smaller of radius and walking limit. Reject points under 5 m from an earlier point. The configured count includes the original. IDs hash type and coordinates rounded to seven decimal places.
- [Access evaluation](../../../app/pickup_optimization/accessibility.py) separates access evidence from routing. An unknown original may supply an ETA baseline but cannot be presented as an approved stop. A restricted original is excluded, so it cannot supply savings. Unknown and restricted alternatives never enter the driving shortlist.
- [Driving](../../../app/pickup_optimization/routing.py) requests one fastest M05 route for each shortlisted point. This limits external calls. M05 performs raw caching, routing fallback and M04 prediction. A mixed set uses the provider durations of the selected paths for everyone. No second fetch occurs. One returned route per point means no other returned path needs reselection. This compares the chosen paths and cannot guarantee the fastest unreturned alternative under another timing model.
- [Walking](../../../app/pickup_optimization/walking.py) uses ORS foot-walking. The original needs zero relocation. Alternatives require positive distance and duration, two distinct points, valid coordinates, plausible distance, endpoints within tolerance and a path inside the walking allowance. Failure leaves the candidate visible but ineligible. Neither driving nor a straight-line estimate substitutes for a walk.
- [Orchestration](../../../app/pickup_optimization/service.py) uses separate bounded semaphores for driving and pickup-provider calls. The whole pipeline has a deadline and propagates cancellation. A provider failure may leave only the original. Stage timings cover service execution, excluding HTTP transport and final serialization.

## Scoring and recommendation

[Scoring](../../../app/pickup_optimization/scoring.py) uses verified, complete metrics. For ETA and driving distance the benefit is (maximum − candidate) / (maximum − minimum), or 1 for a tie. Walking benefit is clamped to [0,1] from 1 − walking meters / effective limit. At zero allowance only a zero walk earns 1. Access benefit uses the road score, with a verified designated point receiving 1. Designation never overrides missing or adverse access information.

The default score is 0.45 × ETA benefit + 0.20 × distance benefit + 0.25 × walking benefit + 0.10 × accessibility. Higher wins. Equal scores favor less walking, lower driver ETA and finally the candidate ID. Component scores and rank are in candidate metadata.

[Recommendations](../../../app/pickup_optimization/recommendation.py) require a comparable original ETA, passenger permission, a better score than an eligible original, positive driver and effective time savings and at least the configured minimum for both. Effective pickup time is max(driver ETA, walk time). Driver wait is max(0, walk time − ETA). Passenger wait is max(0, ETA − walk time). The best qualifying point remains a proposal until the passenger confirms through a future authorized backend.

## Cache and reliability

[PickupCache](../../../app/pickup_optimization/cache.py) uses the existing M03 Redis client. Keys use `yellaride:m06:pickup:<version>:<operation>:<digest>`. The digest includes provider endpoints and profile choices, credential availability, relevant coordinates and operation constraints. The roads snapshot serves both snapping and nearby discovery. Access keys include the registry revision and the registry is checked again for freshness. Walking keys include both endpoints and tolerance. Dynamic limits are applied after retrieval. M05 exclusively owns driving snapshots.

The cache stores JSON provider data without driver IDs, scores, proposals or confirmations. Geometry still contains sensitive location data. Use a private Redis instance and restrict access. Reads check key identity and deserialize typed values. Invalid data triggers fresh provider work. Empty or failed results are not cached. Outages permit a bounded 512-entry local fallback with monotonic expiry. Redis calls have a half-second timeout. The synthetic preview uses local storage only. For a targeted invalidation call PickupCache.invalidate with the original operation and identity. Bump the configuration version and restart all workers for broader changes. Old keys expire. Never flush the database.

## Integration boundaries

The caller supplies the driver and passenger locations. No account, driver availability or entitlement checks are made by the pickup module. A future backend must authorize both parties, revalidate freshness and permission at acceptance, bind the proposal to the ride and passenger, record explicit confirmation, handle invalidation and retries, and only then update dispatch. Preserve the chosen pickup and route geometry separately from the original GPS reading. Do not send demo results to booking systems.

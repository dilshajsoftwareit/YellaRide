# Spatial data and transaction boundaries

Run Alembic through `c07_adm` after enabling PostGIS. The two earlier revisions contained no DDL. The forward migration bootstraps missing baseline tables and adds columns and constraints to the inspected schemas. It preserves old match rows with null Spring IDs. Existing rows start offline and unverified until synchronized. Existing GPS must be refreshed. Do not assume arbitrary older schemas are compatible. Review generated SQL, duplicate driver per attempt rows and invalid scores before deployment. Restore from backup for rollback.

|Table|Key and responsibilities|
|---|---|
|drivers|driver_id PK. Versioned duty JSON, state, workload and driver-attributable totals. Partial active vehicle index.|
|driver_locations|driver_id PK. Current geography, H3, accuracy, speed, heading, reported event_at and received updated_at. GiST and event time indexes. Legacy is_available ignored.|
|location_history|Sampled geography history. Existing interval and retention settings.|
|service_areas|Active multipolygons, GiST, pickup ST_Covers including boundaries.|
|ride_requests|Internal bigint PK, unique external ride_id and current offer_id. Geography, fingerprint, redacted payload, current recommendation, state and attempt. No passenger account or authoritative booking.|
|driver_match_results|FK to request and driver, unique per request/attempt/driver. Score, rank and prediction-time features. Legacy selected is never treated as confirmation.|
|matching_events|Unique global event_id, request FK, attempt, driver and offer references, kind, data and indexed UTC recording time.|

Profile and GPS writes serialize on the driver row. Conditional insert and row lock serialize the ride. Candidate reads release their connection before async routing. The final write rechecks attempt and state. Ranked rows and the recommendation event commit together. The service commits intent before calling Spring and locks the ride during each short HTTP operation. Avoid synchronous callbacks inside Spring’s response path.

Treat locations, names and offer references as restricted. Use separate migration and runtime roles. Limit runtime to required table reads, inserts, updates and sequence usage. Reserve deletion for the offline cleanup role. `python -m scripts.prune_matching` previews up to 1,000 terminal projections older than RETENTION_DAYS. `--apply` permanently removes their events, results and projection in one transaction. Retain longer than all replay windows, export labels first and back up. Unresolved attempts and legacy records require reconciliation. Existing GPS cleanup is separate.

### Verification and replay (2026-12-29)

No new schema or migration. The Windows verifier creates a random-port SCRAM cluster, checks the physical data directory, address, port, database and empty business tables before enabling truncating tests. Never point these fixtures at a persistent server. Tests inspect the location GiST index, both matching-result foreign keys and the per-attempt unique constraint. The selected flag records successful dispatch (OFFERED), not final confirmation. An expired hold remains ineligible until Spring sends a newer snapshot. Eligibility is re-read after routing and before reserve; only Spring can close the last race atomically.

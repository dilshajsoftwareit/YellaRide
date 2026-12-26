
# M04 - Production Routing Integration

## 1. Project Information

- Project: YellaRide Intelligence Layer
- Feature: ETA and Route Optimization
- Module: M04
- Component: Production Routing Integration
- Python Version: 3.10

## 2. Objective

Integrate road-routing providers with the existing
ETA calculation services to calculate road-based
distances, travel durations and arrival times.

The integration supports automatic provider failover
and optional estimated ETA calculations.

## 3. Routing Providers

### OSRM

- Primary routing provider.
- Provides road distance and travel duration.
- Uses the configured OSRM base URL.
- Supports the current driving routing profile.

### OpenRouteService

- Secondary routing provider.
- Used when the primary provider is unavailable.
- Requires a configured API key.
- Uses the configured ORS base URL.

## 4. Core Components

### Production Routing Adapter

File: app/services/production_routing.py

Responsibilities:

- Convert ETA coordinates into routing requests.
- Connect the ETA engine to the routing service.
- Validate provider responses.
- Convert kilometers into meters.
- Convert minutes into seconds.
- Preserve routing provider information.
- Translate routing failures into service errors.

### Production ETA Factory

File: app/services/eta_factory.py

Responsibilities:

- Initialize the production routing adapter.
- Configure the distance engine.
- Configure the ETA engine.
- Inject routing and distance resolvers.
- Enable or disable estimated fallback.

### ETA Engine

File: app/services/eta_engine.py

Responsibilities:

- Calculate base ETA.
- Apply supported vehicle-based adjustments.
- Apply traffic adjustments.
- Apply ETA correction factors.
- Calculate estimated arrival timestamps.
- Handle routing unavailability.

### Multi-Stop ETA Engine

File: app/services/multi_stop_eta.py

Responsibilities:

- Process consecutive journey waypoints.
- Calculate distance and ETA for every leg.
- Include intermediate stop durations.
- Calculate cumulative journey distance.
- Calculate cumulative journey duration.
- Calculate the final estimated arrival time.
- Preserve provider and estimation metadata.

## 5. Processing Flow

1. Receive an ETA request.
2. Validate origin and destination coordinates.
3. Initialize the production ETA engine.
4. Convert the request into routing format.
5. Request road-routing data from OSRM.
6. Attempt ORS if OSRM fails.
7. Validate the returned routing data.
8. Normalize distance and duration units.
9. Apply supported ETA adjustments.
10. Calculate the estimated arrival time.
11. Return the ETA response.

## 6. Provider Fallback

The primary routing provider is OSRM.

If OSRM is unavailable, the routing service attempts
OpenRouteService.

If both providers are unavailable:

- Strict mode returns a controlled ETA error.
- Estimated mode returns an approximate ETA.

Estimated results must be identified through the
is_estimated response field.

## 7. Supported ETA Functionalities

- Aerial distance calculation.
- Road distance calculation.
- Base ETA calculation.
- Vehicle-based ETA calculation.
- Traffic-based ETA calculation.
- ETA correction.
- Pickup ETA.
- Destination ETA.
- Distance matrix.
- Multi-stop ETA.
- Provider fallback.
- Estimated fallback.

## 8. Configuration

Required routing environment variables:

- PRIMARY_PROVIDER
- FALLBACK_PROVIDER
- OSRM_BASE_URL
- ORS_BASE_URL
- ORS_API_KEY
- REQUEST_TIMEOUT
- MAX_RETRIES

API keys and database passwords must not be
committed to version control.

## 9. Automated Testing

Relevant test files:

- tests/test_production_routing.py
- tests/test_multi_stop_eta.py
- tests/test_m04_integration.py

Run targeted tests:

    python -m pytest tests/test_production_routing.py tests/test_multi_stop_eta.py tests/test_m04_integration.py -v

Run complete regression tests:

    python -m pytest tests -v --tb=short

## 10. Live Verification

Verify both routing providers:

    python -m scripts.verify_live_routing --provider all

Execute live multi-stop ETA:

    python -m scripts.demo_live_multi_stop_eta

Validate multi-stop calculations:

    python -m scripts.validate_live_multi_stop_eta

Verify provider fallback:

    python -m scripts.verify_provider_fallback --scenario all

## 11. Regression Reporting

Generate the consolidated regression report:

    python -m scripts.generate_regression_report

Required XML and JSON reports must be generated
before executing the report generator.

Generated documentation:

- docs/Modules/M04/M04_REGRESSION_RESULTS.md

Generated reports:

- reports/production_routing_tests.xml
- reports/full_regression_tests.xml
- reports/production_routing_coverage.json
- reports/full_coverage.json
- reports/live_routing_verification.json
- reports/live_multi_stop_eta.json
- reports/provider_fallback_verification.json
- reports/m04_final_regression_report.json

## 12. Known Limitations

- Public routing endpoints have availability and
  usage limitations.

- The current routing profile is primarily
  driving-based.

- Traffic multipliers do not constitute real-time
  traffic data.

- Estimated fallback does not guarantee actual
  road distance.

- Multi-stop ETA preserves the supplied waypoint
  order and does not optimize stop ordering.

- Provider responses may contain rounded distance
  and duration values.

- Advanced production caching and scalability
  require separate verification.

## 13. Future Development

- ETA REST API integration.
- API request and response validation.
- Performance benchmarking.
- Concurrent request testing.
- Latency measurement.
- Route optimization improvements.
- Production monitoring.
- Final technical documentation.

## 14. Completion Criteria

Production routing integration is ready for the
next development stage when:

- Targeted regression tests pass.
- Complete regression tests pass.
- Both live routing providers are verified.
- All four provider fallback scenarios pass.
- Live multi-stop calculations are validated.
- Coverage results are reviewed.
- Regression reports are generated.
- Technical documentation is updated.

Refer to M04_REGRESSION_RESULTS.md for measured
test results.


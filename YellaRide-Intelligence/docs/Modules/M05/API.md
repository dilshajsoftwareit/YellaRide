# Route optimization API

[Architecture](README.md) · [Release assessment](Production-readiness.md)

All paths below are relative to the host. Successful calls return HTTP 200. POST bodies are JSON. GET calls take no body or query parameters. Run the setup once in PowerShell, then use the command under each operation. The examples show actual responses from an isolated FastAPI TestClient with a fixture road and mocked Redis, including the real M04 calculation. Timings are illustrative. The commands against a running app use live providers and may yield different routes.

```powershell
$base = 'http://127.0.0.1:8121/api/v1/routes'
$trip = @{
    origin = @{ latitude = 17.0; longitude = 83.0 }
    destination = @{ latitude = 17.01; longitude = 83.01 }
    alternatives = 1
    preference = 'balanced'
    traffic_level = 'normal'
}
$post = @{ Method = 'Post'; ContentType = 'application/json' }
$body = $trip | ConvertTo-Json -Depth 10
```

## Shared request and response types

**OptimizationRequestSchema** requires distinct origin and destination objects. Each coordinate has finite latitude from −90 to 90 and longitude from −180 to 180. Unknown top-level fields are rejected. Optional preference is fastest, shortest or balanced (default). Optional traffic_level is normal (default), moderate, heavy or severe. Optional alternatives is a strict integer 1–5 with default 3. **It caps total returned routes including the recommendation.** A target of three can legitimately return one or two roads.

**RouteSchema** contains nonempty route_id and provider, positive finite distance_meters and duration_seconds, optional positive eta_seconds, optional nonnegative score and geometry as a coordinate array (default empty). Null ETA means use the provider duration. The optimization endpoints return ordinary coordinate objects. GeoJSON uses longitude first.

**RouteMetadata** contains requested_routes (target), total_candidates (distinct candidates scored before limiting), provider_counts (valid routes before cross-provider deduplication), provider_status (success, no_route or unavailable per attempted provider), duration_source (m04_eta or provider_duration in live use) and cache_status (hit or miss, default bypass outside caching). An omitted provider was not attempted. On hits the provider details describe the original fetch. total_routes counts the returned set.

**Routing errors** apply to optimize, alternatives and geojson. Invalid input yields 422 with FastAPI's detail array or an invalid-request string. No road yields 404, provider failure or missing initialization 503, explicit routing timeout 504 and other handled optimization errors 500. HTTP client timeout exceptions can surface as 503. A surviving provider can still produce 200. Example error body follows.

```json
{"detail":"No suitable route found"}
```

**Operational GETs** currently have no route-level credential requirement. Use a private development host. See the [access-control finding](Production-readiness.md#release-gates) before deployment.

## Recommend a route

`POST /api/v1/routes/optimize`

Accepts OptimizationRequestSchema with the shared validation and routing errors. OptimizationResponseSchema adds selected_route, ranked alternative_routes excluding the recommendation, preference, total_routes and processing_time_ms to RouteMetadata. The timer covers the service call.

```powershell
$result = Invoke-RestMethod @post -Uri "$base/optimize" -Body $body
$result | ConvertTo-Json -Depth 10
```

```json
{
  "requested_routes": 1,
  "total_candidates": 1,
  "provider_counts": {
    "osrm": 1
  },
  "provider_status": {
    "osrm": "success"
  },
  "duration_source": "m04_eta",
  "cache_status": "miss",
  "selected_route": {
    "route_id": "osrm_5644496f940b2322",
    "provider": "osrm",
    "distance_meters": 1600,
    "duration_seconds": 180,
    "eta_seconds": 180,
    "score": 1,
    "geometry": [
      {
        "latitude": 17,
        "longitude": 83
      },
      {
        "latitude": 17.004,
        "longitude": 83.006
      },
      {
        "latitude": 17.01,
        "longitude": 83.01
      }
    ]
  },
  "alternative_routes": [],
  "preference": "balanced",
  "total_routes": 1,
  "processing_time_ms": 5.007
}
```

## List ranked routes

`POST /api/v1/routes/alternatives`

Accepts OptimizationRequestSchema with the shared validation and routing errors. AlternativesResponseSchema adds routes (RouteSchema array with the winner first), preference and total_routes to RouteMetadata. No processing timer is returned.

```powershell
Invoke-RestMethod @post -Uri "$base/alternatives" -Body $body | ConvertTo-Json -Depth 10
```

```json
{
  "requested_routes": 1,
  "total_candidates": 1,
  "provider_counts": {
    "osrm": 1
  },
  "provider_status": {
    "osrm": "success"
  },
  "duration_source": "m04_eta",
  "cache_status": "hit",
  "routes": [
    {
      "route_id": "osrm_5644496f940b2322",
      "provider": "osrm",
      "distance_meters": 1600,
      "duration_seconds": 180,
      "eta_seconds": 180,
      "score": 1,
      "geometry": [
        {
          "latitude": 17,
          "longitude": 83
        },
        {
          "latitude": 17.004,
          "longitude": 83.006
        },
        {
          "latitude": 17.01,
          "longitude": 83.01
        }
      ]
    }
  ],
  "total_routes": 1,
  "preference": "balanced"
}
```

## Draw the ranked paths

`POST /api/v1/routes/geojson`

Accepts OptimizationRequestSchema with the shared validation and routing errors. An additional 502 indicates unusable geometry. Returns a FeatureCollection with LineString features, properties for the original duration, effective duration, ETA, distance, provider, ID, score and recommendation flag, plus collection metadata. The selected flag denotes the server recommendation.

```powershell
Invoke-RestMethod @post -Uri "$base/geojson" -Body $body | ConvertTo-Json -Depth 10
```

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [
            83,
            17
          ],
          [
            83.006,
            17.004
          ],
          [
            83.01,
            17.01
          ]
        ]
      },
      "properties": {
        "route_id": "osrm_5644496f940b2322",
        "provider": "osrm",
        "selected": true,
        "distance_meters": 1600,
        "distance_km": 1.6,
        "duration_seconds": 180,
        "eta_seconds": 180,
        "effective_duration_seconds": 180,
        "score": 1
      }
    }
  ],
  "metadata": {
    "requested_routes": 1,
    "total_candidates": 1,
    "cache_status": "hit",
    "provider_status": {
      "osrm": "success"
    },
    "provider_counts": {
      "osrm": 1
    },
    "duration_source": "m04_eta",
    "preference": "balanced",
    "total_routes": 1,
    "processing_time_ms": 1.785
  }
}
```

## Evaluate the active path

`POST /api/v1/routes/reroute/evaluate`

ReroutingRequestSchema requires current_location and active_route using the coordinate and RouteSchema types above. Run optimize first. The four optional numeric fields below must be finite and nonnegative. Invalid input yields 422. Fewer than two geometry points can return a normal invalid_geometry decision. ReroutingResponseSchema includes a Boolean, reason and three numeric measurements. Reasons are poor_gps_accuracy, cooldown_active, invalid_geometry, route_deviation, eta_increase or none. No provider call is made.

```powershell
$evaluation = @{
    current_location = $trip.origin
    active_route = $result.selected_route
    previous_eta_seconds = 180
    current_eta_seconds = 310
    seconds_since_last_reroute = 60
    gps_accuracy_meters = 5
} | ConvertTo-Json -Depth 10
Invoke-RestMethod @post -Uri "$base/reroute/evaluate" -Body $evaluation
```

```json
{
  "should_reroute": true,
  "reason": "eta_increase",
  "deviation_meters": 0,
  "eta_increase_seconds": 130,
  "eta_increase_percent": 72.22
}
```

## Inspect the cache

`GET /api/v1/routes/cache/stats`

Returns cache_enabled and, when enabled, cache_type and statistics including local_cache. A missing service gives 503. A service without a cache returns only cache_enabled=false.

```powershell
Invoke-RestMethod "$base/cache/stats" | ConvertTo-Json -Depth 10
```

```json
{
  "cache_enabled": true,
  "cache_type": "LiveCache",
  "statistics": {
    "redis_hits": 0,
    "local_hits": 2,
    "misses": 1,
    "redis_read_errors": 0,
    "redis_write_failures": 0,
    "invalid_entries": 0,
    "hit_rate_percent": 66.67,
    "local_cache": {
      "entries": 1,
      "hits": 2,
      "misses": 1,
      "evictions": 0,
      "expirations": 0,
      "hit_rate_percent": 66.67
    }
  }
}
```

## Check initialization

`GET /api/v1/routes/health`

Returns module, service, status, configured provider chain and ETA configuration flags. Missing service yields 503. This does not ping Redis or either provider.

```powershell
Invoke-RestMethod "$base/health" | ConvertTo-Json -Depth 10
```

```json
{
  "module": "M05",
  "service": "route_optimization",
  "status": "initialized",
  "provider": "osrm:ors",
  "eta_integration_enabled": true,
  "eta_provider_configured": true
}
```

## Read optimization counters

`GET /api/v1/routes/monitoring/metrics`

Returns module, service and a metrics snapshot. See the [counter definitions](README.md#monitoring). Missing service or missing metrics wrapper yields 503.

```powershell
Invoke-RestMethod "$base/monitoring/metrics" | ConvertTo-Json -Depth 10
```

```json
{
  "module": "M05",
  "service": "route_optimization",
  "metrics": {
    "uptime_seconds": 0.06,
    "requests": {
      "total": 3,
      "successful": 3,
      "failed": 0,
      "success_rate_percent": 100
    },
    "latency": {
      "samples": 3,
      "average_ms": 2.501,
      "minimum_ms": 0.677,
      "maximum_ms": 5.024,
      "p95_ms": 5.024
    },
    "routes": {
      "total_candidates": 3,
      "average_candidates": 1
    },
    "eta": {
      "available": 3,
      "unavailable": 0,
      "availability_percent": 100
    },
    "providers": {
      "osrm": 3
    },
    "preferences": {
      "balanced": 3
    },
    "cache_statuses": {
      "miss": 1,
      "hit": 2
    },
    "duration_sources": {
      "m04_eta": 3
    },
    "errors": {},
    "rerouting": {
      "evaluations": 1,
      "triggered": 1,
      "reasons": {
        "eta_increase": 1
      }
    }
  }
}
```

## Inspect provider attempts

`GET /api/v1/routes/monitoring/infrastructure`

Returns cache configuration and statistics, routing configuration and per-provider attempts, plus ETA configuration. Empty provider_attempts means no attempts recorded. Missing service or missing metrics wrapper yields 503.

```powershell
Invoke-RestMethod "$base/monitoring/infrastructure" | ConvertTo-Json -Depth 10
```

```json
{
  "cache": {
    "enabled": true,
    "type": "LiveCache",
    "statistics": {
      "redis_hits": 0,
      "local_hits": 2,
      "misses": 1,
      "redis_read_errors": 0,
      "redis_write_failures": 0,
      "invalid_entries": 0,
      "hit_rate_percent": 66.67,
      "local_cache": {
        "entries": 1,
        "hits": 2,
        "misses": 1,
        "evictions": 0,
        "expirations": 0,
        "hit_rate_percent": 66.67
      }
    }
  },
  "routing": {
    "configured_provider": "osrm:ors",
    "primary_provider": "osrm",
    "secondary_provider": "ors",
    "provider_attempts": {
      "osrm": {
        "attempts": 1,
        "success": 1,
        "no_route": 0,
        "unavailable": 0,
        "timeouts": 0,
        "returned_routes": 1,
        "success_rate_percent": 100,
        "average_latency_ms": 0.13
      }
    },
    "fallback_enabled": true,
    "fallback_count": 0
  },
  "eta": {
    "enabled": true,
    "provider_configured": true
  }
}
```

## Read a combined snapshot

`GET /api/v1/routes/monitoring/summary`

Returns module, status, optimization (the metrics object) and infrastructure (the infrastructure response). Separate snapshot reads can differ under concurrent traffic. Missing service or missing metrics wrapper yields 503.

```powershell
Invoke-RestMethod "$base/monitoring/summary" | ConvertTo-Json -Depth 10
```

```json
{
  "module": "M05",
  "status": "initialized",
  "optimization": {
    "uptime_seconds": 0.08,
    "requests": {
      "total": 3,
      "successful": 3,
      "failed": 0,
      "success_rate_percent": 100
    },
    "latency": {
      "samples": 3,
      "average_ms": 2.501,
      "minimum_ms": 0.677,
      "maximum_ms": 5.024,
      "p95_ms": 5.024
    },
    "routes": {
      "total_candidates": 3,
      "average_candidates": 1
    },
    "eta": {
      "available": 3,
      "unavailable": 0,
      "availability_percent": 100
    },
    "providers": {
      "osrm": 3
    },
    "preferences": {
      "balanced": 3
    },
    "cache_statuses": {
      "miss": 1,
      "hit": 2
    },
    "duration_sources": {
      "m04_eta": 3
    },
    "errors": {},
    "rerouting": {
      "evaluations": 1,
      "triggered": 1,
      "reasons": {
        "eta_increase": 1
      }
    }
  },
  "infrastructure": {
    "cache": {
      "enabled": true,
      "type": "LiveCache",
      "statistics": {
        "redis_hits": 0,
        "local_hits": 2,
        "misses": 1,
        "redis_read_errors": 0,
        "redis_write_failures": 0,
        "invalid_entries": 0,
        "hit_rate_percent": 66.67,
        "local_cache": {
          "entries": 1,
          "hits": 2,
          "misses": 1,
          "evictions": 0,
          "expirations": 0,
          "hit_rate_percent": 66.67
        }
      }
    },
    "routing": {
      "configured_provider": "osrm:ors",
      "primary_provider": "osrm",
      "secondary_provider": "ors",
      "provider_attempts": {
        "osrm": {
          "attempts": 1,
          "success": 1,
          "no_route": 0,
          "unavailable": 0,
          "timeouts": 0,
          "returned_routes": 1,
          "success_rate_percent": 100,
          "average_latency_ms": 0.13
        }
      },
      "fallback_enabled": true,
      "fallback_count": 0
    },
    "eta": {
      "enabled": true,
      "provider_configured": true
    }
  }
}
```

## Open the interactive map

`GET /api/v1/routes/visualization`

Returns text/html from visualization/index.html. A missing page yields 404. This route is omitted from OpenAPI. The response excerpt shows the HTML opening.

```powershell
Start-Process "$base/visualization"
```

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
```

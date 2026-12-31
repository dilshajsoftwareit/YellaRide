"""Optional live checks. No identifiers, geometry, credentials or URLs in the report."""
import asyncio
from dataclasses import asdict
import json
import logging
from pathlib import Path
from time import perf_counter

import httpx

from app.cache.redis_client import redis_client
from app.core.config import settings
from app.main import app
from app.pickup_optimization.api_schemas import PickupInput
from app.pickup_optimization.walking import ORSWalkingProvider, validate_path
from app.pickup_optimization.road_snapping import OSRMRoadSnappingProvider
from app.route_optimization.adapters.live_ors import create_live_ors_provider
from app.route_optimization.models import Coordinate, RouteOptimizationRequest


async def main():
    logging.disable(logging.INFO)
    origin = Coordinate(17.6868, 83.2185)
    destination = Coordinate(17.775, 83.35)
    nearby = Coordinate(17.689, 83.22)
    results = {}

    async def measure(name, operation):
        start = perf_counter()
        try:
            results[name] = {"status": "PASS", **await operation()}
        except Exception as exc:
            cause = exc
            while cause.__context__ is not None:
                cause = cause.__context__
            results[name] = {"status": "FAIL", "error": type(exc).__name__,
                             "http": getattr(getattr(cause, "response", None), "status_code", None)}
        results[name]["elapsed_ms"] = round((perf_counter() - start) * 1000, 3)

    async def nearest():
        roads = await OSRMRoadSnappingProvider().find_nearest_roads(origin)
        if not roads:
            raise ValueError("No roads")
        return {"points": len(roads)}

    async def walking():
        provider = ORSWalkingProvider(settings.ORS_API_KEY, settings.ORS_BASE_URL)
        route = await provider.get_walking_route(origin, nearby)
        from app.pickup_optimization.validation import PickupLocationValidator
        distance = PickupLocationValidator.calculate_direct_distance
        start, end = route.geometry[0], route.geometry[-1]
        offsets = [distance(origin, start), distance(nearby, end)]
        if max(offsets) > 25:
            results["pedestrian_endpoint_guard"] = dict(
                status="REJECTED", endpoint_offsets_meters=offsets,
                reason="Provider endpoints outside tolerance")
            # Separate connectivity check at provider network vertices.
            # Never substitute this second journey for a passenger request.
            route = await provider.get_walking_route(start, end)
            validate_path(route, start, end, 25)
            return {"journey": "network vertices", "geometry_points": len(route.geometry)}
        validate_path(route, origin, nearby, 25)
        return {"journey": "original probe", "geometry_points": len(route.geometry)}

    async def driving():
        roads = await create_live_ors_provider().get_routes(
            RouteOptimizationRequest(origin, destination, alternatives=1))
        if not roads:
            raise ValueError("No driving route")
        return {"geometry_points": len(roads[0].geometry)}

    async def pipeline():
        data = PickupInput(driver_id="local-probe", driver_location=asdict(destination),
                           passenger_location=asdict(origin), gps_accuracy_meters=8)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="http://local") as client:
            response = await client.post("/api/v1/pickup/optimize", json=data.model_dump())
            response.raise_for_status()
            result = response.json()
            original = result["original_candidate"]
            return dict(outcome=result["status"], baseline=original["driver_eta_seconds"] is not None,
                        provider=original["metadata"].get("routing_provider"),
                        source=result["metadata"]["duration_source"],
                        candidate_count=1 + len(result["alternative_candidates"]),
                        stages=result["metadata"]["operation_ms"], cache=result["metadata"]["cache"])

    await measure("osrm_nearest", nearest)
    for name, operation in (("ors_foot", walking), ("ors_driving", driving)):
        if settings.ORS_API_KEY:
            await measure(name, operation)
        else:
            results[name] = {"status": "SKIP", "reason": "credentials unavailable"}
    await measure("live_pipeline", pipeline)
    await redis_client.aclose()
    output = json.dumps(results, indent=2)
    Path("reports/pickup_live.json").write_text(output, encoding="utf8")
    print(output)


if __name__ == "__main__":
    asyncio.run(main())

from os import getenv
from pathlib import Path
from secrets import compare_digest
from uuid import uuid4

from fastapi import APIRouter, Header, HTTPException, Request, Response
from fastapi.responses import FileResponse

from .api_schemas import CandidateOutput, PickupCollection, PickupInput, PickupOutput, ValidationOutput
from .demo import DEMO_ORIGIN
from .exceptions import InvalidPickupLocationError, PickupTimeoutError
from .geojson import collection

router = APIRouter(prefix="/api/v1/pickup", tags=["Pickup optimization"])
PAGE = Path(__file__).with_name("visualization") / "index.html"


async def execute(operation, body, request, response):
    service = request.app.state.pickup_service
    if not service.config.enabled:
        raise HTTPException(503, "Pickup optimization disabled")
    domain = body.domain()
    if body.mode == "demo":
        service = request.app.state.pickup_demo
        if service is None:
            raise HTTPException(403, "Synthetic demonstration disabled")
        if domain.passenger_location != DEMO_ORIGIN:
            raise HTTPException(422, "Use the fixed demonstration passenger point")
    cid = uuid4().hex
    headers = {"Cache-Control": "no-store", "X-Request-ID": cid}
    response.headers.update(headers)
    try:
        result = await service.optimize(domain, operation, cid)
        if isinstance(result, dict):
            return result
        output = PickupOutput.from_result(result)
        if operation == "geojson":
            return {**collection(domain, result), "result": output}
        return output
    except PickupTimeoutError:
        raise HTTPException(504, "Pickup deadline exceeded", headers=headers) from None
    except InvalidPickupLocationError:
        raise HTTPException(422, "Invalid pickup location", headers=headers) from None
    except Exception:
        raise HTTPException(500, "Pickup processing failed", headers=headers) from None


@router.post("/optimize", response_model=PickupOutput)
async def optimize(body: PickupInput, request: Request, response: Response):
    """Evaluate pickup proposals without applying a location change."""
    return await execute("optimize", body, request, response)


@router.post("/compare", response_model=PickupOutput)
async def compare(body: PickupInput, request: Request, response: Response):
    """Regenerate the comparison using only server-provided evidence."""
    return await execute("compare", body, request, response)


@router.post("/validate", response_model=ValidationOutput)
async def validate(body: PickupInput, request: Request, response: Response):
    """Validate GPS and walking constraints without calling routing providers."""
    return await execute("validate", body, request, response)


@router.post("/candidates", response_model=CandidateOutput)
async def candidates(body: PickupInput, request: Request, response: Response):
    """Discover points and report access evidence before any route comparison."""
    return await execute("candidates", body, request, response)


@router.post("/geojson", response_model=PickupCollection)
async def geojson(body: PickupInput, request: Request, response: Response):
    """Return a GeoJSON FeatureCollection with the advisory result as a foreign member."""
    return await execute("geojson", body, request, response)


@router.get("/health")
async def health(request: Request):
    """Report configuration readiness. No external probes or secrets."""
    s = request.app.state.pickup_service
    p = s.providers
    return dict(enabled=s.config.enabled, demo_enabled=request.app.state.pickup_demo is not None,
                visualization_enabled=s.config.visualization_enabled,
                driving_configured=s.routing.route_service is not None,
                snapping_configured=p.roads is not None,
                walking_configured=bool(p.walking and p.walking.api_key),
                registry_loaded=bool(p.access.entries), registry_error=p.access.error,
                cache_enabled=s.config.enable_caching)


@router.get("/visualization", response_class=FileResponse,
            responses={200: {"content": {"text/html": {}}}})
async def visualization(request: Request):
    if not request.app.state.pickup_service.config.visualization_enabled or not PAGE.is_file():
        raise HTTPException(404, "Pickup map unavailable")
    return FileResponse(PAGE, media_type="text/html")


@router.get("/monitoring/summary")
async def monitoring(request: Request, response: Response, x_metrics_token: str | None = Header(None)):
    """Restricted process-local aggregate statistics. Live and demo counters are separate."""
    service = request.app.state.pickup_service
    expected = getenv("ETA_METRICS_TOKEN", "")
    if not service.config.monitoring_enabled or len(expected) < 32:
        raise HTTPException(503, "Metrics disabled")
    if not compare_digest((x_metrics_token or "").encode(), expected.encode()):
        raise HTTPException(401, "Unauthorized")
    response.headers["Cache-Control"] = "no-store"
    demo = request.app.state.pickup_demo
    return dict(live=service.metrics.snapshot(), demo=demo.metrics.snapshot() if demo else None)

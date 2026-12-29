import httpx

from app.core.config import settings
from ..exceptions import RouteProviderError
from .ors import ORSRouteAdapter


async def fetch_ors_routes(payload):
    if not settings.ORS_API_KEY:
        raise RouteProviderError("ORS unavailable")
    url = settings.ORS_BASE_URL.rstrip("/") + "/v2/directions/driving-car/geojson"
    try:
        async with httpx.AsyncClient(timeout=settings.REQUEST_TIMEOUT) as client:
            response = await client.post(
                url, json=payload, headers={"Authorization": settings.ORS_API_KEY}
            )
            if response.status_code == 404:
                error = response.json().get("error")
                if isinstance(error, dict) and error.get("code") in (2009, 2010):
                    return {"features": []}
            response.raise_for_status()
            return response.json()
    except (httpx.HTTPError, ValueError, AttributeError):
        raise RouteProviderError("ORS request failed") from None


def create_live_ors_provider():
    return ORSRouteAdapter(fetch_ors_routes)

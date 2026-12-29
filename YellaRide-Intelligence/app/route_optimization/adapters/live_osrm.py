import httpx

from app.core.config import settings
from ..exceptions import RouteProviderError
from .osrm import OSRMRouteAdapter


async def fetch_osrm_routes(coordinates: str, params: dict) -> dict:
    url = f"{settings.OSRM_BASE_URL.rstrip('/')}/route/v1/driving/{coordinates}"
    try:
        async with httpx.AsyncClient(timeout=settings.REQUEST_TIMEOUT) as client:
            response = await client.get(url, params=params)
            data = response.json()
            if response.status_code == 400 and isinstance(data, dict) and data.get("code") in ("NoRoute", "NoSegment"):
                return data
            response.raise_for_status()
            return data
    except (httpx.HTTPError, ValueError):
        raise RouteProviderError("OSRM request failed") from None


def create_live_osrm_provider():
    return OSRMRouteAdapter(fetch_osrm_routes)

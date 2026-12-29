from dataclasses import asdict
from hashlib import sha256

from app.core.config import settings
from app.schemas.eta import ETAProvider, ETARequest
from app.services.eta_engine import ETAEngine, RouteETAResult

from .adapters.live_ors import create_live_ors_provider
from .adapters.live_osrm import create_live_osrm_provider
from .adapters.ors import SHARE_FACTOR, WEIGHT_FACTOR
from .config import RouteOptimizationConfig
from .distributed_cache import DistributedRouteCache
from .factory import create_route_optimization_service
from .monitoring.service import MonitoredRouteOptimizationService
from .route_similarity import road_id


class M04ETAProvider:
    source = "m04_eta"

    async def predict_eta(self, route, request):
        async def resolve(_):
            return RouteETAResult(
                distance_meters=route.distance_meters,
                duration_seconds=route.duration_seconds,
                provider=ETAProvider(route.provider),
                traffic_already_included=route.traffic_aware,
            )

        engine = ETAEngine(route_resolver=resolve, allow_fallback=False)
        prediction = await engine.calculate(ETARequest(
            origin=asdict(request.origin), destination=asdict(request.destination),
            traffic_level=request.traffic_level,
        ))
        return prediction.duration_seconds


class LiveCache(DistributedRouteCache):
    NAMESPACE = "yellaride:optimization:roads:v2"
    delete_invalid = False

    def build_key(self, request, provider):
        identity = (provider, settings.OSRM_BASE_URL, settings.ORS_BASE_URL,
                    bool(settings.ORS_API_KEY), "driving", "driving-car", WEIGHT_FACTOR, SHARE_FACTOR,
                    request.origin, request.destination, request.alternatives)
        digest = sha256(repr(identity).encode()).hexdigest()
        return f"{self.NAMESPACE}:{request.alternatives}:{digest}"

    def decode(self, data, key):
        routes = super().decode(data, key)
        target = int(key.split(":")[-2])
        if len(routes) < target or len({r.route_id for r in routes}) != len(routes):
            raise ValueError("Incomplete cache entry")
        first = routes[0]
        if not isinstance(first.provider_counts, dict) or not isinstance(first.provider_status, dict):
            raise ValueError("Malformed provider metadata")
        if (first.provider_counts.keys() != first.provider_status.keys()
                or "osrm" not in first.provider_status
                or not first.provider_status.keys() <= {"osrm", "ors"}):
            raise ValueError("Unexpected provider metadata")
        for name, count in first.provider_counts.items():
            if (type(count) is not int or count < sum(r.provider == name for r in routes)
                    or first.provider_status[name] != ("success" if count else "no_route")):
                raise ValueError("Inconsistent provider counts")
        for r in routes:
            if (len(set(r.geometry)) < 2 or road_id(r) != r.route_id
                    or type(r.traffic_aware) is not bool
                    or r.provider_status != first.provider_status
                    or r.provider_counts != first.provider_counts
                    or r.provider_status.get(r.provider) != "success"
                    or "unavailable" in r.provider_status.values()
                    or r.provider_counts.get(r.provider, 0) < 1):
                raise ValueError("Invalid road snapshot")
        return routes


def create_live_service(cache=None):
    config = RouteOptimizationConfig(
        cache_ttl_seconds=settings.M05_ROUTE_TTL,
        request_timeout_seconds=settings.REQUEST_TIMEOUT + 1,
    )
    service = create_route_optimization_service(
        create_live_osrm_provider(), create_live_ors_provider(),
        eta_provider=M04ETAProvider(), config=config, use_redis=True,
        distributed_cache=cache or LiveCache(config.cache_ttl_seconds),
    )
    return MonitoredRouteOptimizationService(service)

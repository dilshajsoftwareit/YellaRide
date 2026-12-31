"""Synthetic transport fixtures. No external requests or claims about real roads."""
from app.route_optimization.factory import create_route_optimization_service
from app.route_optimization.models import Coordinate, RouteCandidate

from .accessibility import RoadAccessInformation
from .cache import CachedProviders, PickupCache
from .monitoring import PickupMetrics
from .road_snapping import SnappedRoadPoint
from .service import PickupService
from .validation import PickupLocationValidator
from .walking import WalkingRoute


class SyntheticRoads:
    name = "synthetic"

    def __init__(self, origin):
        self.origin = origin
        self.points = [Coordinate(origin.latitude + step, origin.longitude)
                       for step in (0, .0004, .0007, .00095, .0012)]

    async def find_nearest_roads(self, location, number, radius_meters):
        return [SnappedRoadPoint(p, PickupLocationValidator.calculate_direct_distance(location, p),
                                 "Demo only", self.name) for p in self.points[1:number + 1]]

    async def get_road_information(self, location):
        index = self.points.index(location)
        if index == 3:
            return None
        return RoadAccessInformation(
            road_type="residential", vehicle_access=True, stopping_allowed=index != 2,
            is_private=False, source="synthetic", pedestrian_access=True,
            is_designated_pickup=index == 1,
        )

    async def get_walking_route(self, origin, destination):
        meters = PickupLocationValidator.calculate_direct_distance(origin, destination) * 1.15
        bend = Coordinate((origin.latitude + destination.latitude) / 2, origin.longitude + .00004)
        return WalkingRoute(meters, meters / 1.2, [origin, bend, destination], self.name)

    async def get_routes(self, request):
        i = self.points.index(request.destination)
        a, b = request.origin, request.destination
        bend = Coordinate((a.latitude + b.latitude) / 2, (a.longitude + b.longitude) / 2 + .0003 * i)
        return [RouteCandidate(f"example-{i}", [1800, 1100, 1200, 1300, 1450][i],
                               [360, 190, 200, 240, 270][i], self.name, [a, bend, b])]


DEMO_ORIGIN = Coordinate(17.7200, 83.3000)


def create_demo(config):
    fixture = SyntheticRoads(DEMO_ORIGIN)
    metrics = PickupMetrics(config.monitoring_enabled)
    cache = PickupCache(config, metrics, redis=None)
    providers = CachedProviders(config, cache, fixture, fixture, fixture, "synthetic")
    routes = create_route_optimization_service(fixture)
    return PickupService(config, providers, routes, metrics, mode="demo")

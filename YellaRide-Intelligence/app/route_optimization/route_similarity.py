"""Compare urban road paths by sampling along their length in both directions."""
from bisect import bisect_right
from hashlib import sha256
from itertools import accumulate
from math import hypot

from .route_geometry import project_coordinate


def road_id(route):
    points = [(float(p.longitude), float(p.latitude)) for p in route.geometry]
    return route.provider + "_" + sha256(repr(points).encode()).hexdigest()[:16]


def samples(points):
    lengths = list(accumulate(
        (hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(points, points[1:])),
        initial=0.0,
    ))
    if not lengths[-1]:
        yield points[0]
        return
    for i in range(100):
        offset = lengths[-1] * (i + 0.5) / 100
        j = bisect_right(lengths, offset)
        a, b = points[j-1:j+1]
        t = (offset - lengths[j-1]) / (lengths[j] - lengths[j-1])
        yield a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])


def near_path(point, segments, radius=15):
    x, y = point
    for (ax, ay), (bx, by) in segments:
        if (ax < x-radius and bx < x-radius) or (ax > x+radius and bx > x+radius):
            continue
        if (ay < y-radius and by < y-radius) or (ay > y+radius and by > y+radius):
            continue
        dx, dy = bx - ax, by - ay
        squared = dx*dx + dy*dy
        t = ((x-ax)*dx + (y-ay)*dy) / squared if squared else 0
        t = max(0, min(1, t))
        if hypot(ax + t*dx - x, ay + t*dy - y) <= radius:
            return True
    return False


def duplicate(a, b):
    if not a.geometry or not b.geometry:
        return a.route_id == b.route_id
    if a.geometry == b.geometry:
        return True
    if abs(a.distance_meters - b.distance_meters) > max(
        50, 0.03 * max(a.distance_meters, b.distance_meters)
    ):
        return False
    gap = abs(a.duration_seconds - b.duration_seconds)
    allowed = 0 if gap > .15 * max(a.duration_seconds, b.duration_seconds) else 2
    first, second = [
        [project_coordinate(p, a.geometry[0]) for p in route.geometry]
        for route in (a, b)
    ]
    for source, target in ((first, second), (second, first)):
        segments = list(zip(target, target[1:]))
        misses = 0
        for point in samples(source):
            if not near_path(point, segments):
                misses += 1
                if misses > allowed:
                    return False
    return True


def distinct(routes):
    result = []
    for route in routes:
        if not any(duplicate(route, other) for other in result):
            result.append(route)
    return result

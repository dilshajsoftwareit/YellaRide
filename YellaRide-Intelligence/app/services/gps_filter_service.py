from datetime import datetime, timezone

from app.schemas.gps import GPSFilterRequest
from app.utils.geo_utils import haversine_distance


class GPSFilterService:

    MAX_ACCURACY = 50
    MAX_AGE = 120
    MAX_FUTURE_SECONDS = 10
    MAX_SPEED = 150

    def filter_location(self, request: GPSFilterRequest):

        current = request.current
        previous = request.previous

        now = datetime.now(timezone.utc)

        age = (now - current.timestamp).total_seconds()

        # Rule 1: Reject stale GPS readings

        if age > self.MAX_AGE:
            return {
                "accepted": False,
                "reason": "stale_location"
            }

        # Rule 2: Reject future timestamps

        if age < -self.MAX_FUTURE_SECONDS:
            return {
                "accepted": False,
                "reason": "future_timestamp"
            }

        # Rule 3: Validate GPS accuracy

        if current.accuracy > self.MAX_ACCURACY:
            return {
                "accepted": False,
                "reason": "poor_accuracy"
            }

        # Accept the first valid GPS reading

        if previous is None:
            return {
                "accepted": True,
                "reason": "first_location"
            }

        # Rule 4: Validate timestamp order

        elapsed = (
            current.timestamp - previous.timestamp
        ).total_seconds()

        if elapsed <= 0:
            return {
                "accepted": False,
                "reason": "out_of_order"
            }

        # Calculate movement distance in kilometres

        distance = haversine_distance(
            previous.latitude,
            previous.longitude,
            current.latitude,
            current.longitude
        )

        # Calculate movement speed in km/h

        speed = distance / (elapsed / 3600)

        # Rule 5: Reject unrealistic movement

        if speed > self.MAX_SPEED:
            return {
                "accepted": False,
                "reason": "impossible_speed",
                "speed_kmh": round(speed, 2)
            }

        return {
            "accepted": True,
            "reason": "valid_location",
            "distance_km": round(distance, 4),
            "speed_kmh": round(speed, 2)
        }


gps_filter_service = GPSFilterService()

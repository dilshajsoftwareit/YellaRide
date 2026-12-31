from datetime import datetime, timezone, timedelta

from app.schemas.gps import GPSPoint, GPSFilterRequest
from app.services.gps_filter_service import gps_filter_service


def create_point(
    latitude=17.6868,
    longitude=83.2185,
    accuracy=10,
    timestamp=None
):

    if timestamp is None:
        timestamp = datetime.now(timezone.utc)

    return GPSPoint(
        latitude=latitude,
        longitude=longitude,
        accuracy=accuracy,
        timestamp=timestamp
    )


# Test 1: First valid location

def test_first_valid_location():

    request = GPSFilterRequest(
        current=create_point(),
        previous=None
    )

    result = gps_filter_service.filter_location(request)

    assert result["accepted"] is True
    assert result["reason"] == "first_location"


# Test 2: Poor GPS accuracy

def test_poor_accuracy():

    request = GPSFilterRequest(
        current=create_point(accuracy=85)
    )

    result = gps_filter_service.filter_location(request)

    assert result["accepted"] is False
    assert result["reason"] == "poor_accuracy"


# Test 3: Stale GPS location

def test_stale_location():

    timestamp = datetime.now(timezone.utc) - timedelta(
        seconds=180
    )

    request = GPSFilterRequest(
        current=create_point(timestamp=timestamp)
    )

    result = gps_filter_service.filter_location(request)

    assert result["accepted"] is False
    assert result["reason"] == "stale_location"


# Test 4: Future timestamp

def test_future_timestamp():

    timestamp = datetime.now(timezone.utc) + timedelta(
        seconds=60
    )

    request = GPSFilterRequest(
        current=create_point(timestamp=timestamp)
    )

    result = gps_filter_service.filter_location(request)

    assert result["accepted"] is False
    assert result["reason"] == "future_timestamp"


# Test 5: Out-of-order timestamp

def test_out_of_order_location():

    now = datetime.now(timezone.utc)

    previous = create_point(timestamp=now)

    current = create_point(
        timestamp=now - timedelta(seconds=5)
    )

    request = GPSFilterRequest(
        current=current,
        previous=previous
    )

    result = gps_filter_service.filter_location(request)

    assert result["accepted"] is False
    assert result["reason"] == "out_of_order"


# Test 6: Impossible vehicle speed

def test_impossible_speed():

    now = datetime.now(timezone.utc)

    previous = create_point(
        timestamp=now - timedelta(seconds=5)
    )

    current = create_point(
        latitude=17.7868,
        longitude=83.3185,
        timestamp=now
    )

    request = GPSFilterRequest(
        current=current,
        previous=previous
    )

    result = gps_filter_service.filter_location(request)

    assert result["accepted"] is False
    assert result["reason"] == "impossible_speed"
    assert result["speed_kmh"] > 150


# Test 7: Valid vehicle movement

def test_valid_movement():

    now = datetime.now(timezone.utc)

    previous = create_point(
        timestamp=now - timedelta(seconds=30)
    )

    current = create_point(
        latitude=17.6878,
        longitude=83.2195,
        timestamp=now
    )

    request = GPSFilterRequest(
        current=current,
        previous=previous
    )

    result = gps_filter_service.filter_location(request)

    assert result["accepted"] is True
    assert result["reason"] == "valid_location"
    assert result["speed_kmh"] <= 150
    assert result["distance_km"] > 0
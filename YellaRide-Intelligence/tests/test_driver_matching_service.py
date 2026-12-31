from types import SimpleNamespace

from app.services.driver_matching_service import DriverMatchingService


def test_driver_matching_score_prefers_close_high_quality_driver():
    service = DriverMatchingService()
    request = SimpleNamespace(radius_km=5.0)

    close_driver = {
        "distance_km": 0.5,
        "rating": 4.9,
        "acceptance_rate": 0.95,
    }
    far_driver = {
        "distance_km": 4.5,
        "rating": 3.5,
        "acceptance_rate": 0.60,
    }

    close_score, close_eta = service._score(close_driver, request)
    far_score, far_eta = service._score(far_driver, request)

    assert close_score > far_score
    assert close_eta < far_eta

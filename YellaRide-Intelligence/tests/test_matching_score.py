from types import SimpleNamespace

import pytest

from app.matching.scoring import features, rank, score, weighted
from app.schemas.driver_matching import now
from app.schemas.eta import ETAProvider


def test_score_order():
    def candidate(key, distance, seconds):
        row = dict(
            driver_id=key,
            distance_km=distance,
            vehicle_type="SUV",
            accepted_rides=0,
            rejected_rides=0,
            completed_rides=0,
            cancelled_rides=0,
            idle_seconds=0,
            active_seconds=0,
            online_seconds=0,
        )
        eta = SimpleNamespace(
            duration_seconds=seconds,
            distance_km=distance * 1.2,
            provider=ETAProvider.OSRM,
        )
        return score(row, eta, features(row, eta, now(), 1))

    ordered = rank(
        [candidate("near", 1, 1500), candidate("b", 2, 60), candidate("a", 2, 60)]
    )
    assert [x.driver_id for x in ordered] == ["a", "b", "near"]
    assert ordered[0].rank == 1 and ordered[0].acceptance_probability == 0.6
    with pytest.raises(ValueError):
        weighted(float("nan"), 1, 1, 1, 1)

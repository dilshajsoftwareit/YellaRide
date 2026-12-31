"""Seeded fuzz tests: scoring must stay bounded, ordered and deterministic."""

import math
from random import Random

import pytest

from app.core.config import settings
from app.matching.scoring import bound, features, rank, score, weighted
from app.schemas.driver_matching import now

from .helpers import eta, row


def random_row(rng, i):
    accepted = rng.randint(0, 10000)
    completed = rng.randint(0, accepted)
    online = rng.randint(0, 100000)
    idle = rng.randint(0, online)
    return row(
        f"d{i}",
        distance_km=rng.uniform(0, 30),
        accepted_rides=accepted,
        rejected_rides=rng.randint(0, 10000),
        completed_rides=completed,
        cancelled_rides=rng.randint(0, accepted - completed),
        online_seconds=online,
        idle_seconds=idle,
        active_seconds=rng.randint(0, online - idle),
        speed=rng.choice([None, rng.uniform(0, 150)]),
    )


def scored(candidate, km, seconds, prediction=None):
    route = eta(km, seconds)
    return score(candidate, route, features(candidate, route, now(), 1), prediction)


@pytest.mark.parametrize("seed", range(200))
def test_scores_and_probabilities_stay_in_range(seed):
    rng = Random(seed)
    match = scored(random_row(rng, 0), rng.uniform(0, 500), rng.uniform(0, 90000))
    values = [
        match.match_score,
        match.acceptance_probability,
        match.cancellation_probability,
        match.reliability_score,
        match.idle_priority_score,
        *match.components.values(),
    ]
    assert all(math.isfinite(v) and 0 <= v <= 1 for v in values)
    assert match.eta_minutes >= 0


@pytest.mark.parametrize("seed", range(50))
def test_faster_and_closer_never_scores_lower(seed):
    rng = Random(seed)
    candidate = random_row(rng, 0)
    km, seconds = rng.uniform(0, 19), rng.uniform(0, 1700)
    near = scored(candidate, km, seconds)
    far = scored(candidate, km + rng.uniform(0, 5), seconds + rng.uniform(0, 600))
    assert near.match_score >= far.match_score


@pytest.mark.parametrize("seed", range(50))
def test_ranking_does_not_depend_on_input_order(seed):
    rng = Random(seed)
    matches = [
        scored(random_row(rng, i), rng.choice([1, 2]), rng.choice([60, 120]))
        for i in range(15)
    ]
    first = [m.driver_id for m in rank(matches)]
    rng.shuffle(matches)
    ordered = rank(matches)
    assert [m.driver_id for m in ordered] == first
    assert [m.rank for m in ordered] == list(range(1, 16))
    assert all(a.match_score >= b.match_score for a, b in zip(ordered, ordered[1:]))


@pytest.mark.parametrize("value", [float("nan"), float("inf"), float("-inf")])
def test_nonfinite_values_are_refused(value):
    with pytest.raises(ValueError):
        bound(value)
    with pytest.raises(ValueError):
        weighted(value, 1, 1, 1, 1)
    with pytest.raises(ValueError):
        scored(row(), 1, 60, (0.5, 0.1, value, "v"))


def test_model_residual_cannot_make_eta_negative():
    assert scored(row(), 1, 60, (0.5, 0.1, -1000, "v")).eta_minutes == 0


def test_eta_source_names_the_at_pickup_case():
    route = eta(0, 0, "fallback")
    match = score(row(), route, features(row(), route, now(), 1))
    assert match.eta_source == "AT_PICKUP"
    corrected = score(row(), route, features(row(), route, now(), 1), (.8, .1, 4, "fixture"))
    assert corrected.eta_minutes == 0


def test_weights_add_up():
    assert math.isclose(sum(settings.weights), 1)
    assert weighted(0, 0, 1, 1, 1)[1] == 1
    assert weighted(10_000, 10_000, 0, 0, 0)[1] == 0


def test_wait_vs_workload_tradeoff(monkeypatch):
    # Same acceptance/reliability; longer-idle driver is two minutes farther.
    def scores():
        return [weighted(t, km, .8, .9, idle)[1]
                for t, km, idle in [(4, 2, .2), (6, 3, .8)]]

    near, idle = scores()
    assert idle > near
    monkeypatch.setattr(settings, "ETA_WEIGHT", .43)
    monkeypatch.setattr(settings, "IDLE_PRIORITY_WEIGHT", .02)
    near, idle = scores()
    assert near > idle


"""Batch assignment checked against brute force on small random problems."""

from itertools import product
from random import Random

import pytest

from app.core.config import settings
from app.matching.optimization import assign


def problem(seed):
    rng = Random(seed)
    drivers = "abcde"[: rng.randint(1, 5)]
    edges = [
        {d: round(rng.random(), 3) for d in drivers if rng.random() < 0.6}
        for _ in range(rng.randint(1, 5))
    ]
    return edges, [rng.uniform(-10, 1200) for _ in edges]


def cost(edges, waits, choice):
    floor = settings.MIN_MATCH_SCORE
    return sum(
        1 - edges[i][d]
        if d is not None
        else 1 - floor + 0.001 + 0.1 * min(1, max(0, waits[i]) / 600)
        for i, d in enumerate(choice)
    )


def valid_choices(edges):
    options = [
        [None, *(d for d, v in row.items() if v >= settings.MIN_MATCH_SCORE)]
        for row in edges
    ]
    for choice in product(*options):
        used = [d for d in choice if d is not None]
        if len(used) == len(set(used)):
            yield choice


@pytest.mark.parametrize("strategy", ["greedy", "hungarian"])
@pytest.mark.parametrize("seed", range(150))
def test_assignments_are_always_feasible(seed, strategy):
    edges, waits = problem(seed)
    result = assign(edges, waits, strategy)
    assert len(result) == len(edges)
    used = [d for d in result if d is not None]
    assert len(used) == len(set(used))
    for i, d in enumerate(result):
        assert d is None or edges[i][d] >= settings.MIN_MATCH_SCORE


@pytest.mark.parametrize("seed", range(150))
def test_hungarian_is_optimal(seed):
    edges, waits = problem(seed)
    best = min(cost(edges, waits, c) for c in valid_choices(edges))
    assert cost(edges, waits, assign(edges, waits, "hungarian")) == pytest.approx(best)


@pytest.mark.parametrize("seed", range(50))
def test_greedy_leaves_no_usable_driver_idle(seed):
    edges, waits = problem(seed)
    result = assign(edges, waits, "greedy")
    for row, chosen in zip(edges, result):
        if chosen is None:
            assert all(
                d in result for d, v in row.items() if v >= settings.MIN_MATCH_SCORE
            )


@pytest.mark.parametrize("bad", [float("nan"), float("inf"), -1, 1.5])
@pytest.mark.parametrize("strategy", ["greedy", "hungarian"])
def test_impossible_scores_are_never_assigned(bad, strategy):
    assert assign([{"a": bad}], [0], strategy) == [None]


def test_unknown_strategy():
    with pytest.raises(ValueError):
        assign([{"a": 0.9}], [0], "random")
    assert assign([], [], "hungarian") == []


def test_coverage_tradeoff_and_wait():
    edges = [{"a": .99, "b": .26}, {"a": .26}]
    assert assign(edges, [0, 0], "hungarian") == ["a", None]
    assert assign(edges, [0, 0], "hungarian_coverage") == ["b", "a"]
    assert assign([{"a": .7}, {"a": .7}], [0, 600], "hungarian_coverage") == [None, "a"]
    assert assign([{"a": .70000001}, {"a": .7}], [0, 600], "hungarian_coverage") == ["a", None]


@pytest.mark.parametrize("seed", range(150))
def test_coverage_is_maximal_before_quality(seed):
    edges, waits = problem(seed)

    def objective(choice):
        values = [edges[i][d] for i, d in enumerate(choice) if d is not None]
        return len(values), round(sum(values), 8)

    result = assign(edges, waits, "hungarian_coverage")
    assert len(set(result) - {None}) == sum(d is not None for d in result)
    assert objective(result) == max(map(objective, valid_choices(edges)))
    assert result == assign(edges, waits, "hungarian_coverage")

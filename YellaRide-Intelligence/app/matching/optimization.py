"""Pure assignment strategies. Only pass currently eligible edges."""

from typing import Protocol

from app.core.config import settings


class AssignmentPolicy(Protocol):
    def __call__(
        self, edges: list[dict[str, float]], waits: list[float]
    ) -> list[str | None]: ...


def assign(edges, waits, strategy):
    if strategy not in ("greedy", "hungarian", "hungarian_coverage"):
        raise ValueError("Unsupported assignment")
    drivers = sorted({d for row in edges for d in row})
    result = [None] * len(edges)
    if not drivers:
        return result
    if strategy == "greedy":
        used = set()
        for i in sorted(range(len(edges)), key=lambda i: (-waits[i], i)):
            valid = [
                d
                for d, v in edges[i].items()
                if d not in used and settings.MIN_MATCH_SCORE <= v <= 1
            ]
            if valid:
                result[i] = max(valid, key=edges[i].get)
                used.add(result[i])
        return result

    import numpy as np
    from scipy.optimize import linear_sum_assignment

    index = {d: i for i, d in enumerate(drivers)}
    costs = np.full((len(edges), len(drivers) + len(edges)), np.inf)
    for i, row in enumerate(edges):
        for d, v in row.items():
            if settings.MIN_MATCH_SCORE <= v <= 1:
                costs[i, index[d]] = 1 - v
        wait = min(1, max(0, waits[i]) / 600)
        if strategy == "hungarian_coverage":
            # One unmatched penalty exceeds the entire real-edge cost range.
            # All waits together are below one 8-decimal score increment.
            penalty = len(edges) + 1 + wait * 5e-9 / len(edges)
        else:
            penalty = 1 - settings.MIN_MATCH_SCORE + 0.001 + 0.1 * wait
        costs[i, len(drivers) + i] = penalty
    for i, j in zip(*linear_sum_assignment(costs)):
        if j < len(drivers) and drivers[j] in edges[i]:
            result[i] = drivers[j]
    return result

"""Serialize only geometry returned by the selected providers."""
from app.route_optimization.models import Coordinate


def collection(request, result):
    features = []

    def add(kind, geometry, role, candidate_id=None):
        features.append(dict(type="Feature", geometry=dict(type=kind, coordinates=geometry),
                             properties=dict(role=role, candidate_id=candidate_id)))

    def xy(p: Coordinate):
        return [p.longitude, p.latitude]

    add("Point", xy(request.driver_location), "driver")
    add("Point", xy(request.passenger_location), "passenger")
    winner = result.recommended_candidate
    for c in [result.original_candidate, *result.alternative_candidates]:
        role = "original" if c is result.original_candidate else c.accessibility.value
        if winner and result.requires_passenger_confirmation and winner.candidate_id == c.candidate_id:
            role = "proposal"
        add("Point", xy(c.location), role, c.candidate_id)
        if len(set(c.geometry)) >= 2:
            add("LineString", [xy(p) for p in c.geometry], "driving", c.candidate_id)
        walk = c.metadata.get("walking_geometry", [])
        if len(walk) >= 2:
            add("LineString", walk, "walking", c.candidate_id)
    return {"type": "FeatureCollection", "features": features}

from types import SimpleNamespace

from app.matching.eta_adapter import usable
from app.ml import registry


def test_cached_eta_rejects_negative_values():
    eta = SimpleNamespace(
        distance_meters=-1,
        distance_km=-0.001,
        duration_seconds=10,
        duration_minutes=10 / 60,
        provider="osrm",
        is_estimated=False,
    )
    assert usable(eta) is False


def test_model_load_cache_changes_with_approval(monkeypatch):
    calls = []

    def fake_loader(version, approved_hash):
        calls.append((version, approved_hash))
        return object()

    monkeypatch.setattr(registry, "_load_approved", fake_loader)
    monkeypatch.setattr(registry.settings, "ML_INFERENCE_ENABLED", True)
    monkeypatch.setattr(registry.settings, "APPROVED_MODEL_SHA256", "a" * 64)

    first = registry.load("historical-v1")
    monkeypatch.setattr(registry.settings, "APPROVED_MODEL_SHA256", "b" * 64)
    second = registry.load("historical-v1")

    assert first is not second
    assert calls == [("historical-v1", "a" * 64), ("historical-v1", "b" * 64)]

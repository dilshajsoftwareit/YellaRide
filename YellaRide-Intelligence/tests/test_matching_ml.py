from app.ml import registry
from app.ml.training import train
from scripts.generate_synthetic_data import generate


def test_pipeline(tmp_path, monkeypatch):
    report = train(list(generate(1400)), "fixture", tmp_path)
    monkeypatch.setattr(registry, "ROOT", tmp_path)
    monkeypatch.setattr(registry.settings, "ML_INFERENCE_ENABLED", True)
    monkeypatch.setattr(registry.settings, "MODEL_VERSION", "fixture")
    monkeypatch.setattr(registry.settings, "APPROVED_MODEL_SHA256", report["sha256"])
    assert registry.load("fixture") is None
    assert registry.load("missing") is None
    import joblib

    models = joblib.load(tmp_path / "fixture" / "model.joblib")
    monkeypatch.setattr(registry, "load", lambda version: models)
    prediction = registry.predict(list(generate(5)))
    assert len(prediction) == 5 and 0 <= prediction[0][0] <= 1
    assert report["tasks"]["residual"]["test"]["mae"] > 0
    cancellation = report["tasks"]["cancelled"]
    assert cancellation["test"]["threshold"] == 0.5
    alternate = cancellation["validation_f1_threshold_test"]
    assert 0 <= alternate["threshold"] <= 1
    assert alternate["brier"] == cancellation["test"]["brier"]
    assert "predicted_positive_count" in cancellation["test"]
    assert "threshold_diagnostic" in cancellation["test"]
    assert report["tasks"]["residual"]["test"]["baseline_rmse"] > 0
    assert report["promotion"]["eligible"] is False
    assert 0 <= cancellation["recommended_threshold"] <= 1
    assert 0 <= cancellation["test_calibration_error"] <= 1

import json
from io import BytesIO
from functools import lru_cache
from hashlib import sha256
from math import isfinite

from app.core.config import PROJECT_ROOT, settings
from app.core.matching_monitoring import metrics

ROOT = PROJECT_ROOT / "artifacts" / "models"
NUM = [
    "hour",
    "weekday",
    "road",
    "baseline",
    "speed",
    "acceptance",
    "cancellation",
    "idle",
    "utilization",
]
CAT = ["vehicle", "region", "tenure"]


def matrix(rows):
    import numpy as np

    return np.array(
        [
            [row[k] if row.get(k) is not None else np.nan for k in NUM + CAT]
            for row in rows
        ],
        dtype=object,
    )


@lru_cache(maxsize=8)
def _load_approved(version, approved_hash):
    """Load one approved artifact, keyed by the approval hash.

    The approval hash is part of the cache key so rotating an approved model
    cannot leave the process serving the previously cached artifact.
    """
    if not version or not approved_hash:
        return None
    try:
        directory = ROOT / version
        report = json.loads((directory / "report.json").read_text())
        if (
            report["source"] != "historical"
            or report["version"] != version
            or report["features"] != NUM + CAT
        ):
            return None
        import joblib
        import sklearn

        if report["sklearn"] != sklearn.__version__:
            return None
        payload = (directory / "model.joblib").read_bytes()
        digest = sha256(payload).hexdigest()
        if digest != report["sha256"] or digest != approved_hash:
            return None
        models = joblib.load(BytesIO(payload))
        if set(models) == {"accepted", "cancelled", "residual"}:
            return models
    except Exception:
        metrics.count("model_load_errors")
    return None


def load(version):
    """Return a production-approved model or ``None``.

    Synthetic artifacts remain deliberately ineligible because the report
    source must be ``historical`` and the artifact must match the configured
    approval digest.
    """
    if not settings.ML_INFERENCE_ENABLED:
        return None
    return _load_approved(version, settings.APPROVED_MODEL_SHA256)


def predict(rows):
    if not settings.ML_INFERENCE_ENABLED:
        return {}
    models = load(settings.MODEL_VERSION)
    if not models:
        return {}
    try:
        X = matrix(rows)
        values = zip(
            models["accepted"].predict_proba(X)[:, 1],
            models["cancelled"].predict_proba(X)[:, 1],
            models["residual"].predict(X),
            strict=True,
        )
        output = {}
        for i, (a, c, e) in enumerate(values):
            if not (0 <= a <= 1 and 0 <= c <= 1 and isfinite(e)):
                raise ValueError("invalid output")
            output[i] = (float(a), float(c), float(e), settings.MODEL_VERSION)
        if len(output) == len(rows):
            return output
    except Exception:
        metrics.count("model_inference_errors")
    return {}

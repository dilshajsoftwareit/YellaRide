"""Offline only. Chronological holdouts and explicit label maturity."""

import json
import re
from datetime import datetime
from hashlib import sha256
from typing import Any

import joblib
import numpy as np
import sklearn
from sklearn import metrics
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.frozen import FrozenEstimator
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.ml.registry import CAT, NUM, ROOT, matrix


def pipeline(estimator):
    pre = ColumnTransformer(
        [
            (
                "numeric",
                make_pipeline(SimpleImputer(strategy="median"), StandardScaler()),
                list(range(len(NUM))),
            ),
            (
                "category",
                make_pipeline(
                    SimpleImputer(strategy="most_frequent"),
                    OneHotEncoder(handle_unknown="ignore"),
                ),
                list(range(len(NUM), len(NUM + CAT))),
            ),
        ]
    )
    return make_pipeline(pre, estimator)


def evaluate(model, rows, label, threshold=0.5):
    y = np.array([r[label] for r in rows])
    X = matrix(rows)
    if label == "residual":
        errors = np.abs(model.predict(X) - y)
        return dict(
            mae=float(errors.mean()),
            rmse=float(np.sqrt(np.mean(errors**2))),
            p50=float(np.percentile(errors, 50)),
            p95=float(np.percentile(errors, 95)),
            baseline_mae=float(np.mean(abs(y))),
            baseline_rmse=float(np.sqrt(np.mean(y**2))),
            baseline_p95=float(np.percentile(abs(y), 95)),
        )
    p = model.predict_proba(X)[:, 1]
    pred = p >= threshold
    predicted_positive_count = int(pred.sum())
    actual_positive_count = int(y.sum())
    return dict(
        threshold=float(threshold),
        prevalence=float(y.mean()),
        mean_probability=float(p.mean()),
        max_probability=float(p.max()),
        log_loss=float(metrics.log_loss(y, p, labels=[0, 1])),
        brier=float(metrics.brier_score_loss(y, p)),
        pr_auc=float(metrics.average_precision_score(y, p)) if y.sum() else None,
        roc_auc=float(metrics.roc_auc_score(y, p)) if len(set(y)) > 1 else None,
        # Do not emit a library warning when a threshold produces no positive
        # predictions. Keep the condition visible in the report so it remains
        # a model-quality finding rather than a hidden warning.
        precision=float(metrics.precision_score(y, pred, zero_division=0)),
        recall=float(metrics.recall_score(y, pred, zero_division=0)),
        f1=float(metrics.f1_score(y, pred, zero_division=0)),
        predicted_positive_count=predicted_positive_count,
        actual_positive_count=actual_positive_count,
        predicted_positive_rate=float(pred.mean()),
        threshold_diagnostic=(
            "no_positive_predictions"
            if predicted_positive_count == 0
            else None
        ),
    )


def calibration_error(model, rows, label, bins=10):
    """Return an equal-width expected calibration error for a classifier."""
    y = np.array([r[label] for r in rows])
    probabilities = model.predict_proba(matrix(rows))[:, 1]
    edges = np.linspace(0, 1, bins + 1)
    error = 0.0
    for low, high in zip(edges[:-1], edges[1:]):
        selected = (probabilities >= low) & (
            (probabilities < high) if high < 1 else (probabilities <= high)
        )
        if selected.any():
            error += float(selected.mean()) * abs(
                float(probabilities[selected].mean()) - float(y[selected].mean())
            )
    return float(error)


def split(rows):
    times = sorted({r["time"] for r in rows})
    if len(times) < 20:
        raise ValueError("Insufficient chronological coverage")
    edges = [times[int(len(times) * p)] for p in (0.55, 0.7, 0.85)]
    return [
        [
            r
            for r in rows
            if (not low or r["time"] >= low) and (not high or r["resolved"] < high)
        ]
        for low, high in zip([None] + edges, edges + [None])
    ]


def train(rows, version, root=ROOT):
    if not re.fullmatch("[A-Za-z0-9_-]{1,64}", version):
        raise ValueError("Invalid version")
    sources = {row.get("source") for row in rows}
    if sources not in ({"synthetic"}, {"historical"}):
        raise ValueError("Missing or mixed provenance")
    for row in rows:
        if any(row.get(key) is None for key in ("time", "resolved")):
            raise ValueError("Missing label timestamps")
        for k in ("time", "resolved"):
            stamp = datetime.fromisoformat(row[k])
            if stamp.utcoffset() is None:
                raise ValueError("Timezone required")
            row[k] = stamp.timestamp()
        if row["resolved"] < row["time"]:
            raise ValueError("Inconsistent label time")
    models = {}
    source_name = next(iter(sources))
    report: dict[str, Any] = dict(
        source=source_name,
        version=version,
        sklearn=sklearn.__version__,
        features=NUM + CAT,
        tasks={},
    )
    folds = split(rows)
    for label in ("accepted", "cancelled", "residual"):
        train_set, cal, val, test = [
            [r for r in part if r.get(label) is not None] for part in folds
        ]
        regression = label == "residual"
        if any(
            len(s) < 10 or (not regression and {r[label] for r in s} != {0, 1})
            for s in (train_set, cal, val, test)
        ):
            raise ValueError("Insufficient resolved examples/classes for " + label)
        estimators = (
            [
                LinearRegression(),
                RandomForestRegressor(
                    n_estimators=40, min_samples_leaf=5, random_state=7
                ),
            ]
            if regression
            else [
                LogisticRegression(class_weight="balanced", max_iter=500),
                RandomForestClassifier(
                    n_estimators=40,
                    min_samples_leaf=5,
                    class_weight="balanced",
                    random_state=7,
                ),
            ]
        )
        candidates, scores = {}, {}
        for estimator in estimators:
            name = type(estimator).__name__
            model = pipeline(estimator).fit(
                matrix(train_set), [r[label] for r in train_set]
            )
            if not regression:
                model = CalibratedClassifierCV(
                    FrozenEstimator(model), method="sigmoid"
                ).fit(matrix(cal), [r[label] for r in cal])
            candidates[name] = model
            scores[name] = evaluate(model, val, label)
        best = min(scores, key=lambda n: scores[n]["mae" if regression else "log_loss"])
        models[label] = candidates[best]
        groups = {}
        for key in ("vehicle", "region", "tenure", "period"):

            def group(r, key=key):
                return (
                    str(r.get(key) or "unknown")
                    if key != "period"
                    else ("peak" if r.get("hour") in (8, 9, 17, 18) else "other")
                )

            for g in sorted({group(r) for r in test}):
                subset = [r for r in test if group(r) == g]
                if len(subset) >= 10:
                    groups[key + "=" + g] = dict(
                        n=len(subset), **evaluate(models[label], subset, label)
                    )
        task_report: dict[str, Any] = dict(
            selected=best,
            validation=scores,
            test=evaluate(models[label], test, label),
            groups=groups,
            counts=list(map(len, [train_set, cal, val, test])),
        )
        if not regression:
            task_report["validation_calibration_error"] = calibration_error(
                models[label], val, label
            )
            task_report["test_calibration_error"] = calibration_error(
                models[label], test, label
            )
        report["tasks"][label] = task_report
        if label == "cancelled":
            # Diagnostic only: select on validation, never tune on holdout.
            probabilities = models[label].predict_proba(matrix(val))[:, 1]
            precision, recall, thresholds = metrics.precision_recall_curve(
                [r[label] for r in val], probabilities
            )
            f1 = 2 * precision * recall / np.maximum(precision + recall, 1e-15)
            threshold = thresholds[np.argmax(f1[:-1])]
            report["tasks"][label]["validation_f1_threshold_test"] = evaluate(
                models[label], test, label, threshold
            )
            report["tasks"][label]["recommended_threshold"] = float(threshold)
    report["promotion"] = dict(
        eligible=(
            sources == {"historical"}
            and all(
                report["tasks"][label]["counts"][3] >= 10
                for label in ("accepted", "cancelled", "residual")
            )
        ),
        reason=(
            "historical_labels_required; independent review and service-level gates remain required"
            if sources != {"historical"}
            else "historical_labels_present; independent review and service-level gates remain required"
        ),
    )
    out = root / version
    out.mkdir(parents=True, exist_ok=False)
    joblib.dump(models, out / "model.joblib")
    report["sha256"] = sha256((out / "model.joblib").read_bytes()).hexdigest()
    (out / "report.json").write_text(json.dumps(report, indent=2, allow_nan=False))
    return report

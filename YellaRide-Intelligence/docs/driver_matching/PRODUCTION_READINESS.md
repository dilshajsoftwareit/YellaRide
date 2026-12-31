# Production-readiness checklist

## Configuration

- PostgreSQL/PostGIS is required for spatial driver search.
- Redis is required when `MATCH_SHARED_LIMITS` is enabled.
- Keep `ML_INFERENCE_ENABLED=false` until a historical-data artifact is
  approved by hash and version.
- Store `DB_PASSWORD`, `MATCHING_TOKEN`, `ORS_API_KEY`, and model approval
  values in a secret manager, not `.env` files in source control.
- Use separate database names, Redis databases, and credentials per
  environment.

## Reliability and observability

- Propagate `X-Request-ID` into Spring Boot logs and mobile-facing diagnostics.
- Alert on `database_errors`, `routing_unavailable`,
  `rate_limiter_unavailable`, `model_load_errors`, and
  `model_inference_errors`.
- Track matching latency at P50/P95/P99, candidate counts, fallback decisions,
  routing failures, reassignment rate, and no-driver rate.
- Configure bounded request timeouts and retries; never retry a booking without
  preserving its stable ride identity.

## Model gates

- Historical, timestamped labels are required for promotion.
- Evaluate acceptance and cancellation with log loss, Brier score, PR-AUC,
  ROC-AUC, precision, recall, F1, calibration error, and subgroup metrics.
- Evaluate ETA residuals with MAE, RMSE, P50, and P95 against the baseline.
- A zero-positive prediction result is a visible diagnostic and blocks model
  approval; it must not be hidden by warning suppression.
- Preserve the approved model SHA-256 and rollback to the previous approved
  artifact if inference health degrades.

## Deployment and rollback

1. Run migrations against a disposable/staging database first.
2. Deploy the service with ML inference disabled.
3. Run API smoke and load tests.
4. Enable only a historical model whose hash and report pass review.
5. Keep the previous service image and model artifact available for rollback.
6. Roll back application and model independently when possible.

The repository currently contains synthetic data only; no genuine ride dataset
was available during this pre-integration review. Therefore ML production
promotion remains intentionally blocked.

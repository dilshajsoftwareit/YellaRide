import os
import secrets
import subprocess
import sys
import time
import json

import httpx


def main():

    # Generate a fresh monitoring token.

    token = secrets.token_hex(32)

    env = os.environ.copy()

    env["ETA_METRICS_TOKEN"] = token

    print("=" * 60)
    print("YELLARIDE ETA MONITORING VERIFICATION")
    print("=" * 60)

    print("[PASS] Monitoring token generated")

    # Start FastAPI with the token explicitly configured.

    server = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8002",
            "--no-access-log",
        ],
        env=env,
    )

    try:

        headers = {
            "X-Metrics-Token": token,
        }

        base_url = "http://127.0.0.1:8002"

        metrics_url = (
            base_url + "/internal/eta/metrics"
        )

        response = None

        # Wait for server startup.

        for _ in range(30):

            if server.poll() is not None:

                raise RuntimeError(
                    "FastAPI server stopped unexpectedly"
                )

            try:

                response = httpx.get(
                    metrics_url,
                    headers=headers,
                    timeout=2,
                    trust_env=False,
                )

                break

            except httpx.RequestError:

                time.sleep(1)

        if response is None:

            raise RuntimeError(
                "FastAPI server did not respond"
            )

        response.raise_for_status()

        metrics = response.json()

        assert "endpoints" in metrics
        assert "providers" in metrics

        print("[PASS] FastAPI server available")
        print("[PASS] Token authentication")
        print("[PASS] Monitoring endpoint")

        print("\nMETRICS RESPONSE:\n")

        print(
            json.dumps(
                metrics,
                indent=4,
            )
        )

        print("\nMONITORING VERIFICATION PASSED")
        payload = {
            "origin": {
                "latitude": 17.7333,
                "longitude": 83.3194,
            },
            "destination": {
                "latitude": 17.7145,
                "longitude": 83.3237,
            },
            "vehicle_type": "car",
            "traffic_level": "normal",
        }

        eta_response = httpx.post(
            base_url + "/api/v1/eta/calculate",
            params={
                "allow_estimated_fallback": "false"
            },
            json=payload,
            timeout=70,
            trust_env=False,
        )

        eta_response.raise_for_status()

        eta = eta_response.json()

        assert eta["provider"] in ("osrm", "ors")

        assert eta["is_estimated"] is False

        assert "X-Request-ID" in eta_response.headers

        assert "X-Response-Time-Ms" in eta_response.headers

        updated_response = httpx.get(
            metrics_url,
            headers=headers,
            timeout=10,
            trust_env=False,
        )

        updated_response.raise_for_status()

        updated_metrics = updated_response.json()

        calculation = updated_metrics["endpoints"][
            "/api/v1/eta/calculate"
        ]

        assert calculation["finished"] == 1

        assert calculation["successful_http"] == 1

        assert calculation["in_flight"] == 0

        assert calculation["result_providers"][
            eta["provider"]
        ] == 1

        print("[PASS] Live ETA request")
        print("[PASS] Request ID tracking")
        print("[PASS] Response-time tracking")
        print("[PASS] Request counter updated")
        print("[PASS] Returned provider tracking")

        print("\nUPDATED METRICS:\n")

        print(json.dumps(calculation, indent=4))   
        

    finally:

        server.terminate()

        server.wait(timeout=10)

        print("\nVerification server stopped")


if __name__ == "__main__":

    main()
    

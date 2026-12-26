
import argparse
import asyncio
import json

from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.schemas.eta import ETAProvider
from app.schemas.multi_stop import MultiStopETARequest

from app.services.eta_engine import (
    ETAEngine,
    RouteETAResult,
)

from app.services.multi_stop_eta import (
    MultiStopETAEngine,
    MultiStopETAError,
)


# ==========================================================
# Configuration
# ==========================================================

IST = timezone(
    timedelta(hours=5, minutes=30)
)

REPORT_DIRECTORY = Path("reports")

REPORT_FILE = (
    REPORT_DIRECTORY / "multi_stop_eta_demo.json"
)


LOCATIONS = [
    {
        "name": "Maddilapalem",
        "latitude": 17.7333,
        "longitude": 83.3194,
    },
    {
        "name": "RTC Complex",
        "latitude": 17.7255,
        "longitude": 83.3068,
    },
    {
        "name": "RK Beach",
        "latitude": 17.7145,
        "longitude": 83.3237,
    },
    {
        "name": "Kailasagiri",
        "latitude": 17.7494,
        "longitude": 83.3425,
    },
]


# ==========================================================
# Simulated Routing Provider
# ==========================================================

async def demo_route_resolver(request):

    return RouteETAResult(
        distance_meters=5000.0,
        duration_seconds=600.0,
        provider=ETAProvider.OSRM,
        cached=False,
    )


# ==========================================================
# Utility Functions
# ==========================================================

def print_separator():

    print("=" * 65)


def format_time(value):

    return value.astimezone(IST).strftime(
        "%d-%m-%Y %I:%M:%S %p"
    )


def format_duration(seconds):

    return f"{seconds / 60:.2f} minutes"


def format_distance(meters):

    return f"{meters / 1000:.2f} km"


def format_status(value):

    return "Yes" if value else "No"


# ==========================================================
# Create Multi-Stop Request
# ==========================================================

def create_request(args):

    waypoints = [
        {
            "latitude": location["latitude"],
            "longitude": location["longitude"],
        }
        for location in LOCATIONS
    ]

    departure_time = datetime(
        2026, 12, 25, 9, 0,
        tzinfo=IST,
    )

    return MultiStopETARequest(
        waypoints=waypoints,
        vehicle_type=args.vehicle,
        traffic_level=args.traffic,
        stop_duration_seconds=args.wait * 60,
        departure_time=departure_time,
    )


# ==========================================================
# Display Journey Information
# ==========================================================

def display_journey(request):

    print_separator()

    print("YELLARIDE INTELLIGENCE LAYER")
    print("MULTI-STOP ETA DEMONSTRATION")

    print_separator()

    print("Mode             : SIMULATED ROUTING")
    print("Vehicle          :", request.vehicle_type)
    print("Traffic          :", request.traffic_level)

    print(
        "Waiting per stop :",
        format_duration(
            request.stop_duration_seconds
        ),
    )

    print(
        "Departure        :",
        format_time(request.departure_time),
    )

    print("\nJOURNEY LOCATIONS")

    for index, location in enumerate(LOCATIONS):

        if index == 0:

            location_type = "Pickup"

        elif index == len(LOCATIONS) - 1:

            location_type = "Destination"

        else:

            location_type = f"Stop {index}"

        print(
            f"{index + 1}. "
            f"{location_type}: "
            f"{location['name']}"
        )


# ==========================================================
# Display Individual Journey Legs
# ==========================================================

def display_legs(result):

    print("\n")
    print_separator()
    print("INDIVIDUAL JOURNEY LEGS")
    print_separator()

    for index, leg in enumerate(result.legs):

        origin_name = LOCATIONS[index]["name"]

        destination_name = (
            LOCATIONS[index + 1]["name"]
        )

        print(
            f"\nLEG {index + 1}: "
            f"{origin_name} -> {destination_name}"
        )

        print("-" * 65)

        print(
            "Distance             :",
            format_distance(leg.distance_meters),
        )

        print(
            "Travel duration      :",
            format_duration(leg.duration_seconds),
        )

        print(
            "Waiting duration     :",
            format_duration(
                leg.stop_duration_seconds
            ),
        )

        print(
            "Cumulative distance  :",
            format_distance(
                leg.cumulative_distance_meters
            ),
        )

        print(
            "Cumulative duration  :",
            format_duration(
                leg.cumulative_duration_seconds
            ),
        )

        print(
            "Departure time       :",
            format_time(leg.departure_time),
        )

        print(
            "Arrival time         :",
            format_time(
                leg.estimated_arrival_time
            ),
        )

        if leg.stop_duration_seconds > 0:

            next_departure = (
                leg.estimated_arrival_time
                + timedelta(
                    seconds=leg.stop_duration_seconds
                )
            )

            print(
                "Next departure       :",
                format_time(next_departure),
            )

        print(
            "Routing provider     :",
            leg.provider.value,
        )

        print(
            "Fallback estimation  :",
            format_status(leg.is_estimated),
        )

        print(
            "Cached result        :",
            format_status(leg.cached),
        )


# ==========================================================
# Display Final Journey Summary
# ==========================================================

def display_summary(result):

    print("\n")
    print_separator()
    print("FINAL JOURNEY SUMMARY")
    print_separator()

    print(
        "Total locations      :",
        len(LOCATIONS),
    )

    print(
        "Intermediate stops   :",
        result.total_stops,
    )

    print(
        "Total journey legs   :",
        result.total_legs,
    )

    print(
        "Total distance       :",
        format_distance(
            result.total_distance_meters
        ),
    )

    print(
        "Travel duration      :",
        format_duration(
            result.total_travel_duration_seconds
        ),
    )

    print(
        "Waiting duration     :",
        format_duration(
            result.total_stop_duration_seconds
        ),
    )

    print(
        "Total journey ETA    :",
        format_duration(
            result.total_duration_seconds
        ),
    )

    print(
        "Journey departure    :",
        format_time(result.departure_time),
    )

    print(
        "Final arrival        :",
        format_time(
            result.estimated_arrival_time
        ),
    )

    print(
        "Fallback estimation  :",
        format_status(result.is_estimated),
    )

    print(
        "Fully cached         :",
        format_status(result.cached),
    )

    print_separator()


# ==========================================================
# Export JSON Report
# ==========================================================

def export_report(request, result):

    REPORT_DIRECTORY.mkdir(
        parents=True,
        exist_ok=True,
    )

    report = {
        "project": "YellaRide Intelligence Layer",
        "module": "M04",
        "feature": "Multi-Stop ETA",
        "mode": "simulation",
        "generated_at": datetime.now(
            timezone.utc
        ).isoformat(),
        "display_timezone": "IST",
        "locations": LOCATIONS,
        "request": request.model_dump(
            mode="json"
        ),
        "response": result.model_dump(
            mode="json"
        ),
    }

    with REPORT_FILE.open(
        "w",
        encoding="utf-8",
    ) as file:

        json.dump(
            report,
            file,
            indent=4,
            ensure_ascii=False,
        )

    print(
        "\nJSON report generated:",
        REPORT_FILE.resolve(),
    )


# ==========================================================
# Command Line Arguments
# ==========================================================

def parse_arguments():

    parser = argparse.ArgumentParser(
        description=(
            "YellaRide Multi-Stop ETA Demonstration"
        )
    )

    parser.add_argument(
        "--vehicle",
        type=str,
        default="car",
        help="Vehicle type",
    )

    parser.add_argument(
        "--traffic",
        type=str,
        default="normal",
        help="Traffic level",
    )

    parser.add_argument(
        "--wait",
        type=float,
        default=3.0,
        help="Waiting time per stop in minutes",
    )

    args = parser.parse_args()

    if args.wait < 0:

        parser.error(
            "Waiting time cannot be negative"
        )

    return args


# ==========================================================
# Main Execution
# ==========================================================

async def main():

    args = parse_arguments()

    eta_engine = ETAEngine(
        route_resolver=demo_route_resolver
    )

    engine = MultiStopETAEngine(
        eta_engine=eta_engine
    )

    request = create_request(args)

    display_journey(request)

    try:

        result = await engine.calculate(request)

    except MultiStopETAError as error:

        print("\nDemonstration failed:", error)

        return 1

    display_legs(result)

    display_summary(result)

    export_report(request, result)

    print("\nDEMONSTRATION COMPLETED SUCCESSFULLY")

    return 0


if __name__ == "__main__":

    raise SystemExit(
        asyncio.run(main())
    )

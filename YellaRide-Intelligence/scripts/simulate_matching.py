"""Exercise the real matching state machine in memory without network or DB."""

from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.matching import dispatch
from app.schemas.driver_matching import now
from app.schemas.matching_event import Event

if __name__ == "__main__":
    for kind in ("DRIVER_ACCEPTED", "DRIVER_REJECTED", "OFFER_EXPIRED"):
        ride = SimpleNamespace(
            id=1,
            ride_id="simulation",
            driver_id="d",
            offer_id="o",
            attempt=0,
            status="OFFERED",
            expires_at=now() + timedelta(seconds=-1 if kind == "OFFER_EXPIRED" else 15),
        )
        db = Mock()
        db.get.return_value = None
        with patch.object(dispatch, "lookup", return_value=ride):
            event = Event(
                event_id="event",
                ride_id=ride.ride_id,
                driver_id="d",
                offer_id="o",
                kind=kind,
            )
            print("SIMULATED", kind, dispatch.handle(db, event).status)

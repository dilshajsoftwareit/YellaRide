from fastapi import APIRouter

from app.services.usage_tracker import (
    usage_tracker
)


router = APIRouter(
    prefix="/api/v1/usage",
    tags=["API Usage"]
)


@router.get("/summary")
def get_usage_summary():

    return {
        "currency": "INR",
        "providers": usage_tracker.summary()
    }

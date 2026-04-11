"""
maps.py  ·  FastAPI router for Google Maps / police-station lookup
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api", tags=["maps"])


class PoliceStationRequest(BaseModel):
    lat: float = Field(..., description="Latitude of user's location")
    lng: float = Field(..., description="Longitude of user's location")
    radius_m: int = Field(50000, description="Search radius in metres (default 50 km)")
    max_results: int = Field(5, description="Maximum number of stations to return")


@router.post("/find-police-stations")
async def find_police_stations(request: PoliceStationRequest):
    """
    Returns up to 5 nearest police stations for the supplied coordinates.
    Requires GOOGLE_MAPS_API_KEY to be set in backend/.env
    """
    try:
        from utils.maps_helper import find_nearby_police_stations

        stations = find_nearby_police_stations(
            lat=request.lat,
            lng=request.lng,
            radius_m=request.radius_m,
            max_results=request.max_results,
        )
        return {"stations": stations, "count": len(stations)}

    except ValueError as ve:
        # Missing API key or bad input
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Maps API error: {str(e)}")

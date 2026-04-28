"""
maps.py  ·  FastAPI router for Google Maps / police-station lookup
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["maps"])


class PoliceStationRequest(BaseModel):
    lat: Optional[float] = None
    lon: Optional[float] = None


@router.post("/find-police-stations")
async def find_police_stations(request: PoliceStationRequest):
    """
    Returns nearest police stations based on strict location prompt requirements.
    """
    if request.lat is None or request.lon is None:
        logger.error("ERROR: Frontend did not send location")
        return "Location not received from frontend. Please retry."
        
    logger.info(f"Received coordinates: lat={request.lat:.4f}, lon={request.lon:.4f}")

    try:
        from utils.maps_helper import find_nearby_police_stations

        stations = find_nearby_police_stations(
            lat=request.lat,
            lon=request.lon
        )
        return stations

    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Maps API error: {str(e)}")

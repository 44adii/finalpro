"""
maps_helper.py

Wrapper over the googlemaps library to find nearby police stations.
Uses TTL-based in-memory caching to avoid burning through API quota.
"""
import os
import time
import math
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Simple in-memory TTL cache (no extra dependency needed)
# ---------------------------------------------------------------------------
_cache: dict = {}
_CACHE_TTL_SECONDS = 300  # 5 minutes per unique lat/lng query


def _cache_key(lat: float, lng: float) -> str:
    # Round to ~500m grid so nearby requests reuse cached results
    return f"{round(lat, 3)},{round(lng, 3)}"


def _get_cached(key: str):
    entry = _cache.get(key)
    if entry and (time.time() - entry["ts"]) < _CACHE_TTL_SECONDS:
        return entry["data"]
    return None


def _set_cached(key: str, data):
    _cache[key] = {"ts": time.time(), "data": data}


# ---------------------------------------------------------------------------
# Haversine distance helper
# ---------------------------------------------------------------------------
def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


# ---------------------------------------------------------------------------
# Core function
# ---------------------------------------------------------------------------
def find_nearby_police_stations(
    lat: float,
    lng: float,
    radius_m: int = 50000,
    max_results: int = 5,
) -> list[dict]:
    """
    Returns up to `max_results` police stations near (lat, lng).

    Each result dict contains:
        name, address, lat, lng, place_id, rating, open_now, distance_km, directions_url
    """
    import googlemaps  # lazy import so startup isn't blocked if package missing

    api_key = os.environ.get("GOOGLE_MAPS_API_KEY", "")
    if not api_key:
        raise ValueError(
            "GOOGLE_MAPS_API_KEY is not set. Please add it to backend/.env"
        )

    key = _cache_key(lat, lng)
    cached = _get_cached(key)
    if cached is not None:
        logger.info("Returning cached police-station results for %s", key)
        return cached

    client = googlemaps.Client(key=api_key)

    response = client.places_nearby(
        location=(lat, lng),
        radius=radius_m,
        type="police",
    )

    results = response.get("results", [])

    stations: list[dict] = []
    for place in results[:max_results]:
        p_lat = place["geometry"]["location"]["lat"]
        p_lng = place["geometry"]["location"]["lng"]
        place_id = place.get("place_id", "")

        opening_hours = place.get("opening_hours", {})
        open_now: Optional[bool] = opening_hours.get("open_now") if opening_hours else None

        station = {
            "name": place.get("name", "Unknown Station"),
            "address": place.get("vicinity", "Address unavailable"),
            "lat": p_lat,
            "lng": p_lng,
            "place_id": place_id,
            "rating": place.get("rating"),
            "open_now": open_now,
            "distance_km": round(_haversine_km(lat, lng, p_lat, p_lng), 2),
            "directions_url": (
                f"https://www.google.com/maps/search/?api=1"
                f"&query={p_lat},{p_lng}&query_place_id={place_id}"
            ),
        }
        stations.append(station)

    # Sort by distance ascending
    stations.sort(key=lambda s: s["distance_km"])

    _set_cached(key, stations)
    return stations

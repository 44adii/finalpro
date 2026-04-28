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


def _cache_key(lat: float, lon: float) -> str:
    return f"police_{lat}_{lon}"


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
def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


# ---------------------------------------------------------------------------
# Core function
# ---------------------------------------------------------------------------
def find_nearby_police_stations(
    lat: float,
    lon: float
) -> list[dict]:
    """
    Returns nearest police stations based on strict prompt constraints.

    Each result dict contains:
        name, address, distance_km, maps_link
    """
    import googlemaps  # lazy import so startup isn't blocked if package missing

    api_key = os.environ.get("GOOGLE_MAPS_API_KEY", "")
    if not api_key:
        raise ValueError(
            "GOOGLE_MAPS_API_KEY is not set. Please add it to backend/.env"
        )

    key = _cache_key(lat, lon)
    cached = _get_cached(key)
    if cached is not None:
        logger.info("Returning cached police-station results for %s", key)
        return cached

    logger.info("Searching police stations near lat=%s, lon=%s", lat, lon)
    client = googlemaps.Client(key=api_key)

    response = client.places_nearby(
        location=(lat, lon),
        radius=3000,
        type="police"
    )

    results = response.get("results", [])

    stations: list[dict] = []
    for place in results[:5]:  # top 5 nearest
        p_lat = place["geometry"]["location"]["lat"]
        p_lon = place["geometry"]["location"]["lng"]
        place_id = place.get("place_id", "")

        station = {
            "name": place.get("name", "Unknown Station"),
            "address": place.get("vicinity", "Address unavailable"),
            "distance_km": round(_haversine_km(lat, lon, p_lat, p_lon), 2),
            "maps_link": (
                f"https://www.google.com/maps/search/?api=1"
                f"&query={p_lat},{p_lon}&query_place_id={place_id}"
            )
        }
        stations.append(station)

    # Sort by distance ascending
    stations.sort(key=lambda s: s["distance_km"])

    _set_cached(key, stations)
    return stations

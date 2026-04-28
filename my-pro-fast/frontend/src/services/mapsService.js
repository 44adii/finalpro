/**
 * mapsService.js
 * Lightweight fetch wrapper for the /api/find-police-stations backend endpoint.
 */

const BASE_URL = "http://localhost:8001";

/**
 * Fetches the nearest police stations for the given coordinates.
 *
 * @param {number} lat   - Latitude
 * @param {number} lng   - Longitude
 * @param {number} radiusM  - Search radius in metres (default 50 000)
 * @param {number} maxResults - Max number of results (default 5)
 * @returns {Promise<Array>} Array of station objects
 */
export async function findNearbyPoliceStations(lat, lng) {
  const res = await fetch(`${BASE_URL}/api/find-police-stations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lat,
      lon: lng
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to fetch police stations");
  }

  const data = await res.json();
  if (Array.isArray(data)) {
    return data;
  }
  // Handle exact string match error from backend
  throw new Error(data);
}

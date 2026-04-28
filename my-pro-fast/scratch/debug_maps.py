import os
import googlemaps
from dotenv import load_dotenv

load_dotenv()
api_key = os.environ.get("GOOGLE_MAPS_API_KEY")
client = googlemaps.Client(key=api_key)

# Kharghar coordinates (approx)
lat, lng = 19.0330, 73.0297

print(f"Searching near {lat}, {lng}...")

# Test 1: type='police', radius=5000
res1 = client.places_nearby(location=(lat, lng), radius=5000, type="police")
print("\nTest 1 (radius 5km, type='police'):")
for p in res1.get("results", [])[:5]:
    print(f"- {p['name']} ({p.get('vicinity')})")

# Test 2: rank_by='distance', type='police', keyword='police station'
res2 = client.places_nearby(location=(lat, lng), rank_by="distance", type="police", keyword="police station")
print("\nTest 2 (rank_by='distance', type='police', keyword='police station'):")
for p in res2.get("results", [])[:5]:
    print(f"- {p['name']} ({p.get('vicinity')})")

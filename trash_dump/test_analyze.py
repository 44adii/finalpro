import requests
import json

url = "http://127.0.0.1:8001/analyze"
payload = {
    "user_input": "My neighbor keeps throwing garbage in my balcony every day despite my telling him to stop.",
    "language_preference": "english"
}
headers = {"Content-Type": "application/json"}

print("Sending request to /analyze...")
try:
    response = requests.post(url, json=payload, headers=headers)
    print(f"Status Code: {response.status_code}")
    print("Response JSON:")
    print(json.dumps(response.json(), indent=2))
except Exception as e:
    print(f"Error: {e}")

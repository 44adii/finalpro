import os
from dotenv import load_dotenv
from litellm import completion

load_dotenv("backend/.env")

try:
    response = completion(
        model="gemini/gemini-2.5-flash-lite",
        messages=[{"role": "user", "content": "Hello"}],
        api_key=os.environ.get("GOOGLE_API_KEY")
    )
    print("Success:", response)
except Exception as e:
    print(f"LITELLM ERROR: type={type(e).__name__}, message={str(e)}")

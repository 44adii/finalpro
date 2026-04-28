import os
import sys
from dotenv import load_dotenv

# Load env
load_dotenv()

# Add to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from crew import advisory_crew

try:
    print("Kicking off crew...")
    result = advisory_crew.kickoff(inputs={
        "user_input": "My neighbor scratched my car",
        "language_preference": "english"
    })
    print("SUCCESS")
    print(result)
except Exception as e:
    import traceback
    traceback.print_exc()
    print(f"FAILED: {e}")

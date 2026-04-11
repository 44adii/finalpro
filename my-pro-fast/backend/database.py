from motor.motor_asyncio import AsyncIOMotorClient
import os
from dotenv import load_dotenv

load_dotenv()

MONGO_DETAILS = os.getenv("MONGO_URI", "mongodb://localhost:27017")

# Initialize MongoDB client
client = AsyncIOMotorClient(MONGO_DETAILS)

# Database Name: nyayagpt
database = client.nyayagpt

# Collections
users_collection = database.get_collection("users")
cases_collection = database.get_collection("legal_cases")
documents_collection = database.get_collection("documents")
witness_statements_collection = database.get_collection("witness_statements")
translations_collection = database.get_collection("translations")

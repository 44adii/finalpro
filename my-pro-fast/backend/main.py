import sys_encoding_fix  # must be first — forces stdout/stderr to UTF-8 on Windows
import sys
import os
import shutil
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

import uvicorn
import re
import time

# Local imports
from cache_manager import ttl_cache
from routers import auth_routes, case_routes, document_routes, maps
from auth import get_current_user, get_current_user_optional
from database import cases_collection, documents_collection

# Ensure we can import from parent directory
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Load environment from the backend directory specifically
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))

# Initialize FastAPI
app = FastAPI()

# Mount static files for documents and translations
os.makedirs("documents", exist_ok=True)
app.mount("/documents", StaticFiles(directory="documents"), name="documents")

# CORS Setup
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8001",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth_routes.router)
app.include_router(case_routes.router)
app.include_router(document_routes.router)
app.include_router(maps.router)

from routers import witness_statements, translation
app.include_router(witness_statements.router)
app.include_router(translation.router)

# --- Helper Parser ---
def normalize_query(text: str) -> str:
    """Lowercase, strip punctuation, and remove extra whitespace for reuse lookup."""
    if not text:
        return ""
    text = text.lower()
    text = re.sub(r'[^\w\s]', '', text)
    return " ".join(text.split())

def parse_advisory_text(text: str):
    severity, case_type, action = "Unknown", "Unknown", "Unknown"
    ipc_sections = []
    if not text:
        return {"severity": severity, "case_type": case_type, "recommended_action": action, "ipc_sections": ipc_sections}
    try:
        import json
        import re
        json_match = re.search(r'\{.*\}', text, re.DOTALL)
        if json_match:
            data = json.loads(json_match.group(0))
        else:
            data = json.loads(text)
        severity = data.get("severity", "Unknown")
        case_type = data.get("case_type", "Unknown")
        action = data.get("recommended_action", "Unknown")
        raw_ipcs = data.get("ipc_sections", [])
        if isinstance(raw_ipcs, list):
            for ipc in raw_ipcs:
                if isinstance(ipc, dict) and "section" in ipc:
                    ipc_sections.append(ipc["section"])
                elif isinstance(ipc, str):
                    ipc_sections.append(ipc)
        elif isinstance(raw_ipcs, str):
            ipc_sections.append(raw_ipcs)
    except Exception as e:
        print(f"DEBUG: Failed to parse advisory text as JSON: {e}")
    case_details = {
        "severity": severity,
        "case_type": case_type,
        "recommended_action": action,
        "ipc_sections": ipc_sections,
        "legal_strategy": data.get("legal_strategy", "") if 'data' in locals() else "",
        "immediate_steps": data.get("immediate_steps", []) if 'data' in locals() else [],
        "evidence_checklist": data.get("evidence_checklist", []) if 'data' in locals() else [],
        "police_procedure": data.get("police_procedure", "") if 'data' in locals() else "",
        "escalation_options": data.get("escalation_options", "") if 'data' in locals() else "",
        "legal_explanation": data.get("legal_explanation", "") if 'data' in locals() else "",
        "pro_tip": data.get("pro_tip", "") if 'data' in locals() else ""
    }
    return case_details

class AnalyzeRequest(BaseModel):
    user_input: str
    language_preference: str = "english"

class DraftRequest(BaseModel):
    case_summary: str
    advisory_analysis: str
    language_preference: str = "English"
    case_id: str = None

@app.get("/")
def read_root():
    return {"status": "NyayaGPT Backend Running"}

@app.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    try:
        temp_filename = f"temp_{file.filename}"
        with open(temp_filename, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        import asyncio
        import requests
        def call_groq_api(filepath, filename, content_type):
            groq_key = os.environ.get("GROQ_API_KEY")
            if not groq_key:
                raise ValueError("GROQ_API_KEY is not set in environment.")
            with open(filepath, "rb") as f:
                files = {"file": (filename, f, content_type or "audio/webm")}
                data = {"model": "whisper-large-v3", "prompt": "नमस्ते", "response_format": "json"}
                headers = {"Authorization": f"Bearer {groq_key}"}
                res = requests.post("https://api.groq.com/openai/v1/audio/transcriptions", headers=headers, data=data, files=files, timeout=30)
            if res.status_code != 200:
                raise ValueError(f"Groq API Error: {res.text}")
            return res.json().get("text", "")
        transcribed_text = await asyncio.to_thread(call_groq_api, temp_filename, file.filename, file.content_type)
        os.remove(temp_filename)
        return {"text": transcribed_text.strip()}
    except Exception as e:
        if 'temp_filename' in locals() and os.path.exists(temp_filename):
            os.remove(temp_filename)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze")
async def analyze_case(request: AnalyzeRequest, current_user: dict = Depends(get_current_user_optional)):
    try:
        normalized_query = normalize_query(request.user_input)
        existing_case = await cases_collection.find_one({"normalized_query": normalized_query})
        if existing_case:
            case_id = str(existing_case.pop("_id"))
            existing_case.pop("user_id", None)
            existing_case.pop("normalized_query", None)
            existing_case.pop("created_at", None)
            return {"advisory_json": existing_case, "case_id": case_id, "source": "database"}
        cached_data = ttl_cache.get(request.user_input, request.language_preference)
        if cached_data and "advisory_json" in cached_data:
            if current_user:
                advisory_details = parse_advisory_text(cached_data["advisory_json"])
                advisory_details["user_id"] = current_user["id"]
                advisory_details["user_query"] = request.user_input
                advisory_details["normalized_query"] = normalized_query
                advisory_details["created_at"] = time.time()
                await cases_collection.insert_one(advisory_details)
            return cached_data
        from crew import advisory_crew
        from utils.retry_handler import execute_crew_with_retry
        result = execute_crew_with_retry(advisory_crew, inputs={
            "user_input": request.user_input,
            "language_preference": request.language_preference
        })
        task_output = result.tasks_output[1].raw
        intake_output = result.tasks_output[0].raw
        json_match = re.search(r'\{.*\}', task_output, re.DOTALL)
        clean_advisory = json_match.group(0) if json_match else task_output
        response_data = {"advisory_json": clean_advisory, "case_summary": intake_output, "source": "llm"}
        ttl_cache.set(request.user_input, response_data, request.language_preference)
        case_id = None
        if current_user:
            advisory_details = parse_advisory_text(task_output)
            advisory_details["user_id"] = current_user["id"]
            advisory_details["user_query"] = request.user_input
            advisory_details["normalized_query"] = normalized_query
            advisory_details["created_at"] = time.time()
            result_insert = await cases_collection.insert_one(advisory_details)
            case_id = str(result_insert.inserted_id)
        response_data["case_id"] = case_id
        return response_data
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/draft")
async def draft_document(request: DraftRequest, current_user: dict = Depends(get_current_user)):
    try:
        if not request.case_id:
            raise HTTPException(status_code=400, detail="Missing case_id in request.")
        existing_doc = await documents_collection.find_one({"case_id": request.case_id, "user_id": current_user["id"]})
        if existing_doc:
            from template_filler import docx_to_text
            file_path = existing_doc.get("file_path", "")
            if file_path and os.path.exists(file_path):
                return {"document": docx_to_text(file_path), "document_id": str(existing_doc["_id"]), "file_path": file_path, "source": "database"}
        from bson import ObjectId
        from template_filler import fill_fir_template, docx_to_text
        import uuid
        case = await cases_collection.find_one({"_id": ObjectId(request.case_id)})
        if not case:
            raise HTTPException(status_code=404, detail="Case not found in database.")
        extracted_data = {
            "complainant_name": current_user.get("name", "[Your Name]"),
            "address": current_user.get("address", "[Your Address]"),
            "incident_description": case.get("user_query", ""),
            "ipc_sections": case.get("ipc_sections", []),
            "complaint_summary": case.get("legal_strategy", ""),
            "police_station": "[Police Station]",
            "crime_type": case.get("case_type", "the incident")
        }
        file_uid = str(uuid.uuid4())[:8]
        docx_path = fill_fir_template(extracted_data, f"fir_{request.case_id}_{file_uid}")
        final_doc = docx_to_text(docx_path)
        doc_record = {"user_id": current_user["id"], "case_id": request.case_id, "document_type": "FIR", "file_path": docx_path, "created_at": time.time()}
        result = await documents_collection.insert_one(doc_record)
        return {"document": final_doc, "document_id": str(result.inserted_id), "file_path": docx_path, "source": "llm_generated"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8001)

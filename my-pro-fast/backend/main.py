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

# Switched from local faster-whisper to Groq API due to Windows CPU CTranslate2 deadlocks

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
        
        # Strip potential markdown formatting (e.g., ```json ... ```)
        json_match = re.search(r'\{.*\}', text, re.DOTALL)
        if json_match:
            data = json.loads(json_match.group(0))
        else:
            data = json.loads(text)
            
        severity = data.get("severity", "Unknown")
        case_type = data.get("case_type", "Unknown")
        action = data.get("recommended_action", "Unknown")
        
        # Handle IPC array representation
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
        # Fallback to simple regex if they really output text
        sev_match = re.search(r'Severity:\s*(.+)', text, re.IGNORECASE)
        if sev_match:
            severity = sev_match.group(1).strip()
            
        type_match = re.search(r'Type:\s*(.+)', text, re.IGNORECASE)
        if type_match:
            case_type = type_match.group(1).strip()
            
        act_match = re.search(r'Action:\s*(.+)', text, re.IGNORECASE)
        if act_match:
            action = act_match.group(1).strip()

    # Full case details dictionary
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

# --- Models ---
class AnalyzeRequest(BaseModel):
    user_input: str
    language_preference: str = "english"

class DraftRequest(BaseModel):
    case_summary: str
    advisory_analysis: str
    language_preference: str = "English"
    case_id: str = None


# --- Endpoints ---

@app.get("/")
def read_root():
    return {"status": "NyayaGPT Backend Running"}



@app.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    try:
        # Save temp file
        temp_filename = f"temp_{file.filename}"
        with open(temp_filename, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        
        import asyncio
        import requests
        print(f"DEBUG: Transcribing {temp_filename} using Groq API...")
        
        def call_groq_api(filepath, filename, content_type):
            groq_key = os.environ.get("GROQ_API_KEY")
            if not groq_key:
                raise ValueError("GROQ_API_KEY is not set in environment.")
            
            with open(filepath, "rb") as f:
                files = {
                    "file": (filename, f, content_type or "audio/webm")
                }
                data = {
                    "model": "whisper-large-v3",
                    "prompt": "नमस्ते, this is a legal discussion in Hindi and English.",
                    "response_format": "json"
                }
                headers = {
                    "Authorization": f"Bearer {groq_key}"
                }
                res = requests.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers=headers,
                    data=data,
                    files=files,
                    timeout=30
                )
            
            if res.status_code != 200:
                raise ValueError(f"Groq API Error: {res.text}")
                
            return res.json().get("text", "")

        transcribed_text = await asyncio.to_thread(call_groq_api, temp_filename, file.filename, file.content_type)
        print(f"DEBUG: Transcription result: {transcribed_text}")
        
        # Cleanup
        os.remove(temp_filename)
        
        return {"text": transcribed_text.strip()}
    
    except Exception as e:
        print(f"Transcription Error: {e}")
        # Clean up if failed
        if 'temp_filename' in locals() and os.path.exists(temp_filename):
            os.remove(temp_filename)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/analyze")
async def analyze_case(request: AnalyzeRequest, current_user: dict = Depends(get_current_user_optional)):
    try:
        # 1. Normalize Query
        normalized_query = normalize_query(request.user_input)

        # 2. Check Database for identical/similar bypass first
        existing_case = await cases_collection.find_one({"normalized_query": normalized_query})
        if existing_case:
            print(f"🚀 Database Bypass: Returning stored analysis for '{normalized_query}'")
            # Clear internal fields for response
            case_id = str(existing_case.pop("_id"))
            existing_case.pop("user_id", None)
            existing_case.pop("normalized_query", None)
            existing_case.pop("created_at", None)
            
            # Re-format for the frontend standard (which expects strings or dicts as they were originally returned)
            # The frontend expects { advisory_json: "...stringified json...", case_summary: "..." }
            # To maintain compatibility without breaking frontend, we re-serialize or return a structured source indicator
            
            # Since the DB now stores the FULL parsed dict, we should return it in a way the frontend can still use
            return {
                "advisory_json": existing_case, # Note: frontend was updated to parse if string, else use as object
                "case_id": case_id,
                "source": "database"
            }

        # 3. Check Memory Cache (TTL)
        print(f"DEBUG: Checking Cache for '{request.user_input}...' in {request.language_preference}")
        cached_data = ttl_cache.get(request.user_input, request.language_preference)
        
        if cached_data and "advisory_json" in cached_data:
            print("🚀 Fast Response: Returning cached analysis!")
            # Still log it to history if user is logged in
            if current_user:
                advisory_details = parse_advisory_text(cached_data["advisory_json"])
                advisory_details["user_id"] = current_user["id"]
                advisory_details["user_query"] = request.user_input
                advisory_details["normalized_query"] = normalized_query
                advisory_details["created_at"] = time.time()
                await cases_collection.insert_one(advisory_details)
            return cached_data
            
        # 4. Not in Cache - Run the heavy CrewAI logic
        from crew import advisory_crew
        from utils.retry_handler import execute_crew_with_retry
        
        # Run Advisory Crew
        result = execute_crew_with_retry(advisory_crew, inputs={
            "user_input": request.user_input,
            "language_preference": request.language_preference
        })
        
        # Task 0: Intake, Task 1: Advisory
        task_output = result.tasks_output[1].raw
        intake_output = result.tasks_output[0].raw
        
        # Clean markdown code blocks
        json_match = re.search(r'\{.*\}', task_output, re.DOTALL)
        clean_advisory = json_match.group(0) if json_match else task_output

        response_data = {
            "advisory_json": clean_advisory, 
            "case_summary": intake_output,
            "source": "llm"
        }
        
        # 5. Save to cache
        ttl_cache.set(request.user_input, response_data, request.language_preference)
        
        # 6. Save to User History including normalized_query
        case_id = None
        if current_user:
            advisory_details = parse_advisory_text(task_output)
            advisory_details["user_id"] = current_user["id"]
            advisory_details["user_query"] = request.user_input
            advisory_details["normalized_query"] = normalized_query
            advisory_details["created_at"] = time.time()
            
            result_insert = await cases_collection.insert_one(advisory_details)
            case_id = str(result_insert.inserted_id)
            print(f"DEBUG: Saved case {case_id} for user {current_user['email']}")
        
        response_data["case_id"] = case_id
        return response_data
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"Analysis Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/draft")
async def draft_document(request: DraftRequest, current_user: dict = Depends(get_current_user)):
    try:
        if not request.case_id:
            raise HTTPException(status_code=400, detail="Missing case_id in request.")

        # 1. Check if a document already exists for this case/user
        existing_doc = await documents_collection.find_one({
            "case_id": request.case_id,
            "user_id": current_user["id"]
        })

        if existing_doc:
            from template_filler import docx_to_text
            import os
            file_path = existing_doc.get("file_path", "")
            if file_path and os.path.exists(file_path):
                print(f"🚀 Returning existing document from DB: {file_path}")
                return {
                    "document": docx_to_text(file_path),
                    "document_id": str(existing_doc["_id"]),
                    "file_path": file_path,
                    "source": "database"
                }

        # 2. Fetch case from MongoDB for drafting
        from bson import ObjectId
        from template_filler import fill_fir_template, docx_to_text
        import uuid
        import os

        try:
            case = await cases_collection.find_one({"_id": ObjectId(request.case_id)})
            if not case:
                raise HTTPException(status_code=404, detail="Case not found in database.")
        except Exception as db_err:
            raise HTTPException(status_code=400, detail=f"Invalid case ID: {str(db_err)}")

        # 3. Map case data to template fields
        extracted_data = {
            "complainant_name": current_user.get("name", "[Your Name]"),
            "address": current_user.get("address", "[Your Address]"),
            "incident_description": case.get("user_query", ""),
            "ipc_sections": case.get("ipc_sections", []),
            "complaint_summary": case.get("legal_strategy", ""),
            "police_station": "[Police Station]",
            "crime_type": case.get("case_type", "the incident")
        }
        
        # 4. Fill the DOCX template
        file_uid = str(uuid.uuid4())[:8]
        try:
            # fill_fir_template usually returns the absolute path
            docx_path = fill_fir_template(extracted_data, f"fir_{request.case_id}_{file_uid}")
            final_doc = docx_to_text(docx_path)
        except Exception as tmpl_err:
            print(f"Template fill error: {tmpl_err}")
            raise HTTPException(status_code=500, detail=f"Failed to generate document: {str(tmpl_err)}")
            
        # 5. Save Record to Documents Collection
        doc_record = {
            "user_id": current_user["id"],
            "case_id": request.case_id,
            "document_type": "FIR",
            "file_path": docx_path,
            "created_at": time.time()
        }
        result = await documents_collection.insert_one(doc_record)
        
        return {
            "document": final_doc,
            "document_id": str(result.inserted_id),
            "file_path": docx_path,
            "source": "llm_generated"
        }
        
    except Exception as e:
        print(f"Drafting Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    # Run from parent directory context usually, but here we enable running directly
    uvicorn.run(app, host="0.0.0.0", port=8001)

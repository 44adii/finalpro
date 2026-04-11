from fastapi import APIRouter, HTTPException, BackgroundTasks
from models import WitnessAddRequest, WitnessSubmitRequest
from database import witness_statements_collection
from utils.messaging_service import MessagingService
from utils.notary_service import NotaryService
from utils.annexure_generator import AnnexureGenerator
from bson import ObjectId
import uuid
import time
from datetime import datetime, timedelta

router = APIRouter(prefix="/api/witness", tags=["witness"])

messaging = MessagingService()
notary = NotaryService()
generator = AnnexureGenerator()

@router.post("/add")
async def add_witness(req: WitnessAddRequest, background_tasks: BackgroundTasks):
    token = str(uuid.uuid4())
    doc = {
        "case_id": req.case_id,
        "witness_info": {
            "name": req.witness_name,
            "phone": req.phone_number,
            "email": req.email,
            "relationship": req.relationship,
            "language_preference": req.language_preference
        },
        "secure_token": token,
        "link_expires_at": time.time() + (7 * 24 * 3600),
        "status": "link_sent",
        "messaging_log": []
    }
    
    res = await witness_statements_collection.insert_one(doc)
    witness_id = str(res.inserted_id)
    
    # Public link structure
    secure_link = f"http://localhost:5173/witness/{token}"
    
    # Fire off WhatsApp/SMS in background
    background_tasks.add_task(
        messaging.send_witness_link,
        req.phone_number,
        req.witness_name,
        secure_link,
        req.language_preference
    )
    
    return {
        "witness_id": witness_id,
        "secure_form_link": secure_link,
        "status": "link_sent"
    }

@router.get("/status/{case_id}")
async def get_witness_status(case_id: str):
    cursor = witness_statements_collection.find({"case_id": case_id})
    witnesses = []
    async for w in cursor:
        w["id"] = str(w.pop("_id"))
        witnesses.append(w)
    return {"witnesses": witnesses}

@router.post("/send-reminder/{witness_id}")
async def send_reminder(witness_id: str, background_tasks: BackgroundTasks):
    w = await witness_statements_collection.find_one({"_id": ObjectId(witness_id)})
    if not w:
        raise HTTPException(status_code=404, detail="Witness not found")
        
    link = f"http://localhost:5173/witness/{w['secure_token']}"
    background_tasks.add_task(
        messaging.send_reminder, 
        w["witness_info"]["phone"], 
        w["witness_info"]["name"], 
        link
    )
    return {"status": "reminder_sent"}

@router.post("/submit-statement")
async def submit_statement(req: WitnessSubmitRequest):
    w = await witness_statements_collection.find_one({"secure_token": req.token})
    if not w:
        raise HTTPException(status_code=404, detail="Invalid secure token")
        
    if time.time() > w["link_expires_at"]:
        raise HTTPException(status_code=400, detail="Secure link has expired.")
        
    statement_data = {
        "type": req.statement_type,
        "content": req.statement_text,
        "video_url": req.video_url,
        "submitted_at": datetime.now().isoformat()
    }
    
    consent_data = {
        "given": req.consent_given,
        "timestamp": datetime.now().isoformat()
    }
    
    await witness_statements_collection.update_one(
        {"_id": w["_id"]},
        {"$set": {
            "status": "submitted",
            "statement": statement_data,
            "consent": consent_data,
            "secure_token": None # Invalidates token after use
        }}
    )
    
    return {"status": "success", "message": "Statement captured successfully"}

@router.post("/verify-statement/{witness_id}")
async def verify_statement(witness_id: str):
    from agents.statement_verifier_agent import verify_statement_with_ai
    from database import cases_collection
    
    w = await witness_statements_collection.find_one({"_id": ObjectId(witness_id)})
    if not w:
        raise HTTPException(404, "Witness not found")
        
    case = await cases_collection.find_one({"_id": ObjectId(w["case_id"])})
    if not case:
        raise HTTPException(404, "Case not found")
        
    complainant_fir = case.get("user_query", "Unknown Incident")
    wit_content = w.get("statement", {}).get("content", "")
    
    if not wit_content:
        raise HTTPException(400, "Witness has not provided textual statement to verify")
        
    ai_result = verify_statement_with_ai(complainant_fir, wit_content)
    
    await witness_statements_collection.update_one(
        {"_id": w["_id"]},
        {"$set": {
            "status": "verified" if ai_result.get("verification_status") == "approved" else "needs_clarification",
            "verification": ai_result
        }}
    )
    return ai_result

@router.post("/request-notarization/{witness_id}")
async def request_notarization(witness_id: str):
    w = await witness_statements_collection.find_one({"_id": ObjectId(witness_id)})
    if not w:
        raise HTTPException(404, "Witness not found")
        
    # Simulate e-sign
    cert = await notary.generate_certificate(w["witness_info"]["name"], w["statement"]["content"] or w["statement"]["video_url"])
    
    await witness_statements_collection.update_one(
        {"_id": w["_id"]},
        {"$set": {
            "status": "notarized",
            "notarization": cert
        }}
    )
    return {"status": "success"}

@router.post("/generate-annexure/{case_id}")
async def fetch_and_generate_annexure(case_id: str):
    cursor = witness_statements_collection.find({"case_id": case_id, "status": "notarized"})
    witnesses = []
    async for w in cursor:
        witnesses.append(w)
        
    if not witnesses:
        raise HTTPException(400, "No notarized witness statements found for this case.")
        
    doc_path = generator.generate_annexure(case_id, {}, witnesses)
    return {"document_url": f"http://localhost:8001/{doc_path}"}

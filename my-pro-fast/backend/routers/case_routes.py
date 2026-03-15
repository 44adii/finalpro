from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId
import time

from database import cases_collection, documents_collection
from auth import get_current_user

router = APIRouter(prefix="/cases", tags=["cases"])

@router.get("/history")
async def get_user_history(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    
    # Fetch all cases for this user
    cursor = cases_collection.find({"user_id": user_id}).sort("created_at", -1)
    cases = await cursor.to_list(length=100)
    
    # Format ObjectId for pydantic
    formatted_cases = []
    for c in cases:
        c["id"] = str(c.pop("_id"))
        formatted_cases.append(c)
        
    # Fetch all documents for this user
    doc_cursor = documents_collection.find({"user_id": user_id}).sort("created_at", -1)
    docs = await doc_cursor.to_list(length=100)
    
    formatted_docs = []
    for d in docs:
        d["id"] = str(d.pop("_id"))
        formatted_docs.append(d)
    
    return {
        "cases": formatted_cases,
        "documents": formatted_docs
    }

@router.get("/{case_id}")
async def get_case_details(case_id: str, current_user: dict = Depends(get_current_user)):
    try:
        case = await cases_collection.find_one({"_id": ObjectId(case_id)})
        
        if not case:
            raise HTTPException(status_code=404, detail="Case not found")
            
        if str(case.get("user_id")) != str(current_user["id"]):
            raise HTTPException(status_code=403, detail="Unauthorized to view this case")
            
        case["_id"] = str(case["_id"])
        return case
        
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=400, detail="Invalid case ID")

@router.get("/{case_id}/document")
async def get_case_document(case_id: str, current_user: dict = Depends(get_current_user)):
    """Check if a document exists for a given case and return its metadata."""
    try:
        user_id = current_user["id"]
        doc = await documents_collection.find_one({
            "case_id": case_id,
            "user_id": user_id
        })
        
        if doc:
            return {
                "exists": True,
                "document_id": str(doc["_id"]),
                "document_type": doc.get("document_type", "Legal Draft"),
                "file_path": doc.get("file_path", ""),
                "created_at": doc.get("created_at")
            }
        
        return {"exists": False}
    except Exception as e:
        print(f"Error checking case document: {e}")
        return {"exists": False}

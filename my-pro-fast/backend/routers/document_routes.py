from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from bson import ObjectId
import os

from database import documents_collection
from auth import get_current_user

router = APIRouter(prefix="/documents", tags=["documents"])


@router.get("/")
async def list_user_documents(current_user: dict = Depends(get_current_user)):
    """Return all documents belonging to the logged-in user."""
    user_id = current_user["id"]
    cursor = documents_collection.find({"user_id": user_id}).sort("created_at", -1)
    docs = await cursor.to_list(length=100)

    formatted = []
    for d in docs:
        d["id"] = str(d.pop("_id"))
        formatted.append(d)

    return formatted


@router.get("/{document_id}/download")
async def download_document(document_id: str, current_user: dict = Depends(get_current_user)):
    """Return the generated DOCX file for download after verifying ownership."""
    try:
        doc = await documents_collection.find_one({"_id": ObjectId(document_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid document ID")

    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if str(doc.get("user_id")) != str(current_user["id"]):
        raise HTTPException(status_code=403, detail="Unauthorized to access this document")

    file_path = doc.get("file_path", "")

    if not file_path or not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found on server")

    filename = os.path.basename(file_path)
    return FileResponse(
        path=file_path,
        filename=filename,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )


@router.get("/{document_id}")
async def get_document_info(document_id: str, current_user: dict = Depends(get_current_user)):
    """Return metadata about a single document."""
    try:
        doc = await documents_collection.find_one({"_id": ObjectId(document_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid document ID")

    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if str(doc.get("user_id")) != str(current_user["id"]):
        raise HTTPException(status_code=403, detail="Unauthorized to access this document")

    doc["id"] = str(doc.pop("_id"))
    return doc

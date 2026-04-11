from fastapi import APIRouter, HTTPException
from models import TranslationDocumentRequest, RealtimeTranslationRequest, VerifyTerminologyRequest
from database import translations_collection
from utils.legal_translator import LegalTranslator
from utils.translation_certifier import CertifiedTranslationPDF
from agents.language_enhancer_agent import enhance_to_legalese
import uuid
import time

router = APIRouter(prefix="/api/translate", tags=["translation"])
translator = LegalTranslator()
certifier = CertifiedTranslationPDF()

@router.post("/document")
async def translate_document(req: TranslationDocumentRequest):
    trans_id = str(uuid.uuid4())[:8]
    
    result = await translator.translate_document(
        req.document_text, 
        req.source_language, 
        req.target_language, 
        req.document_type
    )
    
    meta = {
        "translation_id": trans_id,
        "source_language": req.source_language,
        "target_language": req.target_language,
        "doc_type": req.document_type,
        "timestamp": time.ctime()
    }
    
    pdf_url = None
    if req.certification_required:
        pdf_path = certifier.generate(req.document_text, result["translated_text"], meta)
        pdf_url = f"http://localhost:8001/{pdf_path}"
        
    doc = {
        "translation_id": trans_id,
        "original": req.document_text,
        "translation": result["translated_text"],
        "preserved_terms": result["preserved_terms"],
        "certification_required": req.certification_required,
        "pdf_url": pdf_url
    }
    
    await translations_collection.insert_one(doc)
    
    return {
        "translated_text": result["translated_text"],
        "confidence_score": result["confidence"],
        "terminology_preserved": result["preserved_terms"],
        "warnings": result["warnings"],
        "certification_id": trans_id if req.certification_required else None,
        "pdf_url": pdf_url
    }

@router.post("/realtime")
async def realtime_translation(req: RealtimeTranslationRequest):
    # If the user is speaking casual regional language, we translate -> enhance to legal English
    # Here we simulate the pipeline
    result = await translator.translate_document(
        req.text, 
        req.source_language, 
        req.target_language, 
        "casual_statement"
    )
    
    enhanced = enhance_to_legalese(result['translated_text'])
    
    return {
        "translated_text": enhanced,
        "detected_language": req.source_language,
        "legal_terms_enhanced": True
    }

@router.post("/verify-terminology")
async def verify_terminology(req: VerifyTerminologyRequest):
    # Dummy mock returning validation for the requested terms
    validations = []
    for term in req.terms:
        validations.append({
            "term": term.original,
            "is_correct": True,
            "standard_translation": term.translated,
            "alternatives": [],
            "confidence": 0.99
        })
    return {"validations": validations}

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List

# --- Auth Models ---
class UserCreate(BaseModel):
    email: EmailStr
    phone: str
    password: str
    name: str
    address: str

class UserResponse(BaseModel):
    id: str = Field(alias="_id")
    email: EmailStr
    phone: str
    name: str
    address: str
    created_at: float

    class Config:
        populate_by_name = True

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
    user_id: Optional[str] = None

# --- Case History Models ---
class LegalCaseCreate(BaseModel):
    user_query: str
    severity: str
    case_type: str
    recommended_action: str
    ipc_sections: List[str]

class LegalCaseResponse(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    user_query: str
    severity: str
    case_type: str
    recommended_action: str
    ipc_sections: List[str]
    created_at: float

    class Config:
        populate_by_name = True

# --- Document Models ---
class DocumentStore(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    case_id: str
    document_type: str
    file_path: str
    created_at: float

    class Config:
        populate_by_name = True

# --- Witness Models ---
class WitnessAddRequest(BaseModel):
    case_id: str
    witness_name: str
    phone_number: str
    email: Optional[str] = None
    relationship: str
    language_preference: str = "en"

class WitnessSubmitRequest(BaseModel):
    token: str
    statement_type: str
    statement_text: Optional[str] = None
    video_url: Optional[str] = None
    consent_given: bool

# --- Translation Models ---
class TranslationDocumentRequest(BaseModel):
    document_text: str
    source_language: str
    target_language: str
    document_type: str = "general"
    certification_required: bool = False
    preserve_formatting: bool = True

class RealtimeTranslationRequest(BaseModel):
    text: str
    source_language: str
    target_language: str = "en"

class TermOriginalTranslate(BaseModel):
    original: str
    translated: str

class VerifyTerminologyRequest(BaseModel):
    terms: List[TermOriginalTranslate]
    language_pair: str

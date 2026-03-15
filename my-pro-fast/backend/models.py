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

from fastapi import APIRouter, HTTPException, Depends
from datetime import timedelta
import time

from database import users_collection
from models import UserCreate, UserLogin, UserResponse, Token
from auth import get_password_hash, verify_password, create_access_token, get_current_user, ACCESS_TOKEN_EXPIRE_MINUTES

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/register", response_model=UserResponse)
async def register_user(user: UserCreate):
    # Check if user exists
    existing_user = await users_collection.find_one({"email": user.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
        
    user_dict = user.model_dump()
    user_dict["password_hash"] = get_password_hash(user_dict.pop("password"))
    user_dict["created_at"] = time.time()
    
    new_user = await users_collection.insert_one(user_dict)
    
    created_user = await users_collection.find_one({"_id": new_user.inserted_id})
    # Convert ObjectId to str mapping to "id" happens in Pydantic ByName
    created_user["id"] = str(created_user.pop("_id"))
    
    return created_user

@router.post("/login", response_model=Token)
async def login_user(user: UserLogin):
    db_user = await users_collection.find_one({"email": user.email})
    if not db_user:
        raise HTTPException(status_code=401, detail="Invalid Email or Password")
        
    if not verify_password(user.password, db_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid Email or Password")
        
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"user_id": str(db_user["_id"]), "email": db_user["email"]}, 
        expires_delta=access_token_expires
    )
    
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/profile")
async def read_users_me(current_user: dict = Depends(get_current_user)):
    return current_user

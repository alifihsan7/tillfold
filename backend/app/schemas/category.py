from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict

class CategoryBase(BaseModel):
    name: str
    type: str = "expense"
    color: str = "amberGold"
    icon: Optional[str] = None

class CategoryCreate(CategoryBase):
    pass

class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    pocket_id: Optional[int] = None

class CategoryResponse(CategoryBase):
    id: int
    pocket_id: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

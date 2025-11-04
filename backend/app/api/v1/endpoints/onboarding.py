"""Onboarding automation endpoints"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, Dict, Any
from app.services.onboarding_agent import OnboardingAgent
from app.core.database import get_database

router = APIRouter()

class CreateOnboardingRequest(BaseModel):
    employee_id: str
    employee_data: Dict[str, Any]

class UpdateTaskRequest(BaseModel):
    onboarding_id: str
    task_id: str
    status: str

class AssignBuddyRequest(BaseModel):
    onboarding_id: str
    buddy_employee_id: str

@router.post("/agents/onboarding/create")
async def create_onboarding(request: CreateOnboardingRequest):
    """Create onboarding plan for new employee"""
    try:
        agent = OnboardingAgent()
        onboarding = await agent.create_onboarding_plan(
            request.employee_id,
            request.employee_data
        )
        return {"success": True, "data": onboarding}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/onboarding/update-task")
async def update_task(request: UpdateTaskRequest):
    """Update onboarding task status"""
    try:
        agent = OnboardingAgent()
        result = await agent.update_task_status(
            request.onboarding_id,
            request.task_id,
            request.status
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/onboarding/assign-buddy")
async def assign_buddy(request: AssignBuddyRequest):
    """Assign buddy/mentor to new employee"""
    try:
        agent = OnboardingAgent()
        result = await agent.assign_buddy(
            request.onboarding_id,
            request.buddy_employee_id
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/agents/onboarding")
async def get_onboarding(employee_id: Optional[str] = None, status: Optional[str] = None):
    """Get onboarding records"""
    db = get_database()
    
    query = {}
    if employee_id:
        query["employee_id"] = employee_id
    if status:
        query["status"] = status
    
    cursor = db["Onboarding"].find(query).sort("created_at", -1)
    onboarding_records = await cursor.to_list(length=100)
    
    for record in onboarding_records:
        record["_id"] = str(record["_id"])
    
    return {"success": True, "data": onboarding_records}


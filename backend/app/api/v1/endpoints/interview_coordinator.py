"""Interview Coordinator endpoints"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from app.services.interview_coordinator_agent import InterviewCoordinatorAgent, build_interview_coordinator_graph

router = APIRouter()

class CreateWorkflowRequest(BaseModel):
    candidate_id: str
    job_id: str
    rounds: Optional[List[str]] = None

class CollectFeedbackRequest(BaseModel):
    interview_id: str
    interviewer: str
    feedback: str

class ScheduleNextRoundRequest(BaseModel):
    workflow_id: str

@router.post("/agents/interview/create-workflow")
async def create_interview_workflow(request: CreateWorkflowRequest):
    """Create multi-round interview workflow"""
    try:
        agent = InterviewCoordinatorAgent()
        workflow = await agent.create_interview_workflow(
            request.candidate_id,
            request.job_id,
            request.rounds
        )
        return {"success": True, "data": workflow}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/interview/send-reminder")
async def send_interview_reminder(interview_id: str, hours_before: int = 24):
    """Send interview reminder"""
    try:
        agent = InterviewCoordinatorAgent()
        result = await agent.send_reminder(interview_id, hours_before)
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/interview/collect-feedback")
async def collect_interview_feedback(request: CollectFeedbackRequest):
    """Collect and analyze interview feedback"""
    try:
        agent = InterviewCoordinatorAgent()
        result = await agent.collect_feedback(
            request.interview_id,
            {
                "interviewer": request.interviewer,
                "feedback": request.feedback
            }
        )
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/interview/schedule-next")
async def schedule_next_round(request: ScheduleNextRoundRequest):
    """Schedule next round in interview workflow"""
    try:
        agent = InterviewCoordinatorAgent()
        result = await agent.schedule_next_round(request.workflow_id)
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/agents/interview/workflows")
async def get_workflows(candidate_id: Optional[str] = None, status: Optional[str] = None):
    """Get interview workflows"""
    from app.core.database import get_database
    
    db = get_database()
    query = {}
    if candidate_id:
        query["candidate_id"] = candidate_id
    if status:
        query["status"] = status
    
    cursor = db["Interview_Workflows"].find(query).sort("created_at", -1)
    workflows = await cursor.to_list(length=100)
    
    for wf in workflows:
        wf["_id"] = str(wf["_id"])
    
    return {"success": True, "data": workflows}


"""
Agent endpoints for agentic HR features
"""
from fastapi import APIRouter, HTTPException, UploadFile, File
from pydantic import BaseModel
from typing import Optional, List
from app.services.resume_screening_agent import ResumeScreeningAgent, build_screening_graph
from app.services.meeting_scheduler_agent import MeetingSchedulerAgent, build_scheduling_graph
from app.core.database import get_database

router = APIRouter()

# Resume Screening
class ResumeScreeningRequest(BaseModel):
    resume_text: str
    job_id: Optional[str] = None
    department: Optional[str] = None

class ScheduleMeetingRequest(BaseModel):
    user_query: str
    participants: Optional[List[str]] = None
    duration_minutes: Optional[int] = 60

@router.post("/agents/resume-screening")
async def screen_resume(request: ResumeScreeningRequest):
    """Screen a resume against job requirements"""
    try:
        agent = ResumeScreeningAgent()
        job_id = request.job_id
        if not job_id:
            db = get_database()
            dept = (request.department or '').strip()
            if dept and dept.upper() != 'N/A':
                # Resolve by department
                doc = await db["Jobs"].find_one({"Department": dept, "Status": "Open"})
                if not doc:
                    doc = await db["Jobs"].find_one({"Department": dept})
            else:
                # Fallback: pick any open job
                doc = await db["Jobs"].find_one({"Status": "Open"})
                if not doc:
                    doc = await db["Jobs"].find_one({})
            if not doc:
                return {"success": False, "message": f"No jobs available for screening", "data": None}
            job_id = doc.get("JobID") or str(doc.get("_id"))
        if not job_id:
            return {"success": False, "message": "No job selected. Provide job_id or department.", "data": None}

        result = await agent.screen_resume(request.resume_text, job_id)
        
        # Check if result contains an error
        if isinstance(result, dict) and result.get("error"):
            return {
                "success": False,
                "message": result.get("error"),
                "data": None
            }
        
        return {
            "success": True,
            "data": result
        }
    except Exception as e:
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Error in screen_resume: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/resume-screening/workflow")
async def screen_resume_workflow(request: ResumeScreeningRequest):
    """Screen resume using LangGraph workflow"""
    try:
        graph = build_screening_graph()
        job_id = request.job_id
        if not job_id:
            db = get_database()
            dept = (request.department or '').strip()
            if dept and dept.upper() != 'N/A':
                doc = await db["Jobs"].find_one({"Department": dept, "Status": "Open"})
                if not doc:
                    doc = await db["Jobs"].find_one({"Department": dept})
            else:
                doc = await db["Jobs"].find_one({"Status": "Open"})
                if not doc:
                    doc = await db["Jobs"].find_one({})
            if doc:
                job_id = doc.get("JobID") or str(doc.get("_id"))
        state = {
            "resume_text": request.resume_text,
            "job_id": job_id or "",
            "step": "parse_resume"
        }
        
        result = await graph.ainvoke(state)
        return {
            "success": True,
            "data": result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/schedule-meeting")
async def schedule_meeting(request: ScheduleMeetingRequest):
    """Schedule a meeting using natural language"""
    try:
        agent = MeetingSchedulerAgent()
        
        # Parse request
        schedule_info = await agent.parse_schedule_request(request.user_query)
        
        # Override with explicit parameters if provided
        if request.participants:
            schedule_info["participants"] = request.participants
        if request.duration_minutes:
            schedule_info["duration_minutes"] = request.duration_minutes
        
        # Find slots
        slots = await agent.find_available_slots(
            schedule_info.get("participants", []),
            schedule_info.get("duration_minutes", 60),
            schedule_info.get("preferred_date")
        )
        
        # Schedule (use first available)
        if slots:
            meeting = await agent.schedule_meeting(schedule_info, slots[0])
            return {
                "success": True,
                "data": {
                    "meeting": meeting,
                    "available_slots": slots
                }
            }
        else:
            return {
                "success": False,
                "message": "No available slots found",
                "data": {"available_slots": []}
            }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/agents/schedule-meeting/workflow")
async def schedule_meeting_workflow(request: ScheduleMeetingRequest):
    """Schedule meeting using LangGraph workflow"""
    try:
        graph = build_scheduling_graph()
        state = {
            "user_query": request.user_query,
            "step": "parse_request"
        }
        
        result = await graph.ainvoke(state)
        return {
            "success": True,
            "data": result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/agents/screening-results")
async def get_screening_results(job_id: Optional[str] = None):
    """Get resume screening results"""
    db = get_database()
    query = {}
    if job_id:
        query["job_id"] = job_id
    
    cursor = db["Resume_screening"].find(query).sort("screening_date", -1)
    results = await cursor.to_list(length=100)
    
    for result in results:
        result["_id"] = str(result["_id"])
    
    return {
        "success": True,
        "data": results
    }

@router.get("/agents/scheduled-meetings")
async def get_scheduled_meetings(status: Optional[str] = None):
    """Get scheduled meetings"""
    db = get_database()
    query = {}
    if status:
        query["Status"] = status
    
    cursor = db["Interviews"].find(query).sort("InterviewDate", -1)
    meetings = await cursor.to_list(length=100)
    
    for meeting in meetings:
        meeting["_id"] = str(meeting["_id"])
    
    return {
        "success": True,
        "data": meetings
    }


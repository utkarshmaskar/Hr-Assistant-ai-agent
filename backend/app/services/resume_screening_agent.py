"""
Resume Screening Agent - Automatically screens resumes and matches to job requirements
"""
import asyncio
import json
import re
from datetime import datetime
from typing import Literal, Dict, Any, Optional
from google import generativeai as genai
from langgraph.graph import StateGraph
from app.core.config import settings
from bson import ObjectId
from app.core.database import get_database
from app.services.email_service import send_email
import logging

logger = logging.getLogger(__name__)

# Configure Gemini
genai.configure(api_key=settings.GEMINI_API_KEY)
GEMINI_MODEL = "gemini-2.0-flash-exp"

class ResumeScreeningAgent:
    """Agent for automated resume screening and candidate matching"""
    
    def __init__(self):
        self.model = genai.GenerativeModel(model_name=GEMINI_MODEL)
    
    def _extract_json(self, text: str) -> Optional[Dict[str, Any]]:
        """Try to extract a JSON object from arbitrary text returned by the model."""
        try:
            # Fast path: try direct load first
            return json.loads(text)
        except Exception:
            pass

        # Strip common markdown fences
        cleaned = re.sub(r"```json\s*", "", text)
        cleaned = re.sub(r"```\s*", "", cleaned)
        cleaned = cleaned.strip()

        try:
            return json.loads(cleaned)
        except Exception:
            pass

        # Heuristic: find the outermost JSON object boundaries
        start = cleaned.find('{')
        end = cleaned.rfind('}')
        if start != -1 and end != -1 and end > start:
            candidate = cleaned[start:end + 1]
            try:
                return json.loads(candidate)
            except Exception:
                # Attempt minor normalizations
                normalized = candidate.replace("\'", '"').replace("'", '"')
                normalized = re.sub(r",\s*([}\]])", r"\1", normalized)  # remove trailing commas
                try:
                    return json.loads(normalized)
                except Exception:
                    return None
        return None

    def _heuristic_parse_resume(self, resume_text: str) -> Dict[str, Any]:
        """Fallback lightweight parser to avoid total failure when LLM parsing fails."""
        email_match = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", resume_text)
        phone_match = re.search(r"(\+?\d[\d\s().-]{7,}\d)", resume_text)
        # Try to detect a Skills: line
        skills: list[str] = []
        skills_line = None
        for line in resume_text.splitlines():
            if re.search(r"^\s*Skills\s*[:|-]", line, flags=re.IGNORECASE):
                skills_line = line
                break
        if skills_line:
            parts = skills_line.split(':', 1)
            if len(parts) == 2:
                skills = [s.strip() for s in parts[1].replace('•', ',').replace('|', ',').split(',') if s.strip()]

        # Name heuristic: first non-empty line
        name = "Unknown"
        for line in resume_text.splitlines():
            candidate = line.strip()
            if candidate:
                name = candidate[:120]
                break

        return {
            "name": name,
            "email": email_match.group(0) if email_match else "",
            "phone": phone_match.group(0) if phone_match else "",
            "skills": skills,
            "experience_years": 0,
            "education": "",
            "previous_roles": [],
            "certifications": [],
            "summary": "",
        }

    async def parse_resume(self, resume_text: str) -> Dict[str, Any]:
        """Extract structured information from resume text with robust fallbacks"""
        prompt = f"""Extract structured information from this resume. Return ONLY valid JSON with these keys:
        {{
            "name": "candidate name",
            "email": "email address",
            "phone": "phone number",
            "skills": ["skill1", "skill2", ...],
            "experience_years": number,
            "education": "degree and institution",
            "previous_roles": ["role1", "role2", ...],
            "certifications": ["cert1", "cert2", ...],
            "summary": "brief professional summary"
        }}

        Resume text:
        {resume_text}

        Return ONLY the JSON, no markdown, no explanations:"""

        try:
            response = self.model.generate_content(prompt)
            text = response.text.strip() if getattr(response, 'text', None) else ""
            data = self._extract_json(text) if text else None
            if not data or not isinstance(data, dict):
                logger.warning("Model did not return valid JSON. Falling back to heuristic parser.")
                data = self._heuristic_parse_resume(resume_text)
            # Ensure required keys exist with defaults
            data.setdefault("name", "Unknown")
            data.setdefault("email", "")
            data.setdefault("phone", "")
            data.setdefault("skills", [])
            data.setdefault("experience_years", 0)
            data.setdefault("education", "")
            data.setdefault("previous_roles", [])
            data.setdefault("certifications", [])
            data.setdefault("summary", "")
            return data
        except Exception as e:
            logger.error(f"Error parsing resume via model: {e}")
            # Final fallback
            return self._heuristic_parse_resume(resume_text)
    
    async def score_candidate(self, candidate_data: Dict[str, Any], job_requirements: Dict[str, Any]) -> Dict[str, Any]:
        """Score candidate against job requirements"""
        prompt = f"""Score this candidate against the job requirements. Return JSON with:
        {{
            "overall_score": number (0-100),
            "skills_match": number (0-100),
            "experience_match": number (0-100),
            "education_match": number (0-100),
            "recommendation": "hire" | "maybe" | "reject",
            "strengths": ["strength1", "strength2"],
            "weaknesses": ["weakness1", "weakness2"],
            "missing_skills": ["skill1", "skill2"],
            "reason": "brief explanation"
        }}

        Candidate Data:
        {json.dumps(candidate_data, indent=2)}

        Job Requirements:
        {json.dumps(job_requirements, indent=2)}

        Return ONLY the JSON:"""

        try:
            response = self.model.generate_content(prompt)
            text = response.text.strip()
            text = re.sub(r'```json\s*', '', text)
            text = re.sub(r'```\s*', '', text)
            text = text.strip()
            
            score = json.loads(text)
            return score
        except Exception as e:
            logger.error(f"Error scoring candidate: {e}")
            return {"overall_score": 0, "recommendation": "maybe"}
    
    async def screen_resume(self, resume_text: str, job_id: str) -> Dict[str, Any]:
        """Complete resume screening workflow"""
        db = get_database()
        
        # Get job requirements (support both JobID and _id strings)
        job = await db["Jobs"].find_one({"JobID": job_id})
        if not job:
            # Try treating job_id as Mongo ObjectId
            try:
                job = await db["Jobs"].find_one({"_id": ObjectId(job_id)})
            except Exception:
                job = None
        if not job:
            return {"error": "Job not found"}
        
        job_requirements = {
            "required_skills": job.get("RequiredSkills", []),
            "experience_years": job.get("ExperienceRequired", 0),
            "education": job.get("EducationRequired", ""),
            "position": job.get("Position", ""),
            "department": job.get("Department", "")
        }
        
        # Parse resume
        candidate_data = await self.parse_resume(resume_text)
        if not candidate_data or not isinstance(candidate_data, dict):
            candidate_data = {}
        # Guarantee minimum structure so screening never hard-fails on parsing
        candidate_data.setdefault("name", "Unknown")
        candidate_data.setdefault("email", "")
        candidate_data.setdefault("phone", "")
        candidate_data.setdefault("skills", [])
        candidate_data.setdefault("experience_years", 0)
        candidate_data.setdefault("education", "")
        candidate_data.setdefault("previous_roles", [])
        candidate_data.setdefault("certifications", [])
        candidate_data.setdefault("summary", "")
        
        # Score candidate
        score = await self.score_candidate(candidate_data, job_requirements)
        
        # Save screening result
        screening_result = {
            "job_id": job_id,
            "candidate_name": candidate_data.get("name", "Unknown"),
            "candidate_email": candidate_data.get("email", ""),
            "candidate_data": candidate_data,
            "score": score,
            "screening_date": datetime.now().isoformat(),
            "status": "completed"
        }
        
        result = await db["Resume_screening"].insert_one(screening_result)
        screening_result["_id"] = str(result.inserted_id)
        
        # Auto-action based on score
        if score.get("overall_score", 0) >= 80:
            # High score - auto-advance to interview
            await self._auto_advance_candidate(candidate_data, job_id, screening_result)
        elif score.get("overall_score", 0) >= 60:
            # Medium score - notify HR for review
            await self._notify_hr_review(candidate_data, job_id, score)
        
        return screening_result
    
    async def _auto_advance_candidate(self, candidate_data: Dict, job_id: str, screening_result: Dict):
        """Automatically advance high-scoring candidates"""
        db = get_database()
        
        # Add to Candidates collection
        candidate = {
            "Name": candidate_data.get("name"),
            "Email": candidate_data.get("email"),
            "Phone": candidate_data.get("phone"),
            "Skills": candidate_data.get("skills", []),
            "Status": "Interview Scheduled",
            "JobID": job_id,
            "ScreeningScore": screening_result["score"]["overall_score"],
            "ScreeningResult": screening_result["_id"]
        }
        
        await db["Candidates"].insert_one(candidate)
        
        # Send automated email
        subject = f"Interview Invitation - {candidate_data.get('name')}"
        email_body = f"""Dear {candidate_data.get('name')},

Congratulations! Your application has been shortlisted.

We would like to invite you for an interview. Our team will contact you shortly to schedule a convenient time.

Best regards,
TalentFlow HR Team"""
        
        await send_email(
            candidate_data.get("email", ""),
            subject,
            email_body
        )
    
    async def _notify_hr_review(self, candidate_data: Dict, job_id: str, score: Dict):
        """Notify HR team for manual review"""
        hr_email = settings.SENDER_EMAIL  # Could be configurable
        subject = f"Manual Review Required - {candidate_data.get('name')}"
        email_body = f"""HR Team,

A candidate requires manual review:

Candidate: {candidate_data.get('name')}
Email: {candidate_data.get('email')}
Score: {score.get('overall_score', 0)}/100
Recommendation: {score.get('recommendation', 'maybe')}

Reason: {score.get('reason', 'N/A')}

Please review in the system.
"""
        
        await send_email(hr_email, subject, email_body)

# LangGraph Workflow for Resume Screening
async def route_screening(state: dict) -> Literal["parse_resume", "score_candidate", "save_result", "notify"]:
    """Route screening workflow steps"""
    step = state.get("step", "parse_resume")
    return step

async def parse_resume_node(state: dict):
    """Parse resume text"""
    agent = ResumeScreeningAgent()
    resume_text = state.get("resume_text", "")
    
    candidate_data = await agent.parse_resume(resume_text)
    # Ensure minimum structure in workflow too
    if not candidate_data or not isinstance(candidate_data, dict):
        candidate_data = {}
    candidate_data.setdefault("name", "Unknown")
    candidate_data.setdefault("email", "")
    candidate_data.setdefault("phone", "")
    candidate_data.setdefault("skills", [])
    candidate_data.setdefault("experience_years", 0)
    return {"candidate_data": candidate_data, "step": "score_candidate"}

async def score_candidate_node(state: dict):
    """Score candidate against job"""
    agent = ResumeScreeningAgent()
    candidate_data = state.get("candidate_data", {})
    job_id = state.get("job_id", "")
    
    db = get_database()
    try:
        job = await db["Jobs"].find_one({"JobID": job_id})
        if not job:
            job = await db["Jobs"].find_one({"_id": ObjectId(job_id)})
    except Exception:
        job = None
    
    if not job:
        return {"error": "Job not found", "step": "__end__"}
    
    job_requirements = {
        "required_skills": job.get("RequiredSkills", []),
        "experience_years": job.get("ExperienceRequired", 0),
    }
    
    score = await agent.score_candidate(candidate_data, job_requirements)
    return {"score": score, "step": "save_result"}

async def save_result_node(state: dict):
    """Save screening result"""
    db = get_database()
    candidate_data = state.get("candidate_data", {})
    score = state.get("score", {})
    job_id = state.get("job_id", "")
    
    result = {
        "job_id": job_id,
        "candidate_data": candidate_data,
        "score": score,
        "status": "completed"
    }
    
    await db["Resume_screening"].insert_one(result)
    
    return {"result": result, "step": "notify"}

async def notify_node(state: dict):
    """Send notifications based on score"""
    score = state.get("score", {})
    candidate_data = state.get("candidate_data", {})
    
    if score.get("overall_score", 0) >= 80:
        # High score - notify candidate
        subject = "Interview Invitation"
        body = f"Dear {candidate_data.get('name')}, your application has been shortlisted!"
        await send_email(candidate_data.get("email", ""), subject, body)
    
    return {"step": "__end__"}

def build_screening_graph():
    """Build LangGraph for resume screening"""
    graph = StateGraph(dict)
    
    graph.add_node("parse_resume", parse_resume_node)
    graph.add_node("score_candidate", score_candidate_node)
    graph.add_node("save_result", save_result_node)
    graph.add_node("notify", notify_node)
    
    graph.add_conditional_edges(
        "__start__",
        route_screening,
        {
            "parse_resume": "parse_resume",
            "score_candidate": "score_candidate",
            "save_result": "save_result",
            "notify": "notify"
        }
    )
    
    graph.add_edge("parse_resume", "score_candidate")
    graph.add_edge("score_candidate", "save_result")
    graph.add_edge("save_result", "notify")
    graph.add_edge("notify", "__end__")
    
    return graph.compile()


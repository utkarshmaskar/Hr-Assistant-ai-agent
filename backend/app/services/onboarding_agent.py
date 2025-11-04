"""
Onboarding Automation Agent - Manages employee onboarding workflows
"""
import json
import re
from datetime import datetime, timedelta
from typing import Dict, Any, List
from google import generativeai as genai
from app.core.config import settings
from app.core.database import get_database
from app.services.email_service import send_email
from app.services.document_generation_agent import DocumentGenerationAgent
import logging

logger = logging.getLogger(__name__)

# Configure Gemini
genai.configure(api_key=settings.GEMINI_API_KEY)
GEMINI_MODEL = "gemini-2.0-flash-exp"
model = genai.GenerativeModel(model_name=GEMINI_MODEL)

class OnboardingAgent:
    """Agent for automating onboarding processes"""
    
    def __init__(self):
        self.model = model
        self.doc_gen = DocumentGenerationAgent()
    
    async def create_onboarding_plan(self, employee_id: str, employee_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create personalized onboarding plan"""
        db = get_database()
        
        # Generate onboarding plan using AI
        prompt = f"""Create a comprehensive onboarding plan for a new employee. Include:

1. Pre-joining tasks (document collection, background checks)
2. Day 1 activities (welcome, orientation, workspace setup)
3. Week 1 tasks (team introductions, training, access setup)
4. Month 1 goals (training completion, first projects)
5. Required documents and forms
6. Training modules and schedules
7. Buddy/mentor assignment
8. Check-in milestones

Employee Information:
{json.dumps(employee_data, indent=2)}

Generate a structured onboarding plan in JSON format:"""

        try:
            response = model.generate_content(prompt)
            text = response.text.strip()
            text = re.sub(r'```json\s*', '', text)
            text = re.sub(r'```\s*', '', text)
            
            plan_data = json.loads(text)
        except Exception as e:
            logger.error(f"Error generating plan: {e}")
            # Default plan
            plan_data = {
                "tasks": [
                    {"task": "Complete documentation", "due_date": "Day 1", "status": "pending"},
                    {"task": "Attend orientation", "due_date": "Day 1", "status": "pending"},
                    {"task": "Set up workspace", "due_date": "Day 1", "status": "pending"},
                    {"task": "Complete training modules", "due_date": "Week 1", "status": "pending"},
                    {"task": "Meet with team", "due_date": "Week 1", "status": "pending"}
                ]
            }
        
        # Create onboarding record
        onboarding = {
            "employee_id": employee_id,
            "employee_name": employee_data.get("name", ""),
            "employee_email": employee_data.get("email", ""),
            "department": employee_data.get("department", ""),
            "position": employee_data.get("position", ""),
            "start_date": employee_data.get("start_date", datetime.now().isoformat()),
            "plan": plan_data,
            "tasks": plan_data.get("tasks", []),
            "status": "active",
            "completion_percentage": 0,
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat()
        }
        
        result = await db["Onboarding"].insert_one(onboarding)
        onboarding["_id"] = str(result.inserted_id)
        
        # Generate and send welcome email
        await self._send_welcome_email(employee_data)
        
        # Generate offer letter if not exists
        if employee_data.get("generate_offer_letter"):
            await self.doc_gen.generate_offer_letter(
                employee_data,
                {"job_id": employee_data.get("job_id", "")},
                {"salary": employee_data.get("salary", "")}
            )
        
        return onboarding
    
    async def _send_welcome_email(self, employee_data: Dict[str, Any]):
        """Send welcome email to new employee"""
        subject = f"Welcome to the Team - {employee_data.get('name', 'New Employee')}!"
        body = f"""Dear {employee_data.get('name', 'New Employee')},

Welcome to our organization! We are excited to have you join our team.

Your onboarding process has been initiated. Here's what to expect:

1. You will receive your employee ID and credentials
2. Complete required documentation
3. Attend orientation session
4. Meet your team and manager
5. Begin training modules

Your start date: {employee_data.get('start_date', 'TBD')}
Position: {employee_data.get('position', 'N/A')}
Department: {employee_data.get('department', 'N/A')}

If you have any questions, please don't hesitate to reach out.

Best regards,
TalentFlow HR Team"""
        
        await send_email(
            employee_data.get("email", ""),
            subject,
            body
        )
    
    async def update_task_status(self, onboarding_id: str, task_id: str, status: str) -> Dict[str, Any]:
        """Update onboarding task status"""
        db = get_database()
        
        onboarding = await db["Onboarding"].find_one({"_id": onboarding_id})
        if not onboarding:
            return {"error": "Onboarding record not found"}
        
        tasks = onboarding.get("tasks", [])
        for task in tasks:
            if task.get("id") == task_id or task.get("task") == task_id:
                task["status"] = status
                task["completed_at"] = datetime.now().isoformat() if status == "completed" else None
                break
        
        # Calculate completion percentage
        total_tasks = len(tasks)
        completed_tasks = sum(1 for t in tasks if t.get("status") == "completed")
        completion_percentage = (completed_tasks / total_tasks * 100) if total_tasks > 0 else 0
        
        # Update status if all tasks complete
        if completion_percentage == 100:
            onboarding["status"] = "completed"
        
        onboarding["tasks"] = tasks
        onboarding["completion_percentage"] = completion_percentage
        onboarding["updated_at"] = datetime.now().isoformat()
        
        await db["Onboarding"].update_one(
            {"_id": onboarding_id},
            {"$set": onboarding}
        )
        
        return {
            "success": True,
            "onboarding": onboarding
        }
    
    async def assign_buddy(self, onboarding_id: str, buddy_employee_id: str) -> Dict[str, Any]:
        """Assign a buddy/mentor to new employee"""
        db = get_database()
        
        onboarding = await db["Onboarding"].find_one({"_id": onboarding_id})
        if not onboarding:
            return {"error": "Onboarding record not found"}
        
        buddy = await db["employee"].find_one({"Employee_ID": buddy_employee_id})
        if not buddy:
            return {"error": "Buddy employee not found"}
        
        # Update onboarding
        await db["Onboarding"].update_one(
            {"_id": onboarding_id},
            {
                "$set": {
                    "buddy_id": buddy_employee_id,
                    "buddy_name": buddy.get("Name", ""),
                    "buddy_email": buddy.get("Email", ""),
                    "updated_at": datetime.now().isoformat()
                }
            }
        )
        
        # Notify buddy
        subject = f"Onboarding Buddy Assignment - {onboarding.get('employee_name', 'New Employee')}"
        body = f"""Dear {buddy.get('Name', 'Colleague')},

You have been assigned as an onboarding buddy for:

Name: {onboarding.get('employee_name', 'New Employee')}
Position: {onboarding.get('position', 'N/A')}
Department: {onboarding.get('department', 'N/A')}
Start Date: {onboarding.get('start_date', 'TBD')}

Please help them get acclimated to the team and organization.

Best regards,
TalentFlow HR Team"""
        
        await send_email(buddy.get("Email", ""), subject, body)
        
        return {"success": True, "buddy": buddy}


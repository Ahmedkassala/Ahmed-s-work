from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, date, timedelta
from bson import ObjectId
from emergentintegrations.llm.chat import LlmChat, UserMessage
from exponent_server_sdk import DeviceNotRegisteredError, PushClient, PushMessage, PushServerError, PushTicketError
import json


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# AI Chat instance for motivational messages
ai_chat = LlmChat(
    api_key=os.environ.get('EMERGENT_LLM_KEY'),
    session_id="daily-progress-tracker",
    system_message="You are a motivational assistant for a habit tracking app. Generate short, encouraging messages to help users stay consistent with their habits. Keep responses under 50 words and focus on positivity and motivation."
).with_model("openai", "gpt-4o-mini")

# Define Models
class Habit(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    description: Optional[str] = ""
    icon: str = "checkmark-circle"
    color: str = "#007AFF"
    reminder_time: Optional[str] = None  # Format: "09:00"
    reminder_enabled: bool = False
    target_frequency: int = 1  # times per day
    created_at: datetime = Field(default_factory=datetime.utcnow)
    is_active: bool = True

class HabitCreate(BaseModel):
    user_id: str
    title: str
    description: Optional[str] = ""
    icon: str = "checkmark-circle"
    color: str = "#007AFF"
    reminder_time: Optional[str] = None
    reminder_enabled: bool = False
    target_frequency: int = 1

class HabitUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    reminder_time: Optional[str] = None
    reminder_enabled: Optional[bool] = None
    target_frequency: Optional[int] = None
    is_active: Optional[bool] = None

class Progress(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    habit_id: str
    date: date
    completed: bool = False
    completion_count: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class ProgressCreate(BaseModel):
    user_id: str
    habit_id: str
    date: date
    completed: bool = False
    completion_count: int = 0

class ProgressUpdate(BaseModel):
    completed: Optional[bool] = None
    completion_count: Optional[int] = None

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    device_id: str
    timezone: str = "UTC"
    language: str = "en"
    theme: str = "light"  # light or dark
    premium: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    last_active: datetime = Field(default_factory=datetime.utcnow)

class UserCreate(BaseModel):
    device_id: str
    timezone: str = "UTC"
    language: str = "en"
    theme: str = "light"

class UserUpdate(BaseModel):
    timezone: Optional[str] = None
    language: Optional[str] = None
    theme: Optional[str] = None
    premium: Optional[bool] = None

class MotivationalMessage(BaseModel):
    message: str
    generated_at: datetime = Field(default_factory=datetime.utcnow)

class WeeklyInsight(BaseModel):
    user_id: str
    week_start: date
    total_habits: int
    completed_habits: int
    completion_rate: float
    streak_count: int
    insights: str
    generated_at: datetime = Field(default_factory=datetime.utcnow)

class PushToken(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    push_token: str
    device_type: str = "mobile"
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class PushTokenCreate(BaseModel):
    user_id: str
    push_token: str
    device_type: str = "mobile"

class NotificationCreate(BaseModel):
    user_id: str
    title: str
    body: str
    data: Optional[Dict[str, Any]] = None
    badge: Optional[int] = None

# Helper functions
def serialize_doc(doc):
    """Convert MongoDB document to JSON serializable format"""
    if doc is None:
        return None
    if isinstance(doc, list):
        return [serialize_doc(item) for item in doc]
    if isinstance(doc, dict):
        result = {}
        for key, value in doc.items():
            if key == '_id':
                continue  # Skip MongoDB _id field
            elif isinstance(value, ObjectId):
                result[key] = str(value)
            elif isinstance(value, datetime):
                result[key] = value.isoformat()
            elif isinstance(value, date):
                result[key] = value.isoformat()
            else:
                result[key] = value
        return result
    return doc

# User endpoints
@api_router.post("/users", response_model=User)
async def create_user(user: UserCreate):
    # Check if user already exists
    existing_user = await db.users.find_one({"device_id": user.device_id})
    if existing_user:
        return serialize_doc(existing_user)
    
    user_dict = user.dict()
    user_obj = User(**user_dict)
    await db.users.insert_one(user_obj.dict())
    return user_obj

@api_router.get("/users/{device_id}", response_model=User)
async def get_user(device_id: str):
    user = await db.users.find_one({"device_id": device_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return serialize_doc(user)

@api_router.put("/users/{device_id}", response_model=User)
async def update_user(device_id: str, user_update: UserUpdate):
    update_data = {k: v for k, v in user_update.dict().items() if v is not None}
    update_data["last_active"] = datetime.utcnow()
    
    result = await db.users.update_one(
        {"device_id": device_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    user = await db.users.find_one({"device_id": device_id})
    return serialize_doc(user)

# Habit endpoints
@api_router.post("/habits", response_model=Habit)
async def create_habit(habit: HabitCreate):
    habit_dict = habit.dict()
    habit_obj = Habit(**habit_dict)
    await db.habits.insert_one(habit_obj.dict())
    return habit_obj

@api_router.get("/habits/{user_id}", response_model=List[Habit])
async def get_user_habits(user_id: str, active_only: bool = True):
    query = {"user_id": user_id}
    if active_only:
        query["is_active"] = True
    
    habits = await db.habits.find(query).sort("created_at", -1).to_list(1000)
    return [serialize_doc(habit) for habit in habits]

@api_router.get("/habits/single/{habit_id}", response_model=Habit)
async def get_habit(habit_id: str):
    habit = await db.habits.find_one({"id": habit_id})
    if not habit:
        raise HTTPException(status_code=404, detail="Habit not found")
    return serialize_doc(habit)

@api_router.put("/habits/{habit_id}", response_model=Habit)
async def update_habit(habit_id: str, habit_update: HabitUpdate):
    update_data = {k: v for k, v in habit_update.dict().items() if v is not None}
    
    result = await db.habits.update_one(
        {"id": habit_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Habit not found")
    
    habit = await db.habits.find_one({"id": habit_id})
    return serialize_doc(habit)

@api_router.delete("/habits/{habit_id}")
async def delete_habit(habit_id: str):
    result = await db.habits.update_one(
        {"id": habit_id},
        {"$set": {"is_active": False}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Habit not found")
    
    return {"message": "Habit deleted successfully"}

# Progress endpoints
@api_router.post("/progress", response_model=Progress)
async def create_or_update_progress(progress: ProgressCreate):
    # Check if progress already exists for this habit and date
    existing_progress = await db.progress.find_one({
        "user_id": progress.user_id,
        "habit_id": progress.habit_id,
        "date": progress.date.isoformat()
    })
    
    if existing_progress:
        # Update existing progress
        update_data = progress.dict()
        update_data["updated_at"] = datetime.utcnow()
        update_data["date"] = progress.date.isoformat()
        
        await db.progress.update_one(
            {"id": existing_progress["id"]},
            {"$set": update_data}
        )
        
        updated_progress = await db.progress.find_one({"id": existing_progress["id"]})
        return serialize_doc(updated_progress)
    else:
        # Create new progress
        progress_dict = progress.dict()
        progress_dict["date"] = progress.date.isoformat()
        progress_obj = Progress(**progress_dict)
        progress_data = progress_obj.dict()
        progress_data["date"] = progress.date.isoformat()
        
        await db.progress.insert_one(progress_data)
        return progress_obj

@api_router.get("/progress/{user_id}")
async def get_user_progress(user_id: str, start_date: Optional[str] = None, end_date: Optional[str] = None):
    query = {"user_id": user_id}
    
    if start_date and end_date:
        query["date"] = {"$gte": start_date, "$lte": end_date}
    
    progress_records = await db.progress.find(query).sort("date", -1).to_list(1000)
    return [serialize_doc(record) for record in progress_records]

@api_router.get("/progress/{user_id}/{habit_id}")
async def get_habit_progress(user_id: str, habit_id: str, start_date: Optional[str] = None, end_date: Optional[str] = None):
    query = {"user_id": user_id, "habit_id": habit_id}
    
    if start_date and end_date:
        query["date"] = {"$gte": start_date, "$lte": end_date}
    
    progress_records = await db.progress.find(query).sort("date", -1).to_list(1000)
    return [serialize_doc(record) for record in progress_records]

# Statistics endpoints
@api_router.get("/stats/{user_id}")
async def get_user_statistics(user_id: str):
    try:
        # Get all user habits
        habits = await db.habits.find({"user_id": user_id, "is_active": True}).to_list(1000)
        habit_count = len(habits)
        
        if habit_count == 0:
            return {
                "total_habits": 0,
                "completion_rate": 0,
                "longest_streak": 0,
                "current_streak": 0,
                "weekly_completion": 0
            }
        
        # Get progress for last 30 days
        end_date = datetime.utcnow().date()
        start_date = end_date - timedelta(days=30)
        
        progress_records = await db.progress.find({
            "user_id": user_id,
            "date": {"$gte": start_date.isoformat(), "$lte": end_date.isoformat()}
        }).to_list(1000)
        
        # Calculate completion rate
        total_possible = habit_count * 30  # 30 days
        total_completed = sum(1 for record in progress_records if record.get("completed", False))
        completion_rate = (total_completed / total_possible * 100) if total_possible > 0 else 0
        
        # Calculate streaks (simplified - longest consecutive days with at least one habit completed)
        daily_completions = {}
        for record in progress_records:
            record_date = record["date"]
            if record.get("completed", False):
                daily_completions[record_date] = daily_completions.get(record_date, 0) + 1
        
        # Calculate current and longest streak
        current_streak = 0
        longest_streak = 0
        temp_streak = 0
        
        for i in range(30):
            check_date = (end_date - timedelta(days=i)).isoformat()
            if daily_completions.get(check_date, 0) > 0:
                temp_streak += 1
                if i == 0:  # Today
                    current_streak = temp_streak
            else:
                if temp_streak > longest_streak:
                    longest_streak = temp_streak
                temp_streak = 0
        
        if temp_streak > longest_streak:
            longest_streak = temp_streak
        
        # Weekly completion (last 7 days)
        weekly_start = end_date - timedelta(days=7)
        weekly_records = [r for r in progress_records if r["date"] >= weekly_start.isoformat()]
        weekly_completed = sum(1 for record in weekly_records if record.get("completed", False))
        weekly_possible = habit_count * 7
        weekly_completion = (weekly_completed / weekly_possible * 100) if weekly_possible > 0 else 0
        
        return {
            "total_habits": habit_count,
            "completion_rate": round(completion_rate, 1),
            "longest_streak": longest_streak,
            "current_streak": current_streak,
            "weekly_completion": round(weekly_completion, 1)
        }
    
    except Exception as e:
        logging.error(f"Error calculating statistics: {e}")
        return {
            "total_habits": 0,
            "completion_rate": 0,
            "longest_streak": 0,
            "current_streak": 0,
            "weekly_completion": 0
        }

# AI Motivational messages
@api_router.get("/motivation/{user_id}", response_model=MotivationalMessage)
async def get_motivational_message(user_id: str):
    try:
        # Get user's recent progress for context
        end_date = datetime.utcnow().date()
        start_date = end_date - timedelta(days=7)
        
        progress_records = await db.progress.find({
            "user_id": user_id,
            "date": {"$gte": start_date.isoformat(), "$lte": end_date.isoformat()}
        }).to_list(1000)
        
        completed_count = sum(1 for record in progress_records if record.get("completed", False))
        total_records = len(progress_records)
        
        # Create context for AI
        if total_records == 0:
            context = "The user is just starting their habit tracking journey."
        else:
            completion_rate = (completed_count / total_records) * 100
            if completion_rate >= 80:
                context = f"The user is doing great with {completion_rate:.0f}% completion rate this week!"
            elif completion_rate >= 50:
                context = f"The user has a {completion_rate:.0f}% completion rate this week - room for improvement."
            else:
                context = f"The user is struggling with only {completion_rate:.0f}% completion rate this week - needs encouragement."
        
        # Generate motivational message
        user_message = UserMessage(
            text=f"Generate a short motivational message for a habit tracker user. Context: {context} Keep it under 50 words and very encouraging."
        )
        
        response = await ai_chat.send_message(user_message)
        
        return MotivationalMessage(message=response)
        
    except Exception as e:
        logging.error(f"Error generating motivational message: {e}")
        # Fallback motivational messages
        fallback_messages = [
            "Every small step counts! Keep building those positive habits one day at a time. 🌟",
            "You're stronger than you think! Each habit you complete is a victory worth celebrating. 💪",
            "Consistency beats perfection! Keep showing up for yourself every day. ✨",
            "Progress, not perfection! You're creating a better version of yourself with each habit. 🚀"
        ]
        import random
        return MotivationalMessage(message=random.choice(fallback_messages))

# Push notification endpoints
@api_router.post("/notifications/register-token")
async def register_push_token(token_data: PushTokenCreate):
    # Delete any existing tokens for this user
    await db.push_tokens.delete_many({"user_id": token_data.user_id})
    
    # Create new token record
    token_obj = PushToken(**token_data.dict())
    await db.push_tokens.insert_one(token_obj.dict())
    
    return {"message": "Push token registered successfully"}

@api_router.post("/notifications/send")
async def send_notification(notification: NotificationCreate):
    try:
        # Get user's push tokens
        tokens = await db.push_tokens.find({
            "user_id": notification.user_id,
            "is_active": True
        }).to_list(100)
        
        if not tokens:
            return {"success": False, "message": "No active push tokens found for user"}
        
        results = []
        for token_doc in tokens:
            result = send_push_notification(
                push_token=token_doc["push_token"],
                title=notification.title,
                body=notification.body,
                data=notification.data,
                badge=notification.badge
            )
            results.append(result)
        
        return {"success": True, "results": results}
        
    except Exception as e:
        logging.error(f"Error sending notification: {e}")
        return {"success": False, "message": str(e)}

@api_router.post("/notifications/send-habit-reminder")
async def send_habit_reminder(user_id: str, habit_id: str):
    try:
        # Get habit details
        habit = await db.habits.find_one({"id": habit_id})
        if not habit:
            raise HTTPException(status_code=404, detail="Habit not found")
        
        # Send notification
        notification = NotificationCreate(
            user_id=user_id,
            title="Habit Reminder 📅",
            body=f"Time for your habit: {habit['title']}",
            data={"type": "habit_reminder", "habit_id": habit_id}
        )
        
        return await send_notification(notification)
        
    except Exception as e:
        logging.error(f"Error sending habit reminder: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/notifications/send-motivational")
async def send_motivational_notification(user_id: str):
    try:
        # Generate motivational message
        motivational_msg = await get_motivational_message(user_id)
        
        # Send notification
        notification = NotificationCreate(
            user_id=user_id,
            title="Daily Motivation 🌟",
            body=motivational_msg.message,
            data={"type": "motivational"}
        )
        
        return await send_notification(notification)
        
    except Exception as e:
        logging.error(f"Error sending motivational notification: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Premium endpoints
@api_router.get("/premium/{user_id}")
async def get_premium_features(user_id: str):
    try:
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        is_premium = user.get("premium", False)
        
        features = {
            "isPremium": is_premium,
            "features": {
                "removeAds": is_premium,
                "advancedStatistics": is_premium,
                "extendedHistory": is_premium,
                "prioritySupport": is_premium,
                "customThemes": is_premium,
                "exportData": is_premium,
                "cloudBackup": is_premium,
            }
        }
        
        return features
        
    except Exception as e:
        logging.error(f"Error getting premium features: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/premium/upgrade")
async def upgrade_user_to_premium(upgrade_data: dict):
    try:
        user_id = upgrade_data.get("user_id")
        receipt_data = upgrade_data.get("receipt_data")
        
        if not user_id or not receipt_data:
            raise HTTPException(status_code=422, detail="Missing user_id or receipt_data")
        
        # In a real app, you would verify the receipt with Apple/Google
        # For now, we'll just mark the user as premium
        result = await db.users.update_one(
            {"id": user_id},
            {
                "$set": {
                    "premium": True,
                    "premium_activated_at": datetime.utcnow(),
                    "receipt_data": receipt_data
                }
            }
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="User not found")
        
        return {"message": "User upgraded to premium successfully"}
        
    except Exception as e:
        logging.error(f"Error upgrading user to premium: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/premium/templates")
async def get_premium_habit_templates(user_id: str):
    try:
        user = await db.users.find_one({"id": user_id})
        if not user or not user.get("premium", False):
            raise HTTPException(status_code=403, detail="Premium subscription required")
        
        # Premium habit templates
        templates = [
            {
                "id": "morning_routine",
                "title": "Morning Routine",
                "description": "Start your day with intention",
                "habits": [
                    {"title": "Drink Water", "icon": "water", "color": "#4FC3F7"},
                    {"title": "Meditate", "icon": "leaf", "color": "#81C784"},
                    {"title": "Exercise", "icon": "fitness", "color": "#FF8A65"},
                    {"title": "Read", "icon": "book", "color": "#9575CD"},
                ]
            },
            {
                "id": "productivity",
                "title": "Productivity Boost",
                "description": "Maximize your daily output",
                "habits": [
                    {"title": "Deep Work", "icon": "laptop", "color": "#5C6BC0"},
                    {"title": "No Social Media", "icon": "phone-portrait", "color": "#EF5350"},
                    {"title": "Plan Tomorrow", "icon": "calendar", "color": "#42A5F5"},
                ]
            },
            {
                "id": "wellness",
                "title": "Wellness Focus",
                "description": "Take care of your mind and body",
                "habits": [
                    {"title": "Yoga", "icon": "body", "color": "#26A69A"},
                    {"title": "Healthy Meal", "icon": "restaurant", "color": "#66BB6A"},
                    {"title": "Sleep 8hrs", "icon": "bed", "color": "#7986CB"},
                    {"title": "Journal", "icon": "create", "color": "#FFA726"},
                ]
            }
        ]
        
        return {"templates": templates}
        
    except Exception as e:
        logging.error(f"Error getting premium templates: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Push notification client
push_client = PushClient()

def send_push_notification(push_token: str, title: str, body: str, data: Dict[str, Any] = None, badge: int = None):
    """Send a push notification to a specific device"""
    try:
        message = PushMessage(
            to=push_token,
            title=title,
            body=body,
            data=data or {},
            badge=badge,
            sound='default',
            channel_id='default'
        )
        
        ticket = push_client.publish(message)
        return {"success": True, "ticket": ticket}
    except PushServerError as exc:
        logging.error(f"Push server error: {exc.push_response._asdict()}")
        return {"success": False, "error": str(exc)}
    except (DeviceNotRegisteredError, PushTicketError) as exc:
        logging.error(f"Push notification error: {exc}")
        return {"success": False, "error": str(exc)}
    except Exception as exc:
        logging.error(f"Unexpected push notification error: {exc}")
        return {"success": False, "error": str(exc)}

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Daily Progress Tracker API"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

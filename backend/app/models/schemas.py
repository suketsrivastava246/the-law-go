from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Any, List


# ── Auth & Users ─────────────────────────────────────────────────────────────
class UserBase(BaseModel):
    full_name: str
    email: EmailStr
    phone: Optional[str] = ""
    role: str = "client"
    is_active: bool = True


class UserRegister(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    phone: Optional[str] = ""
    role: Optional[str] = "client"


class LawyerRegisterData(BaseModel):
    specialization: Optional[str] = "General Law"
    experience_years: Optional[int] = 1
    bar_number: Optional[str] = None
    qualifications: Optional[str] = "LL.B."
    location: Optional[str] = "Remote"
    fee_per_hour: Optional[float] = 150.0
    about: Optional[str] = "Verified legal professional"
    avatar_url: Optional[str] = None
    languages: Optional[str] = "English"
    documents: Optional[List[dict]] = []


class LawyerRegistrationPayload(BaseModel):
    user: UserRegister
    lawyer_data: Optional[LawyerRegisterData] = None


class UserLogin(BaseModel):
    email: Optional[str] = None
    username: Optional[str] = None  # OAuth2 password flow compatibility
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


# ── Lawyers ──────────────────────────────────────────────────────────────────
class LawyerUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    specialization: Optional[str] = None
    experience_years: Optional[int] = None
    bar_number: Optional[str] = None
    qualifications: Optional[str] = None
    location: Optional[str] = None
    fee_per_hour: Optional[float] = None
    about: Optional[str] = None
    avatar_url: Optional[str] = None
    languages: Optional[str] = None
    is_verified: Optional[bool] = None
    documents: Optional[List[dict]] = None
    linkedin_url: Optional[str] = None
    support_email: Optional[str] = None
    contact_email: Optional[str] = None
    is_publicly_visible: Optional[bool] = None


# ── Appointments ─────────────────────────────────────────────────────────────
class AppointmentCreate(BaseModel):
    lawyer_id: int
    client_id: Optional[int] = None
    specialization: Optional[str] = "General Consultation"
    consultation_type: Optional[str] = "Video Call"
    date: str
    time_slot: str
    brief_subject: str
    detailed_description: Optional[str] = ""
    status: Optional[str] = "confirmed"


# ── Chat Messages ────────────────────────────────────────────────────────────
class MessageCreate(BaseModel):
    conversation_key: str
    appointment_id: Optional[int] = 1
    sender_role: str  # client or lawyer
    sender_name: str
    text: str
    attachment: Optional[dict] = None


# ── Resources ────────────────────────────────────────────────────────────────
class ResourceCreate(BaseModel):
    title: str
    category: str
    read_time: Optional[str] = "5 min read"
    jurisdiction: Optional[str] = "National / Federal"
    summary: str
    content: str
    author: Optional[str] = "Legal Advisory Panel"


# ── Hero Slides ──────────────────────────────────────────────────────────────
class HeroSlideCreate(BaseModel):
    title: str
    subtitle: Optional[str] = ""
    image_url: str
    button_text: Optional[str] = "Find a Lawyer"
    button_url: Optional[str] = "/lawyers"
    sort_order: Optional[int] = 1
    is_active: Optional[bool] = True


# ── Site Settings ────────────────────────────────────────────────────────────
class SiteSettingsUpdate(BaseModel):
    support_email: Optional[str] = None
    contact_email: Optional[str] = None
    phone: Optional[str] = None
    emergency_hotline: Optional[str] = None
    linkedin_url: Optional[str] = None
    office_address: Optional[str] = None


# ── AI Chat ──────────────────────────────────────────────────────────────────
class AIChatRequest(BaseModel):
    message: str

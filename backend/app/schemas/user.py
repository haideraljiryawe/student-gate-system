from pydantic import BaseModel

from app.models.enums import UserRole


class StudentProfile(BaseModel):
    univ_id: str
    faculty: str
    major: str
    mobile: str | None


class UserProfile(BaseModel):
    id: int
    name: str
    email: str
    role: UserRole
    faculty: str | None = None
    student: StudentProfile | None = None

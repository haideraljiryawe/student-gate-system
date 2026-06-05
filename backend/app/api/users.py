from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.user import StudentProfile, UserProfile

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserProfile)
def read_current_user(current_user: Annotated[User, Depends(get_current_user)]) -> UserProfile:
    student_profile = None
    if current_user.role == UserRole.STUDENT and current_user.student is not None:
        student_profile = StudentProfile(
            univ_id=current_user.student.univ_id,
            faculty=current_user.student.faculty,
            major=current_user.student.major,
            mobile=current_user.student.mobile,
        )

    return UserProfile(
        id=current_user.id,
        name=current_user.name,
        email=current_user.email,
        role=current_user.role,
        faculty=current_user.faculty,
        student=student_profile,
    )

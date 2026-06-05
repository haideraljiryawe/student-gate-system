from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.add_drop import CourseEntry
from app.models.course import Course
from app.models.enums import CourseAction, FormType, RequestStatus, Semester
from app.models.form_request import FormRequest
from app.models.student import Student
from app.models.user import User
from app.schemas.requests import AddDropRequestCreate, ChangeMajorRequestCreate, IncompleteGradeRequestCreate


def compute_total_credits_after(current_credits: int, entries: list[CourseEntry] | list) -> int:
    total = current_credits
    for entry in entries:
        if entry.cr_hrs <= 0:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Course credit hours must be positive")
        if entry.action == CourseAction.ADD:
            total += entry.cr_hrs
        elif entry.action == CourseAction.DROP:
            total -= entry.cr_hrs
    if total < 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Total credits after add/drop cannot be negative")
    return total


def validate_add_drop(student: Student, payload: AddDropRequestCreate) -> tuple[int, bool]:
    total = compute_total_credits_after(payload.current_credits, payload.course_entries)
    requires_dean = total < 12
    return total, requires_dean


def validate_change_major_limit(db: Session, student: Student) -> None:
    count = db.scalar(
        select(func.count(FormRequest.id)).where(
            FormRequest.student_id == student.id,
            FormRequest.form_type == FormType.CHANGE_MAJOR,
            FormRequest.status.in_([RequestStatus.APPROVED, RequestStatus.RECORDED]),
        )
    )
    if count is not None and count >= 3:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Students may not have more than 3 approved or recorded change-major requests",
        )


def ensure_dean_for_faculty(db: Session, faculty: str) -> User:
    from app.models.enums import UserRole

    dean = db.scalar(select(User).where(User.role == UserRole.DEAN, User.faculty == faculty))
    if dean is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"No dean found for faculty '{faculty}'",
        )
    return dean


def validate_change_major_routing(db: Session, payload: ChangeMajorRequestCreate) -> None:
    ensure_dean_for_faculty(db, payload.from_faculty.value)
    ensure_dean_for_faculty(db, payload.to_faculty.value)


def resolve_course_dean_faculty(db: Session, course_no: str) -> str:
    course = db.scalar(select(Course).where(func.lower(Course.course_no) == course_no.lower()))
    if course is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Course '{course_no}' was not found in the catalog")
    ensure_dean_for_faculty(db, course.faculty)
    return course.faculty


def validate_incomplete_deadline(payload: IncompleteGradeRequestCreate) -> None:
    submitted_at = payload.submitted_at or datetime.now(UTC)
    deadline = incomplete_grade_deadline(payload.semester, payload.academic_year)
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=UTC)
    if submitted_at.tzinfo is None:
        submitted_at = submitted_at.replace(tzinfo=UTC)
    if submitted_at > deadline:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Incomplete grade submission deadline has passed")


def incomplete_grade_deadline(semester: Semester, academic_year: str) -> datetime:
    if settings.incomplete_grade_deadline != "auto":
        return datetime.fromisoformat(settings.incomplete_grade_deadline)

    start_year = int(academic_year.split("-")[0])
    if semester == Semester.FALL:
        return datetime(start_year + 1, 2, 14, 23, 59, 59, tzinfo=UTC)
    if semester == Semester.SPRING:
        return datetime(start_year + 1, 7, 14, 23, 59, 59, tzinfo=UTC)
    return datetime(start_year, 10, 14, 23, 59, 59, tzinfo=UTC)

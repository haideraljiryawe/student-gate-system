from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.course import Course
from app.models.user import User
from app.schemas.courses import CourseListOut, CourseOut, CourseQuery

router = APIRouter(prefix="/courses", tags=["courses"])


def course_filters(query: CourseQuery) -> list:
    filters = []
    if not query.include_inactive:
        filters.append(Course.is_active.is_(True))
    if query.q:
        pattern = f"%{query.q}%"
        filters.append(or_(Course.course_no.ilike(pattern), Course.title.ilike(pattern)))
    if query.faculty:
        filters.append(Course.faculty == query.faculty)
    if query.department:
        filters.append(Course.department == query.department)
    return filters


@router.get("", response_model=CourseListOut)
def list_courses(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    q: Annotated[str | None, Query()] = None,
    faculty: Annotated[str | None, Query()] = None,
    department: Annotated[str | None, Query()] = None,
    include_inactive: Annotated[bool, Query()] = False,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> CourseListOut:
    del current_user
    query = CourseQuery(
        q=q,
        faculty=faculty,
        department=department,
        include_inactive=include_inactive,
        page=page,
        page_size=page_size,
    )
    filters = course_filters(query)
    total = db.scalar(select(func.count(Course.id)).where(*filters)) or 0
    items = db.scalars(
        select(Course)
        .where(*filters)
        .order_by(Course.course_no)
        .offset((query.page - 1) * query.page_size)
        .limit(query.page_size)
    ).all()
    return CourseListOut(
        items=[CourseOut.model_validate(course, from_attributes=True) for course in items],
        total=total,
        page=query.page,
        page_size=query.page_size,
    )


@router.get("/{course_no}", response_model=CourseOut)
def get_course(
    course_no: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> CourseOut:
    del current_user
    course = db.scalar(
        select(Course).where(
            func.lower(Course.course_no) == course_no.lower(),
            Course.is_active.is_(True),
        )
    )
    if course is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Course not found")
    return CourseOut.model_validate(course, from_attributes=True)

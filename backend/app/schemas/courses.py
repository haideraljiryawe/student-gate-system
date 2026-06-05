from pydantic import BaseModel, Field


class CourseOut(BaseModel):
    id: int
    course_no: str
    title: str
    cr_hrs: int
    faculty: str
    department: str
    prerequisites: str | None
    description: str | None
    is_active: bool


class CourseListOut(BaseModel):
    items: list[CourseOut]
    total: int
    page: int
    page_size: int


class CourseQuery(BaseModel):
    q: str | None = None
    faculty: str | None = None
    department: str | None = None
    include_inactive: bool = False
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)

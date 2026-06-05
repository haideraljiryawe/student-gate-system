from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.models.enums import ApprovalDecision, CourseAction, FormType, RequestStatus, Semester


class AttachmentIn(BaseModel):
    filename: str
    path: str
    content_type: str
    size: int = Field(ge=0)


class CourseEntryIn(BaseModel):
    action: CourseAction
    course_no: str
    title: str
    cr_hrs: int = Field(gt=0)
    section: str | None = None


class BaseRequestCreate(BaseModel):
    semester: Semester
    academic_year: str
    attachments: list[AttachmentIn] = Field(default_factory=list)


class AddDropRequestCreate(BaseRequestCreate):
    form_type: Literal[FormType.ADD_DROP]
    current_credits: int = Field(ge=0)
    is_visitor: bool = False
    course_entries: list[CourseEntryIn] = Field(min_length=1)


class ChangeMajorRequestCreate(BaseRequestCreate):
    form_type: Literal[FormType.CHANGE_MAJOR]
    from_faculty: str
    from_major: str
    to_faculty: str
    to_major: str
    cumulative_avg: Decimal | None = None
    high_school_avg: Decimal | None = None
    high_school_stream: str | None = None
    year_obtained: int | None = None
    total_passed_credits: int | None = None


class IncompleteGradeRequestCreate(BaseRequestCreate):
    form_type: Literal[FormType.INCOMPLETE_GRADE]
    course_no: str
    course_title: str
    section: str | None = None
    reason: str
    midterm: Decimal | None = None
    participation: Decimal | None = None
    project: Decimal | None = None
    makeup_exam_datetime: datetime | None = None
    submitted_at: datetime | None = None


RequestCreate = Annotated[
    AddDropRequestCreate | ChangeMajorRequestCreate | IncompleteGradeRequestCreate,
    Field(discriminator="form_type"),
]


class DecisionIn(BaseModel):
    decision: ApprovalDecision
    comment: str | None = None
    signature: str


class RecordIn(BaseModel):
    officer_name: str
    signature: str
    recorded_at: datetime | None = None


class CreatedRequestOut(BaseModel):
    id: int
    status: RequestStatus


class CourseEntryOut(BaseModel):
    action: CourseAction
    course_no: str
    title: str
    cr_hrs: int
    section: str | None


class AttachmentOut(BaseModel):
    filename: str
    path: str
    content_type: str
    size: int


class ApprovalOut(BaseModel):
    approver_role: str
    approver_name: str
    decision: ApprovalDecision
    comment: str | None
    signature: str | None
    decided_at: datetime | None


class RequestSummaryOut(BaseModel):
    id: int
    form_type: FormType
    semester: Semester
    academic_year: str
    status: RequestStatus
    student_id: int


class RequestDetailOut(RequestSummaryOut):
    details: dict
    course_entries: list[CourseEntryOut] = Field(default_factory=list)
    attachments: list[AttachmentOut] = Field(default_factory=list)
    approvals: list[ApprovalOut] = Field(default_factory=list)

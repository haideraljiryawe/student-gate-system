from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import ApprovalDecision, CourseAction, Faculty, FormType, RequestStatus, Semester


class AttachmentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    filename: str
    path: str
    content_type: str
    size: int = Field(ge=0)


class CourseEntryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: CourseAction
    course_no: str
    title: str
    cr_hrs: int = Field(gt=0)
    section: str | None = None


class BaseRequestCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    semester: Semester
    academic_year: str
    attachments: list[AttachmentIn] = Field(default_factory=list)


class AddDropRequestCreate(BaseRequestCreate):
    form_type: Literal[FormType.ADD_DROP]
    current_credits: int = Field(ge=0)
    is_visitor: bool = False
    student_signature: str = Field(min_length=1)
    course_entries: list[CourseEntryIn] = Field(min_length=1)


class ChangeMajorRequestCreate(BaseRequestCreate):
    form_type: Literal[FormType.CHANGE_MAJOR]
    from_faculty: Faculty
    from_major: str
    to_faculty: Faculty
    to_major: str
    student_signature: str = Field(min_length=1)


class IncompleteGradeRequestCreate(BaseRequestCreate):
    form_type: Literal[FormType.INCOMPLETE_GRADE]
    course_no: str
    course_title: str
    section: str | None = None
    reason: str
    student_signature: str = Field(min_length=1)
    submitted_at: datetime | None = None


RequestCreate = Annotated[
    AddDropRequestCreate | ChangeMajorRequestCreate | IncompleteGradeRequestCreate,
    Field(discriminator="form_type"),
]


class DecisionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: ApprovalDecision
    comment: str | None = None
    signature: str
    makeup_exam_datetime: datetime | None = None


class InstructorMarksIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    midterm: Decimal = Field(ge=0)
    participation: Decimal = Field(ge=0)
    project: Decimal = Field(ge=0)


class RecordEnterIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entered_by_name: str
    signature: str
    entered_at: datetime | None = None
    cumulative_avg: Decimal | None = None
    high_school_avg: Decimal | None = None
    high_school_stream: str | None = None
    year_obtained: int | None = None
    total_passed_credits: int | None = None


class RecordConfirmIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    confirmed_by_name: str
    signature: str
    confirmed_at: datetime | None = None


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
    id: int
    filename: str
    path: str
    content_type: str
    size: int


class RequestStudentOut(BaseModel):
    univ_id: str
    full_name: str
    faculty: str
    major: str
    mobile: str | None


class ApprovalOut(BaseModel):
    approver_role: str
    approver_name: str
    sequence_order: int
    step_key: str | None
    faculty: str | None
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


class RequestHistoryOut(BaseModel):
    id: int
    form_type: FormType
    semester: Semester
    academic_year: str
    status: RequestStatus
    submitted_at: datetime
    recorded_at: datetime | None
    is_recorded: bool


class RequestDetailOut(RequestSummaryOut):
    student: RequestStudentOut
    details: dict
    recording: dict
    course_entries: list[CourseEntryOut] = Field(default_factory=list)
    attachments: list[AttachmentOut] = Field(default_factory=list)
    approvals: list[ApprovalOut] = Field(default_factory=list)

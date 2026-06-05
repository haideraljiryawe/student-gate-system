from datetime import datetime
from typing import TYPE_CHECKING, Optional

from sqlalchemy import DateTime, Enum, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import FormType, RequestStatus, Semester

if TYPE_CHECKING:
    from app.models.add_drop import AddDropDetail, CourseEntry
    from app.models.approval import Approval
    from app.models.attachment import Attachment
    from app.models.audit_log import AuditLog
    from app.models.change_major import ChangeMajorDetail
    from app.models.incomplete_grade import IncompleteGradeDetail
    from app.models.notification import Notification
    from app.models.student import Student


class FormRequest(Base):
    __tablename__ = "form_requests"

    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    form_type: Mapped[FormType] = mapped_column(
        Enum(FormType, name="form_type", values_callable=lambda enum: [item.value for item in enum]),
        nullable=False,
    )
    semester: Mapped[Semester] = mapped_column(
        Enum(Semester, name="semester", values_callable=lambda enum: [item.value for item in enum]),
        nullable=False,
    )
    academic_year: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[RequestStatus] = mapped_column(
        Enum(RequestStatus, name="request_status", values_callable=lambda enum: [item.value for item in enum]),
        server_default=RequestStatus.DRAFT.value,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    entered_by_name: Mapped[str | None] = mapped_column(String(255))
    entered_signature: Mapped[str | None] = mapped_column(String(255))
    entered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    confirmed_by_name: Mapped[str | None] = mapped_column(String(255))
    confirmed_signature: Mapped[str | None] = mapped_column(String(255))
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    student: Mapped["Student"] = relationship(back_populates="form_requests")
    add_drop_detail: Mapped[Optional["AddDropDetail"]] = relationship(
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
        uselist=False,
    )
    course_entries: Mapped[list["CourseEntry"]] = relationship(
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    change_major_detail: Mapped[Optional["ChangeMajorDetail"]] = relationship(
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
        uselist=False,
    )
    incomplete_grade_detail: Mapped[Optional["IncompleteGradeDetail"]] = relationship(
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
        uselist=False,
    )
    attachments: Mapped[list["Attachment"]] = relationship(
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    approvals: Mapped[list["Approval"]] = relationship(
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    audit_logs: Mapped[list["AuditLog"]] = relationship(
        back_populates="request",
        passive_deletes=True,
    )
    notifications: Mapped[list["Notification"]] = relationship(
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

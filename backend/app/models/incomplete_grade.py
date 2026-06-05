from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.form_request import FormRequest


class IncompleteGradeDetail(Base):
    __tablename__ = "incomplete_grade_details"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("form_requests.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    course_no: Mapped[str] = mapped_column(String(64), nullable=False)
    course_title: Mapped[str] = mapped_column(String(255), nullable=False)
    section: Mapped[str | None] = mapped_column(String(64))
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    student_signature: Mapped[str | None] = mapped_column(String(255))
    midterm: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    participation: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    project: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    instructor_marks_entered: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", nullable=False)
    instructor_marks_entered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    makeup_exam_datetime: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    request: Mapped["FormRequest"] = relationship(back_populates="incomplete_grade_detail")

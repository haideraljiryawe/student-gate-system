from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import CourseAction

if TYPE_CHECKING:
    from app.models.form_request import FormRequest


class AddDropDetail(Base):
    __tablename__ = "add_drop_details"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("form_requests.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    total_credits_after: Mapped[int] = mapped_column(Integer, nullable=False)
    requires_dean_approval: Mapped[bool] = mapped_column(Boolean, nullable=False)
    is_visitor: Mapped[bool] = mapped_column(Boolean, nullable=False)
    student_signature: Mapped[str | None] = mapped_column(String(255))

    request: Mapped["FormRequest"] = relationship(back_populates="add_drop_detail")


class CourseEntry(Base):
    __tablename__ = "course_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("form_requests.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    action: Mapped[CourseAction] = mapped_column(
        Enum(CourseAction, name="course_action", values_callable=lambda enum: [item.value for item in enum]),
        nullable=False,
    )
    course_no: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    cr_hrs: Mapped[int] = mapped_column(Integer, nullable=False)
    section: Mapped[str | None] = mapped_column(String(64))

    request: Mapped["FormRequest"] = relationship(back_populates="course_entries")

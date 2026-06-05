from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.form_request import FormRequest


class ChangeMajorDetail(Base):
    __tablename__ = "change_major_details"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("form_requests.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    from_faculty: Mapped[str] = mapped_column(String(255), nullable=False)
    from_major: Mapped[str] = mapped_column(String(255), nullable=False)
    to_faculty: Mapped[str] = mapped_column(String(255), nullable=False)
    to_major: Mapped[str] = mapped_column(String(255), nullable=False)
    student_signature: Mapped[str | None] = mapped_column(String(255))
    cumulative_avg: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    high_school_avg: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    high_school_stream: Mapped[str | None] = mapped_column(String(255))
    year_obtained: Mapped[int | None] = mapped_column(Integer)
    total_passed_credits: Mapped[int | None] = mapped_column(Integer)

    request: Mapped["FormRequest"] = relationship(back_populates="change_major_detail")

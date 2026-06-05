from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import ApprovalDecision, UserRole

if TYPE_CHECKING:
    from app.models.form_request import FormRequest


class Approval(Base):
    __tablename__ = "approvals"

    id: Mapped[int] = mapped_column(primary_key=True)
    request_id: Mapped[int] = mapped_column(
        ForeignKey("form_requests.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    approver_role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role", values_callable=lambda enum: [item.value for item in enum]),
        nullable=False,
    )
    approver_name: Mapped[str] = mapped_column(String(255), nullable=False)
    sequence_order: Mapped[int] = mapped_column(Integer, server_default="1", nullable=False)
    step_key: Mapped[str | None] = mapped_column(String(64), index=True)
    faculty: Mapped[str | None] = mapped_column(String(255), index=True)
    decision: Mapped[ApprovalDecision] = mapped_column(
        Enum(
            ApprovalDecision,
            name="approval_decision",
            values_callable=lambda enum: [item.value for item in enum],
        ),
        server_default=ApprovalDecision.PENDING.value,
        nullable=False,
    )
    comment: Mapped[str | None] = mapped_column(Text)
    signature: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    request: Mapped["FormRequest"] = relationship(back_populates="approvals")

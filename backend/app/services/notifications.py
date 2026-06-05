import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.approval import Approval
from app.models.enums import ApprovalDecision, FormType, RequestStatus, UserRole
from app.models.form_request import FormRequest
from app.models.notification import Notification
from app.models.user import User

logger = logging.getLogger(__name__)


def notify_request_submitted(db: Session, request: FormRequest) -> None:
    try:
        _notify_student(
            db,
            request,
            "request_submitted",
            f"Request #{request.id} was submitted successfully.",
        )
        if request.form_type == FormType.INCOMPLETE_GRADE:
            _notify_users(
                db,
                _users_by_role(db, UserRole.INSTRUCTOR),
                request,
                "marks_requested",
                f"Incomplete grade request #{request.id} needs instructor marks.",
            )
        else:
            _notify_next_approvers(
                db,
                request,
                "approval_requested",
                f"Request #{request.id} is waiting for your decision.",
            )
    except Exception:
        logger.exception("Failed to create request-submitted notifications for request %s", request.id)


def notify_marks_entered(db: Session, request: FormRequest) -> None:
    try:
        _notify_student(
            db,
            request,
            "marks_entered",
            f"Marks were entered for incomplete grade request #{request.id}.",
        )
        _notify_next_approvers(
            db,
            request,
            "approval_requested",
            f"Incomplete grade request #{request.id} is ready for dean decision.",
        )
    except Exception:
        logger.exception("Failed to create marks-entered notifications for request %s", request.id)


def notify_decision(db: Session, request: FormRequest, actor: User, decision: ApprovalDecision) -> None:
    try:
        _notify_student(
            db,
            request,
            f"request_{decision.value}",
            f"{actor.name} {decision.value} request #{request.id}.",
        )
        if decision == ApprovalDecision.APPROVED:
            if request.status == RequestStatus.APPROVED:
                _notify_users(
                    db,
                    _users_by_role(db, UserRole.REGISTRAR),
                    request,
                    "ready_to_record",
                    f"Request #{request.id} is fully approved and ready to record.",
                )
                _notify_student(
                    db,
                    request,
                    "request_fully_approved",
                    f"Request #{request.id} is fully approved and ready for registrar recording.",
                )
            else:
                _notify_next_approvers(
                    db,
                    request,
                    "approval_requested",
                    f"Request #{request.id} is waiting for your decision.",
                )
    except Exception:
        logger.exception("Failed to create decision notifications for request %s", request.id)


def notify_recorded(db: Session, request: FormRequest) -> None:
    try:
        _notify_student(
            db,
            request,
            "request_recorded",
            f"Request #{request.id} is complete. The official PDF is available.",
        )
    except Exception:
        logger.exception("Failed to create recorded notification for request %s", request.id)


def _notify_next_approvers(db: Session, request: FormRequest, type_: str, message: str) -> None:
    approval = _next_pending_approval(db, request.id)
    if approval is None:
        return
    _notify_users(db, _users_for_approval(db, approval), request, type_, message)


def _next_pending_approval(db: Session, request_id: int) -> Approval | None:
    return db.scalar(
        select(Approval)
        .where(
            Approval.request_id == request_id,
            Approval.decision == ApprovalDecision.PENDING,
        )
        .order_by(Approval.sequence_order)
        .limit(1)
    )


def _users_for_approval(db: Session, approval: Approval) -> list[User]:
    stmt = select(User).where(User.role == approval.approver_role)
    if approval.approver_role == UserRole.DEAN:
        stmt = stmt.where(User.faculty == approval.faculty)
    return list(db.scalars(stmt))


def _users_by_role(db: Session, role: UserRole) -> list[User]:
    return list(db.scalars(select(User).where(User.role == role)))


def _notify_student(db: Session, request: FormRequest, type_: str, message: str) -> None:
    if request.student is None:
        db.refresh(request, attribute_names=["student"])
    db.add(
        Notification(
            user_id=request.student.user_id,
            request_id=request.id,
            type=type_,
            message=message,
            is_read=False,
        )
    )


def _notify_users(db: Session, users: list[User], request: FormRequest, type_: str, message: str) -> None:
    seen_user_ids: set[int] = set()
    for user in users:
        if user.id in seen_user_ids:
            continue
        seen_user_ids.add(user.id)
        db.add(
            Notification(
                user_id=user.id,
                request_id=request.id,
                type=type_,
                message=message,
                is_read=False,
            )
        )

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.add_drop import AddDropDetail, CourseEntry
from app.models.approval import Approval
from app.models.attachment import Attachment
from app.models.audit_log import AuditLog
from app.models.change_major import ChangeMajorDetail
from app.models.enums import ApprovalDecision, FormType, RequestStatus, UserRole
from app.models.form_request import FormRequest
from app.models.incomplete_grade import IncompleteGradeDetail
from app.models.user import User
from app.schemas.requests import (
    AddDropRequestCreate,
    ApprovalOut,
    AttachmentOut,
    ChangeMajorRequestCreate,
    CourseEntryOut,
    CreatedRequestOut,
    DecisionIn,
    IncompleteGradeRequestCreate,
    RecordIn,
    RequestCreate,
    RequestDetailOut,
    RequestSummaryOut,
)
from app.services.request_rules import (
    validate_add_drop,
    validate_change_major_limit,
    validate_incomplete_deadline,
)
from app.services.request_status import mark_approval, recompute_request_status

router = APIRouter(prefix="/requests", tags=["requests"])


def load_request(db: Session, request_id: int) -> FormRequest:
    request = (
        db.execute(
            select(FormRequest)
            .where(FormRequest.id == request_id)
            .options(
                joinedload(FormRequest.student),
                joinedload(FormRequest.add_drop_detail),
                joinedload(FormRequest.course_entries),
                joinedload(FormRequest.change_major_detail),
                joinedload(FormRequest.incomplete_grade_detail),
                joinedload(FormRequest.attachments),
                joinedload(FormRequest.approvals),
            )
        )
        .unique()
        .scalar_one_or_none()
    )
    if request is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Request not found")
    return request


def ensure_visible(request: FormRequest, user: User) -> None:
    if user.role == UserRole.STUDENT and request.student.user_id == user.id:
        return
    if user.role == UserRole.REVIEWER and request.status in {RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW}:
        return
    if user.role == UserRole.OFFICER and request.status == RequestStatus.APPROVED:
        return
    raise HTTPException(status.HTTP_403_FORBIDDEN, "Request is not visible to this user")


def add_audit(db: Session, request: FormRequest, actor: User | None, action: str) -> None:
    db.add(AuditLog(request_id=request.id, actor_id=actor.id if actor else None, action=action))


def approval_names_for(payload: RequestCreate, requires_dean_approval: bool = False) -> list[str]:
    if isinstance(payload, AddDropRequestCreate):
        names = ["advisor"]
        if requires_dean_approval:
            names.append("dean")
        return names
    if isinstance(payload, ChangeMajorRequestCreate):
        return ["current-major dean", "new-major dean"]
    return ["course instructor", "faculty dean"]


@router.post("", response_model=CreatedRequestOut)
def create_request(
    payload: RequestCreate,
    current_user: Annotated[User, Depends(require_role(UserRole.STUDENT))],
    db: Annotated[Session, Depends(get_db)],
) -> CreatedRequestOut:
    if current_user.student is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current user is not linked to a student profile")

    request = FormRequest(
        student_id=current_user.student.id,
        form_type=FormType(payload.form_type),
        semester=payload.semester,
        academic_year=payload.academic_year,
        status=RequestStatus.SUBMITTED,
    )
    db.add(request)
    db.flush()

    requires_dean_approval = False
    if isinstance(payload, AddDropRequestCreate):
        total_credits_after, requires_dean_approval = validate_add_drop(current_user.student, payload)
        db.add(
            AddDropDetail(
                request_id=request.id,
                total_credits_after=total_credits_after,
                requires_dean_approval=requires_dean_approval,
                is_visitor=payload.is_visitor,
            )
        )
        for entry in payload.course_entries:
            db.add(CourseEntry(request_id=request.id, **entry.model_dump()))
    elif isinstance(payload, ChangeMajorRequestCreate):
        validate_change_major_limit(db, current_user.student)
        db.add(ChangeMajorDetail(request_id=request.id, **payload.model_dump(exclude={"form_type", "semester", "academic_year", "attachments"})))
    elif isinstance(payload, IncompleteGradeRequestCreate):
        validate_incomplete_deadline(payload)
        db.add(IncompleteGradeDetail(request_id=request.id, **payload.model_dump(exclude={"form_type", "semester", "academic_year", "attachments", "submitted_at"})))

    for attachment in payload.attachments:
        db.add(Attachment(request_id=request.id, **attachment.model_dump()))
    for name in approval_names_for(payload, requires_dean_approval):
        db.add(
            Approval(
                request_id=request.id,
                approver_role=UserRole.REVIEWER,
                approver_name=name,
                decision=ApprovalDecision.PENDING,
            )
        )
    add_audit(db, request, current_user, "request_submitted")
    db.commit()
    db.refresh(request)
    return CreatedRequestOut(id=request.id, status=request.status)


@router.get("", response_model=list[RequestSummaryOut])
def list_requests(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[RequestSummaryOut]:
    stmt = select(FormRequest).options(joinedload(FormRequest.student))
    if current_user.role == UserRole.STUDENT:
        if current_user.student is None:
            return []
        stmt = stmt.where(FormRequest.student_id == current_user.student.id)
    elif current_user.role == UserRole.REVIEWER:
        stmt = stmt.where(FormRequest.status.in_([RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW]))
    elif current_user.role == UserRole.OFFICER:
        stmt = stmt.where(FormRequest.status == RequestStatus.APPROVED)
    return [to_summary(request) for request in db.scalars(stmt).unique()]


@router.get("/{request_id}", response_model=RequestDetailOut)
def get_request_detail(
    request_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> RequestDetailOut:
    request = load_request(db, request_id)
    ensure_visible(request, current_user)
    return to_detail(request)


@router.patch("/{request_id}/decision", response_model=RequestSummaryOut)
def decide_request(
    request_id: int,
    payload: DecisionIn,
    current_user: Annotated[User, Depends(require_role(UserRole.REVIEWER))],
    db: Annotated[Session, Depends(get_db)],
) -> RequestSummaryOut:
    if payload.decision not in {ApprovalDecision.APPROVED, ApprovalDecision.REJECTED}:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Decision must be approved or rejected")
    request = load_request(db, request_id)
    if request.status not in {RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only submitted or under-review requests can be decided")
    approval = next((item for item in request.approvals if item.decision == ApprovalDecision.PENDING), None)
    if approval is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No pending approval remains for this request")

    mark_approval(approval, decision=payload.decision, comment=payload.comment, signature=payload.signature)
    recompute_request_status(request)
    add_audit(db, request, current_user, f"request_{payload.decision.value}")
    db.commit()
    db.refresh(request)
    return to_summary(request)


@router.patch("/{request_id}/record", response_model=RequestSummaryOut)
def record_request(
    request_id: int,
    payload: RecordIn,
    current_user: Annotated[User, Depends(require_role(UserRole.OFFICER))],
    db: Annotated[Session, Depends(get_db)],
) -> RequestSummaryOut:
    request = load_request(db, request_id)
    if request.status != RequestStatus.APPROVED:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only approved requests can be recorded")
    request.status = RequestStatus.RECORDED
    recorded_at = payload.recorded_at or datetime.now(UTC)
    add_audit(
        db,
        request,
        current_user,
        f"request_recorded by {payload.officer_name} at {recorded_at.isoformat()} signature={payload.signature}",
    )
    db.commit()
    db.refresh(request)
    return to_summary(request)


def to_summary(request: FormRequest) -> RequestSummaryOut:
    return RequestSummaryOut(
        id=request.id,
        form_type=request.form_type,
        semester=request.semester,
        academic_year=request.academic_year,
        status=request.status,
        student_id=request.student_id,
    )


def to_detail(request: FormRequest) -> RequestDetailOut:
    details: dict = {}
    if request.add_drop_detail is not None:
        details = {
            "total_credits_after": request.add_drop_detail.total_credits_after,
            "requires_dean_approval": request.add_drop_detail.requires_dean_approval,
            "is_visitor": request.add_drop_detail.is_visitor,
        }
    elif request.change_major_detail is not None:
        detail = request.change_major_detail
        details = {
            "from_faculty": detail.from_faculty,
            "from_major": detail.from_major,
            "to_faculty": detail.to_faculty,
            "to_major": detail.to_major,
            "cumulative_avg": str(detail.cumulative_avg) if detail.cumulative_avg is not None else None,
            "high_school_avg": str(detail.high_school_avg) if detail.high_school_avg is not None else None,
            "high_school_stream": detail.high_school_stream,
            "year_obtained": detail.year_obtained,
            "total_passed_credits": detail.total_passed_credits,
        }
    elif request.incomplete_grade_detail is not None:
        detail = request.incomplete_grade_detail
        details = {
            "course_no": detail.course_no,
            "course_title": detail.course_title,
            "section": detail.section,
            "reason": detail.reason,
            "midterm": str(detail.midterm) if detail.midterm is not None else None,
            "participation": str(detail.participation) if detail.participation is not None else None,
            "project": str(detail.project) if detail.project is not None else None,
            "makeup_exam_datetime": detail.makeup_exam_datetime,
        }
    return RequestDetailOut(
        **to_summary(request).model_dump(),
        details=details,
        course_entries=[CourseEntryOut(**entry.__dict__) for entry in request.course_entries],
        attachments=[AttachmentOut(**attachment.__dict__) for attachment in request.attachments],
        approvals=[
            ApprovalOut(
                approver_role=approval.approver_role.value,
                approver_name=approval.approver_name,
                decision=approval.decision,
                comment=approval.comment,
                signature=approval.signature,
                decided_at=approval.decided_at,
            )
            for approval in request.approvals
        ],
    )

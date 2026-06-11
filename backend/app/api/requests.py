from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
import re
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_role
from app.core.config import settings
from app.db.session import get_db
from app.models.add_drop import AddDropDetail, CourseEntry
from app.models.approval import Approval
from app.models.attachment import Attachment
from app.models.audit_log import AuditLog
from app.models.change_major import ChangeMajorDetail
from app.models.enums import ApprovalDecision, FormType, RequestStatus, UserRole
from app.models.form_request import FormRequest
from app.models.incomplete_grade import IncompleteGradeDetail
from app.models.student import Student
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
    InstructorMarksIn,
    RecordConfirmIn,
    RecordEnterIn,
    RequestCreate,
    RequestDetailOut,
    RequestHistoryOut,
    RequestStudentOut,
    RequestSummaryOut,
)
from app.services.request_rules import (
    ensure_course_in_catalog,
    ensure_dean_for_faculty,
    validate_add_drop,
    validate_change_major_limit,
    validate_change_major_routing,
    validate_incomplete_deadline,
)
from app.services.notifications import (
    notify_decision,
    notify_marks_entered,
    notify_recorded,
    notify_request_submitted,
)
from app.services.pdf_forms import generate_request_pdf
from app.services.request_status import mark_approval, next_pending_approval, recompute_request_status

router = APIRouter(prefix="/requests", tags=["requests"])
UPLOAD_ROOT = Path("uploads")


def safe_filename(filename: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", filename).strip("._")
    return cleaned or "attachment"


def attachment_file_path(request_id: int, attachment_id: int, filename: str) -> Path:
    return UPLOAD_ROOT / f"request_{request_id}" / f"{attachment_id}_{safe_filename(filename)}"


def attachment_view_path(request_id: int, attachment_id: int) -> str:
    return f"/requests/{request_id}/attachments/{attachment_id}/view"


def load_request(db: Session, request_id: int) -> FormRequest:
    request = (
        db.execute(
            select(FormRequest)
            .where(FormRequest.id == request_id)
            .options(
                joinedload(FormRequest.student).joinedload(Student.user),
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
    request.approvals.sort(key=lambda approval: approval.sequence_order)
    return request


def add_audit(db: Session, request: FormRequest, actor: User | None, action: str) -> None:
    db.add(AuditLog(request_id=request.id, actor_id=actor.id if actor else None, action=action))


def role_can_see_pending_step(request: FormRequest, user: User) -> bool:
    pending = next_pending_approval(request)
    if pending is None:
        return False
    if user.role != pending.approver_role:
        return False
    if user.role == UserRole.DEAN and pending.faculty != user.faculty:
        return False
    return True


def user_is_in_approval_chain(request: FormRequest, user: User) -> bool:
    if user.role == UserRole.INSTRUCTOR and request.incomplete_grade_detail is not None:
        return True
    for approval in request.approvals:
        if approval.approver_role != user.role:
            continue
        if user.role == UserRole.DEAN and approval.faculty != user.faculty:
            continue
        return True
    return False


def ensure_queue_visible(request: FormRequest, user: User) -> None:
    if user.role == UserRole.STUDENT and request.student.user_id == user.id:
        return
    if user.role in {UserRole.ADVISOR, UserRole.DEAN} and request.status in {
        RequestStatus.SUBMITTED,
        RequestStatus.UNDER_REVIEW,
    }:
        if role_can_see_pending_step(request, user):
            return
    if user.role == UserRole.INSTRUCTOR and request.incomplete_grade_detail is not None:
        detail = request.incomplete_grade_detail
        if request.status in {RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW} and not detail.instructor_marks_entered:
            return
    if user.role == UserRole.REGISTRAR and request.status == RequestStatus.APPROVED:
        return
    raise HTTPException(status.HTTP_403_FORBIDDEN, "Request is not visible to this user")


def ensure_detail_visible(request: FormRequest, user: User) -> None:
    if user.role == UserRole.STUDENT and request.student.user_id == user.id:
        return
    if user.role == UserRole.REGISTRAR:
        return
    if user_is_in_approval_chain(request, user):
        return
    raise HTTPException(status.HTTP_403_FORBIDDEN, "Request is not visible to this user")


def status_rank(value: RequestStatus) -> int:
    ranks = {
        RequestStatus.DRAFT: 0,
        RequestStatus.SUBMITTED: 1,
        RequestStatus.UNDER_REVIEW: 2,
        RequestStatus.REJECTED: 2,
        RequestStatus.APPROVED: 3,
        RequestStatus.RECORDED: 4,
    }
    return ranks[value]


def configured_pdf_min_status() -> RequestStatus:
    try:
        minimum = RequestStatus(settings.pdf_min_status)
    except ValueError:
        minimum = RequestStatus.APPROVED
    if minimum not in {RequestStatus.APPROVED, RequestStatus.RECORDED}:
        minimum = RequestStatus.APPROVED
    return minimum


def ensure_pdf_ready(request: FormRequest) -> None:
    minimum = configured_pdf_min_status()
    if status_rank(request.status) < status_rank(minimum):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"PDF generation is available only after the request reaches '{minimum.value}' status",
        )


def ensure_pdf_download_allowed(db: Session, request: FormRequest, user: User) -> None:
    if user.role == UserRole.STUDENT and request.student.user_id == user.id:
        return
    if user.role == UserRole.REGISTRAR:
        if request.status != RequestStatus.RECORDED:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "PDF available only after the request is recorded",
            )
        return
    acted = db.scalar(
        select(AuditLog.id).where(
            AuditLog.request_id == request.id,
            AuditLog.actor_id == user.id,
            AuditLog.action.in_(["request_approved", "request_rejected"]),
        )
    )
    if acted is not None:
        return
    raise HTTPException(status.HTTP_403_FORBIDDEN, "You are not allowed to download this request PDF")


def add_approval(
    db: Session,
    *,
    request_id: int,
    approver_role: UserRole,
    approver_name: str,
    sequence_order: int,
    step_key: str,
    faculty: str | None = None,
) -> None:
    db.add(
        Approval(
            request_id=request_id,
            approver_role=approver_role,
            approver_name=approver_name,
            sequence_order=sequence_order,
            step_key=step_key,
            faculty=faculty,
            decision=ApprovalDecision.PENDING,
        )
    )


def create_approval_route(db: Session, request: FormRequest, payload: RequestCreate, requires_dean: bool) -> None:
    if isinstance(payload, AddDropRequestCreate):
        add_approval(
            db,
            request_id=request.id,
            approver_role=UserRole.ADVISOR,
            approver_name="Advisor",
            sequence_order=1,
            step_key="advisor",
        )
        if requires_dean:
            faculty = request.student.faculty
            ensure_dean_for_faculty(db, faculty)
            add_approval(
                db,
                request_id=request.id,
                approver_role=UserRole.DEAN,
                approver_name=f"{faculty} Dean",
                sequence_order=2,
                step_key="dean",
                faculty=faculty,
            )
        return

    if isinstance(payload, ChangeMajorRequestCreate):
        validate_change_major_routing(db, payload)
        faculties = [payload.from_faculty.value]
        if payload.to_faculty.value != payload.from_faculty.value:
            faculties.append(payload.to_faculty.value)
        for index, faculty in enumerate(faculties, start=1):
            step_key = "current_major_dean" if index == 1 else "new_major_dean"
            add_approval(
                db,
                request_id=request.id,
                approver_role=UserRole.DEAN,
                approver_name=f"{faculty} Dean",
                sequence_order=index,
                step_key=step_key,
                faculty=faculty,
            )
        return

    if isinstance(payload, IncompleteGradeRequestCreate):
        faculty = request.student.faculty
        ensure_dean_for_faculty(db, faculty)
        add_approval(
            db,
            request_id=request.id,
            approver_role=UserRole.DEAN,
            approver_name=f"{faculty} Dean",
            sequence_order=1,
            step_key="student_faculty_dean",
            faculty=faculty,
        )


@router.post("", response_model=CreatedRequestOut)
def create_request(
    payload: RequestCreate,
    current_user: Annotated[User, Depends(require_role(UserRole.STUDENT))],
    db: Annotated[Session, Depends(get_db)],
) -> CreatedRequestOut:
    if current_user.student is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current user is not linked to a student profile")

    if isinstance(payload, ChangeMajorRequestCreate):
        validate_change_major_limit(db, current_user.student)
        validate_change_major_routing(db, payload)
    elif isinstance(payload, IncompleteGradeRequestCreate):
        validate_incomplete_deadline(payload)
        ensure_course_in_catalog(db, payload.course_no)
        ensure_dean_for_faculty(db, current_user.student.faculty)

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
                student_signature=payload.student_signature,
            )
        )
        for entry in payload.course_entries:
            db.add(CourseEntry(request_id=request.id, **entry.model_dump()))
    elif isinstance(payload, ChangeMajorRequestCreate):
        db.add(
            ChangeMajorDetail(
                request_id=request.id,
                from_faculty=payload.from_faculty.value,
                from_major=payload.from_major,
                to_faculty=payload.to_faculty.value,
                to_major=payload.to_major,
                student_signature=payload.student_signature,
            )
        )
    elif isinstance(payload, IncompleteGradeRequestCreate):
        db.add(
            IncompleteGradeDetail(
                request_id=request.id,
                course_no=payload.course_no,
                course_title=payload.course_title,
                section=payload.section,
                reason=payload.reason,
                student_signature=payload.student_signature,
                instructor_marks_entered=False,
            )
        )

    for attachment in payload.attachments:
        db.add(Attachment(request_id=request.id, **attachment.model_dump()))
    db.flush()
    db.refresh(request, attribute_names=["student"])
    create_approval_route(db, request, payload, requires_dean_approval)
    add_audit(db, request, current_user, "request_submitted")
    db.flush()
    notify_request_submitted(db, request)
    db.commit()
    db.refresh(request)
    return CreatedRequestOut(id=request.id, status=request.status)


@router.get("", response_model=list[RequestSummaryOut])
def list_requests(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[RequestSummaryOut]:
    requests = (
        db.execute(
            select(FormRequest).options(
                joinedload(FormRequest.student),
                joinedload(FormRequest.incomplete_grade_detail),
                joinedload(FormRequest.approvals),
            )
        )
        .unique()
        .scalars()
        .all()
    )
    visible = []
    for request in requests:
        try:
            ensure_queue_visible(request, current_user)
        except HTTPException:
            continue
        visible.append(to_summary(request))
    return visible


@router.get("/history", response_model=list[RequestHistoryOut])
def get_student_request_history(
    univ_id: str,
    current_user: Annotated[User, Depends(require_role(UserRole.REGISTRAR))],
    db: Annotated[Session, Depends(get_db)],
) -> list[RequestHistoryOut]:
    del current_user
    student = db.scalar(select(Student).where(Student.univ_id == univ_id))
    if student is None:
        return []
    requests = db.scalars(
        select(FormRequest)
        .where(FormRequest.student_id == student.id)
        .order_by(FormRequest.created_at.desc(), FormRequest.id.desc())
    ).all()
    return [
        RequestHistoryOut(
            id=request.id,
            form_type=request.form_type,
            semester=request.semester,
            academic_year=request.academic_year,
            status=request.status,
            submitted_at=request.created_at,
            recorded_at=request.confirmed_at if request.status == RequestStatus.RECORDED else None,
            is_recorded=request.status == RequestStatus.RECORDED,
        )
        for request in requests
    ]


@router.get("/{request_id}", response_model=RequestDetailOut)
def get_request_detail(
    request_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> RequestDetailOut:
    request = load_request(db, request_id)
    ensure_detail_visible(request, current_user)
    return to_detail(request)


@router.post("/{request_id}/attachments", response_model=RequestDetailOut)
async def upload_request_attachments(
    request_id: int,
    current_user: Annotated[User, Depends(require_role(UserRole.STUDENT))],
    db: Annotated[Session, Depends(get_db)],
    files: Annotated[list[UploadFile], File(...)],
) -> RequestDetailOut:
    request = load_request(db, request_id)
    if request.student.user_id != current_user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only upload attachments to your own request")

    for file in files:
        original_filename = file.filename or "attachment"
        attachment = Attachment(
            request_id=request.id,
            filename=original_filename,
            path="",
            content_type=file.content_type or "application/octet-stream",
            size=0,
        )
        db.add(attachment)
        db.flush()

        target = attachment_file_path(request.id, attachment.id, original_filename)
        target.parent.mkdir(parents=True, exist_ok=True)
        size = 0
        with target.open("wb") as output:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                output.write(chunk)

        attachment.path = attachment_view_path(request.id, attachment.id)
        attachment.size = size

    db.commit()
    return to_detail(load_request(db, request_id))


@router.get("/{request_id}/attachments/{attachment_id}/view")
def view_request_attachment(
    request_id: int,
    attachment_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> FileResponse:
    request = load_request(db, request_id)
    ensure_detail_visible(request, current_user)
    attachment = next((item for item in request.attachments if item.id == attachment_id), None)
    if attachment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Attachment not found")

    path = attachment_file_path(request.id, attachment.id, attachment.filename)
    if not path.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Attachment file was not uploaded")

    return FileResponse(
        path,
        media_type=attachment.content_type,
        filename=attachment.filename,
        content_disposition_type="inline",
    )


@router.get("/{request_id}/pdf")
def download_request_pdf(
    request_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    request = load_request(db, request_id)
    ensure_pdf_ready(request)
    ensure_pdf_download_allowed(db, request, current_user)
    pdf = generate_request_pdf(request)
    filename = f"{request.form_type.value}_request_{request.id}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.patch("/{request_id}/decision", response_model=RequestSummaryOut)
def decide_request(
    request_id: int,
    payload: DecisionIn,
    current_user: Annotated[User, Depends(require_role(UserRole.ADVISOR, UserRole.DEAN))],
    db: Annotated[Session, Depends(get_db)],
) -> RequestSummaryOut:
    if payload.decision not in {ApprovalDecision.APPROVED, ApprovalDecision.REJECTED}:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Decision must be approved or rejected")
    request = load_request(db, request_id)
    if request.status not in {RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only submitted or under-review requests can be decided")
    approval = next_pending_approval(request)
    if approval is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No pending approval remains for this request")
    if approval.approver_role != current_user.role:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This approval step is not assigned to your role")
    if current_user.role == UserRole.DEAN and approval.faculty != current_user.faculty:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This approval step is not assigned to your faculty")

    if request.incomplete_grade_detail is not None and current_user.role == UserRole.DEAN:
        detail = request.incomplete_grade_detail
        if not detail.instructor_marks_entered:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Instructor marks must be entered before dean decision")
        if payload.decision == ApprovalDecision.APPROVED:
            if payload.makeup_exam_datetime is None:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "makeup_exam_datetime is required for dean approval")
            detail.makeup_exam_datetime = payload.makeup_exam_datetime
    elif payload.makeup_exam_datetime is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "makeup_exam_datetime only applies to incomplete-grade dean approval")

    mark_approval(approval, decision=payload.decision, comment=payload.comment, signature=payload.signature)
    recompute_request_status(request)
    add_audit(db, request, current_user, f"request_{payload.decision.value}")
    db.flush()
    notify_decision(db, request, current_user, payload.decision)
    db.commit()
    db.refresh(request)
    return to_summary(request)


@router.patch("/{request_id}/marks", response_model=RequestDetailOut)
def enter_instructor_marks(
    request_id: int,
    payload: InstructorMarksIn,
    current_user: Annotated[User, Depends(require_role(UserRole.INSTRUCTOR))],
    db: Annotated[Session, Depends(get_db)],
) -> RequestDetailOut:
    request = load_request(db, request_id)
    if request.incomplete_grade_detail is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Marks can only be entered for incomplete-grade requests")
    if request.status not in {RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW}:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Marks can only be entered before final approval")

    detail = request.incomplete_grade_detail
    detail.midterm = payload.midterm
    detail.participation = payload.participation
    detail.project = payload.project
    detail.instructor_marks_entered = True
    detail.instructor_marks_entered_at = datetime.now(UTC)
    request.status = RequestStatus.UNDER_REVIEW
    add_audit(db, request, current_user, "instructor_marks_entered")
    notify_marks_entered(db, request)
    db.commit()
    db.refresh(request)
    return to_detail(load_request(db, request_id))


@router.patch("/{request_id}/record/enter", response_model=RequestSummaryOut)
def enter_record(
    request_id: int,
    payload: RecordEnterIn,
    current_user: Annotated[User, Depends(require_role(UserRole.REGISTRAR))],
    db: Annotated[Session, Depends(get_db)],
) -> RequestSummaryOut:
    request = load_request(db, request_id)
    if request.status != RequestStatus.APPROVED:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only approved requests can be entered")
    if request.entered_at is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Request has already been entered")

    academic_fields = [
        payload.cumulative_avg,
        payload.high_school_avg,
        payload.high_school_stream,
        payload.year_obtained,
        payload.total_passed_credits,
    ]
    if request.change_major_detail is None and any(value is not None for value in academic_fields):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Academic info can only be entered for change-major requests")
    if request.change_major_detail is not None:
        if any(value is None for value in academic_fields):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "All academic info fields are required for change-major entry")
        detail = request.change_major_detail
        detail.cumulative_avg = payload.cumulative_avg
        detail.high_school_avg = payload.high_school_avg
        detail.high_school_stream = payload.high_school_stream
        detail.year_obtained = payload.year_obtained
        detail.total_passed_credits = payload.total_passed_credits

    request.entered_by_name = payload.entered_by_name
    request.entered_signature = payload.signature
    request.entered_at = payload.entered_at or datetime.now(UTC)
    add_audit(db, request, current_user, "request_record_entered")
    db.commit()
    db.refresh(request)
    return to_summary(request)


@router.patch("/{request_id}/record/confirm", response_model=RequestSummaryOut)
def confirm_record(
    request_id: int,
    payload: RecordConfirmIn,
    current_user: Annotated[User, Depends(require_role(UserRole.REGISTRAR))],
    db: Annotated[Session, Depends(get_db)],
) -> RequestSummaryOut:
    request = load_request(db, request_id)
    if request.status != RequestStatus.APPROVED:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only approved requests can be confirmed")
    if request.entered_at is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Request must be entered before it can be confirmed")
    if request.confirmed_at is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Request has already been confirmed")

    request.confirmed_by_name = payload.confirmed_by_name
    request.confirmed_signature = payload.signature
    request.confirmed_at = payload.confirmed_at or datetime.now(UTC)
    request.status = RequestStatus.RECORDED
    add_audit(db, request, current_user, "request_record_confirmed")
    notify_recorded(db, request)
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


def format_decimal(value: Decimal | None) -> str | None:
    return str(value) if value is not None else None


def to_detail(request: FormRequest) -> RequestDetailOut:
    details: dict = {}
    if request.add_drop_detail is not None:
        details = {
            "total_credits_after": request.add_drop_detail.total_credits_after,
            "requires_dean_approval": request.add_drop_detail.requires_dean_approval,
            "is_visitor": request.add_drop_detail.is_visitor,
            "student_signature": request.add_drop_detail.student_signature,
        }
    elif request.change_major_detail is not None:
        detail = request.change_major_detail
        details = {
            "from_faculty": detail.from_faculty,
            "from_major": detail.from_major,
            "to_faculty": detail.to_faculty,
            "to_major": detail.to_major,
            "student_signature": detail.student_signature,
            "cumulative_avg": format_decimal(detail.cumulative_avg),
            "high_school_avg": format_decimal(detail.high_school_avg),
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
            "student_signature": detail.student_signature,
            "midterm": format_decimal(detail.midterm),
            "participation": format_decimal(detail.participation),
            "project": format_decimal(detail.project),
            "instructor_marks_entered": detail.instructor_marks_entered,
            "instructor_marks_entered_at": detail.instructor_marks_entered_at,
            "makeup_exam_datetime": detail.makeup_exam_datetime,
        }
    return RequestDetailOut(
        **to_summary(request).model_dump(),
        student=RequestStudentOut(
            univ_id=request.student.univ_id,
            full_name=request.student.user.name,
            faculty=request.student.faculty,
            major=request.student.major,
            mobile=request.student.mobile,
        ),
        details=details,
        recording={
            "entered_by_name": request.entered_by_name,
            "entered_at": request.entered_at,
            "confirmed_by_name": request.confirmed_by_name,
            "confirmed_at": request.confirmed_at,
        },
        course_entries=[CourseEntryOut(**entry.__dict__) for entry in request.course_entries],
        attachments=[AttachmentOut(**attachment.__dict__) for attachment in request.attachments],
        approvals=[
            ApprovalOut(
                approver_role=approval.approver_role.value,
                approver_name=approval.approver_name,
                sequence_order=approval.sequence_order,
                step_key=approval.step_key,
                faculty=approval.faculty,
                decision=approval.decision,
                comment=approval.comment,
                signature=approval.signature,
                decided_at=approval.decided_at,
            )
            for approval in sorted(request.approvals, key=lambda item: item.sequence_order)
        ],
    )

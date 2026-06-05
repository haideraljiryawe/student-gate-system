from datetime import UTC, datetime

from app.models.approval import Approval
from app.models.enums import ApprovalDecision, RequestStatus
from app.models.form_request import FormRequest


def recompute_request_status(request: FormRequest) -> RequestStatus:
    approvals = sorted(request.approvals, key=lambda approval: approval.sequence_order)
    decisions = [approval.decision for approval in approvals]
    if any(decision == ApprovalDecision.REJECTED for decision in decisions):
        request.status = RequestStatus.REJECTED
    elif decisions and all(decision == ApprovalDecision.APPROVED for decision in decisions):
        request.status = RequestStatus.APPROVED
    elif any(decision == ApprovalDecision.APPROVED for decision in decisions):
        request.status = RequestStatus.UNDER_REVIEW
    else:
        request.status = RequestStatus.SUBMITTED
    return request.status


def next_pending_approval(request: FormRequest) -> Approval | None:
    approvals = sorted(request.approvals, key=lambda approval: approval.sequence_order)
    for approval in approvals:
        if approval.decision == ApprovalDecision.REJECTED:
            return None
        if approval.decision == ApprovalDecision.PENDING:
            return approval
    return None


def mark_approval(
    approval: Approval,
    *,
    decision: ApprovalDecision,
    comment: str | None,
    signature: str,
) -> None:
    approval.decision = decision
    approval.comment = comment
    approval.signature = signature
    approval.decided_at = datetime.now(UTC)

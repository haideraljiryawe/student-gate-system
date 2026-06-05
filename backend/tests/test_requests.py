from datetime import UTC, datetime

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import FormType, RequestStatus, Semester
from app.models.form_request import FormRequest
from app.models.user import User


def login(client: TestClient, email: str) -> str:
    response = client.post("/auth/login", json={"email": email, "password": "Pass123!"})
    assert response.status_code == 200
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def add_drop_payload(
    *,
    semester: str = "fall",
    current_credits: int = 12,
    add_credits: int = 3,
    drop_credits: int = 0,
) -> dict:
    entries = []
    if add_credits:
        entries.append(
            {
            "action": "add",
            "course_no": "SWE301",
            "title": "Software Design",
            "cr_hrs": add_credits,
            "section": "A",
            }
        )
    if drop_credits:
        entries.append(
            {
                "action": "drop",
                "course_no": "SWE201",
                "title": "Data Structures",
                "cr_hrs": drop_credits,
                "section": "B",
            }
        )
    return {
        "form_type": "add_drop",
        "semester": semester,
        "academic_year": "2025-2026",
        "current_credits": current_credits,
        "is_visitor": False,
        "course_entries": entries,
        "attachments": [
            {
                "filename": "support.pdf",
                "path": "/uploads/support.pdf",
                "content_type": "application/pdf",
                "size": 100,
            }
        ],
    }


def change_major_payload() -> dict:
    return {
        "form_type": "change_major",
        "semester": "fall",
        "academic_year": "2025-2026",
        "from_faculty": "Engineering",
        "from_major": "Software Engineering",
        "to_faculty": "Business",
        "to_major": "Management",
        "cumulative_avg": "83.50",
        "high_school_avg": "91.00",
        "high_school_stream": "Scientific",
        "year_obtained": 2021,
        "total_passed_credits": 70,
    }


def incomplete_payload(submitted_at: str) -> dict:
    return {
        "form_type": "incomplete_grade",
        "semester": "spring",
        "academic_year": "2025-2026",
        "course_no": "SWE401",
        "course_title": "Capstone",
        "section": "A",
        "reason": "Medical emergency",
        "midterm": "20.00",
        "participation": "10.00",
        "project": "25.00",
        "makeup_exam_datetime": "2026-07-10T09:00:00+00:00",
        "submitted_at": submitted_at,
    }


def create_request(client: TestClient, token: str, payload: dict) -> int:
    response = client.post("/requests", json=payload, headers=auth(token))
    assert response.status_code == 200, response.text
    return response.json()["id"]


def approve_request(client: TestClient, token: str, request_id: int) -> dict:
    response = client.patch(
        f"/requests/{request_id}/decision",
        json={"decision": "approved", "comment": "ok", "signature": "reviewer-signature"},
        headers=auth(token),
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_add_drop_valid_fall_in_range(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    request_id = create_request(client, token, add_drop_payload(current_credits=12, add_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(token)).json()

    assert detail["status"] == "submitted"
    assert detail["details"]["total_credits_after"] == 15
    assert detail["details"]["requires_dean_approval"] is False
    assert [approval["approver_name"] for approval in detail["approvals"]] == ["advisor"]


def test_add_drop_below_range_requires_dean(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    request_id = create_request(client, token, add_drop_payload(current_credits=12, add_credits=0, drop_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(token)).json()

    assert detail["details"]["total_credits_after"] == 9
    assert detail["details"]["requires_dean_approval"] is True
    assert [approval["approver_name"] for approval in detail["approvals"]] == ["advisor", "dean"]


def test_add_drop_above_range_requires_dean(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    request_id = create_request(client, token, add_drop_payload(current_credits=18, add_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(token)).json()

    assert detail["details"]["total_credits_after"] == 21
    assert detail["details"]["requires_dean_approval"] is True


def test_add_drop_summer_valid(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    request_id = create_request(client, token, add_drop_payload(semester="summer", current_credits=3, add_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(token)).json()

    assert detail["details"]["total_credits_after"] == 6
    assert detail["details"]["requires_dean_approval"] is False


def test_add_drop_special_study_over_cap_requires_dean(client: TestClient) -> None:
    token = login(client, "special@aum.local")
    request_id = create_request(client, token, add_drop_payload(current_credits=12, add_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(token)).json()

    assert detail["details"]["total_credits_after"] == 15
    assert detail["details"]["requires_dean_approval"] is True


def test_change_major_allowed_under_three(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    request_id = create_request(client, token, change_major_payload())

    detail = client.get(f"/requests/{request_id}", headers=auth(token)).json()

    assert detail["form_type"] == "change_major"
    assert [approval["approver_name"] for approval in detail["approvals"]] == [
        "current-major dean",
        "new-major dean",
    ]


def test_change_major_rejected_on_fourth(client: TestClient, db_session: Session) -> None:
    student_user = db_session.scalar(select(User).where(User.email == "student@aum.local"))
    assert student_user is not None and student_user.student is not None
    for index in range(3):
        db_session.add(
            FormRequest(
                student_id=student_user.student.id,
                form_type=FormType.CHANGE_MAJOR,
                semester=Semester.FALL,
                academic_year=f"202{index}-202{index + 1}",
                status=RequestStatus.APPROVED,
            )
        )
    db_session.commit()
    token = login(client, "student@aum.local")

    response = client.post("/requests", json=change_major_payload(), headers=auth(token))

    assert response.status_code == 400
    assert "more than 3" in response.json()["detail"]


def test_incomplete_grade_accepted_before_deadline(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    response = client.post(
        "/requests",
        json=incomplete_payload("2026-07-01T10:00:00+00:00"),
        headers=auth(token),
    )

    assert response.status_code == 200


def test_incomplete_grade_rejected_after_deadline(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    response = client.post(
        "/requests",
        json=incomplete_payload("2026-07-20T10:00:00+00:00"),
        headers=auth(token),
    )

    assert response.status_code == 400
    assert "deadline" in response.json()["detail"]


def test_decision_approve_moves_status_and_reject_sets_rejected(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    reviewer_token = login(client, "reviewer@aum.local")
    approved_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=3))
    rejected_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=3))

    approved = approve_request(client, reviewer_token, approved_id)
    rejected = client.patch(
        f"/requests/{rejected_id}/decision",
        json={"decision": "rejected", "comment": "no", "signature": "reviewer-signature"},
        headers=auth(reviewer_token),
    )

    assert approved["status"] == "approved"
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"


def test_multistep_approval_moves_under_review_then_approved(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    reviewer_token = login(client, "reviewer@aum.local")
    request_id = create_request(client, student_token, add_drop_payload(current_credits=18, add_credits=3))

    first = approve_request(client, reviewer_token, request_id)
    second = approve_request(client, reviewer_token, request_id)

    assert first["status"] == "under_review"
    assert second["status"] == "approved"


def test_officer_record_only_works_on_approved(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    reviewer_token = login(client, "reviewer@aum.local")
    officer_token = login(client, "officer@aum.local")
    submitted_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=3))
    approved_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=3))
    approve_request(client, reviewer_token, approved_id)

    submitted_record = client.patch(
        f"/requests/{submitted_id}/record",
        json={"officer_name": "Officer User", "signature": "officer-signature"},
        headers=auth(officer_token),
    )
    approved_record = client.patch(
        f"/requests/{approved_id}/record",
        json={
            "officer_name": "Officer User",
            "signature": "officer-signature",
            "recorded_at": datetime.now(UTC).isoformat(),
        },
        headers=auth(officer_token),
    )

    assert submitted_record.status_code == 400
    assert approved_record.status_code == 200
    assert approved_record.json()["status"] == "recorded"


def test_rbac_student_cannot_approve_and_reviewer_cannot_record(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    reviewer_token = login(client, "reviewer@aum.local")
    request_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=3))

    student_approve = client.patch(
        f"/requests/{request_id}/decision",
        json={"decision": "approved", "comment": "no", "signature": "student-signature"},
        headers=auth(student_token),
    )
    reviewer_record = client.patch(
        f"/requests/{request_id}/record",
        json={"officer_name": "Reviewer User", "signature": "reviewer-signature"},
        headers=auth(reviewer_token),
    )

    assert student_approve.status_code == 403
    assert reviewer_record.status_code == 403

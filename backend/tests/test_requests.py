from fastapi.testclient import TestClient
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.course import Course
from app.models.enums import FormType, RequestStatus, Semester
from app.models.form_request import FormRequest
from app.models.user import User


@pytest.fixture(autouse=True)
def seed_request_courses(db_session: Session) -> None:
    db_session.add_all(
        [
            Course(
                course_no="140101",
                title="Software Design",
                cr_hrs=3,
                faculty="Engineering",
                department="Software Engineering",
                is_active=True,
            ),
            Course(
                course_no="440101",
                title="Capstone",
                cr_hrs=3,
                faculty="IT",
                department="Software Engineering",
                is_active=True,
            ),
            Course(
                course_no="240101",
                title="Other Faculty Course",
                cr_hrs=3,
                faculty="Other",
                department="General",
                is_active=False,
            ),
        ]
    )
    db_session.commit()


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
                "course_no": "140101",
                "title": "Software Design",
                "cr_hrs": add_credits,
                "section": "A",
            }
        )
    if drop_credits:
        entries.append(
            {
                "action": "drop",
                "course_no": "440101",
                "title": "Capstone",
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
        "student_signature": "student-signature",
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


def change_major_payload(*, from_faculty: str = "IT", to_faculty: str = "Engineering") -> dict:
    return {
        "form_type": "change_major",
        "semester": "fall",
        "academic_year": "2025-2026",
        "from_faculty": from_faculty,
        "from_major": "Software Engineering",
        "to_faculty": to_faculty,
        "to_major": "Computer Engineering",
        "student_signature": "student-signature",
    }


def incomplete_payload(submitted_at: str = "2026-07-01T10:00:00+00:00", course_no: str = "440101") -> dict:
    return {
        "form_type": "incomplete_grade",
        "semester": "spring",
        "academic_year": "2025-2026",
        "course_no": course_no,
        "course_title": "Capstone",
        "section": "A",
        "reason": "Medical emergency",
        "student_signature": "student-signature",
        "submitted_at": submitted_at,
        "attachments": [
            {
                "filename": "medical.pdf",
                "path": "/uploads/medical.pdf",
                "content_type": "application/pdf",
                "size": 100,
            }
        ],
    }


def create_request(client: TestClient, token: str, payload: dict) -> int:
    response = client.post("/requests", json=payload, headers=auth(token))
    assert response.status_code == 200, response.text
    return response.json()["id"]


def decide(client: TestClient, token: str, request_id: int, decision: str = "approved", **extra: object) -> dict:
    payload = {"decision": decision, "comment": "ok", "signature": "approver-signature", **extra}
    response = client.patch(f"/requests/{request_id}/decision", json=payload, headers=auth(token))
    assert response.status_code == 200, response.text
    return response.json()


def test_add_drop_dean_skipped_when_total_is_at_least_12(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    request_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(student_token)).json()

    assert detail["status"] == "submitted"
    assert detail["details"]["total_credits_after"] == 15
    assert detail["details"]["requires_dean_approval"] is False
    assert [(approval["approver_role"], approval["step_key"]) for approval in detail["approvals"]] == [
        ("advisor", "advisor")
    ]


def test_add_drop_dean_required_below_12_and_ordered_after_advisor(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    advisor_token = login(client, "advisor@aum.local")
    dean_token = login(client, "ITdean@aum.local")
    request_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=0, drop_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(student_token)).json()
    assert detail["details"]["total_credits_after"] == 9
    assert detail["details"]["requires_dean_approval"] is True
    assert [(approval["approver_role"], approval["faculty"]) for approval in detail["approvals"]] == [
        ("advisor", None),
        ("dean", "IT"),
    ]

    first = decide(client, advisor_token, request_id)
    second = decide(client, dean_token, request_id)

    assert first["status"] == "under_review"
    assert second["status"] == "approved"


def test_add_drop_above_18_skips_dean_under_new_rule(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    request_id = create_request(client, student_token, add_drop_payload(current_credits=18, add_credits=3))

    detail = client.get(f"/requests/{request_id}", headers=auth(student_token)).json()

    assert detail["details"]["total_credits_after"] == 21
    assert detail["details"]["requires_dean_approval"] is False
    assert len(detail["approvals"]) == 1


def test_add_drop_two_step_recording(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    advisor_token = login(client, "advisor@aum.local")
    registrar_token = login(client, "registrar@aum.local")
    request_id = create_request(client, student_token, add_drop_payload())
    decide(client, advisor_token, request_id)

    enter = client.patch(
        f"/requests/{request_id}/record/enter",
        json={"entered_by_name": "Registrar User", "signature": "entered-signature"},
        headers=auth(registrar_token),
    )
    confirm = client.patch(
        f"/requests/{request_id}/record/confirm",
        json={"confirmed_by_name": "Registrar User", "signature": "confirmed-signature"},
        headers=auth(registrar_token),
    )

    assert enter.status_code == 200
    assert enter.json()["status"] == "approved"
    assert confirm.status_code == 200
    assert confirm.json()["status"] == "recorded"


def test_change_major_routes_to_current_and_new_deans(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    it_dean_token = login(client, "ITdean@aum.local")
    eng_dean_token = login(client, "ENGdean@aum.local")
    request_id = create_request(client, student_token, change_major_payload())

    detail = client.get(f"/requests/{request_id}", headers=auth(student_token)).json()
    assert [(approval["step_key"], approval["faculty"]) for approval in detail["approvals"]] == [
        ("current_major_dean", "IT"),
        ("new_major_dean", "Engineering"),
    ]

    first = decide(client, it_dean_token, request_id)
    second = decide(client, eng_dean_token, request_id)

    assert first["status"] == "under_review"
    assert second["status"] == "approved"


def test_change_major_same_dean_collapses_to_one_approval(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    request_id = create_request(client, student_token, change_major_payload(from_faculty="IT", to_faculty="IT"))

    detail = client.get(f"/requests/{request_id}", headers=auth(student_token)).json()

    assert [(approval["step_key"], approval["faculty"]) for approval in detail["approvals"]] == [
        ("current_major_dean", "IT")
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


def test_change_major_student_cannot_submit_academic_info(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    payload = change_major_payload()
    payload["cumulative_avg"] = "90.00"

    response = client.post("/requests", json=payload, headers=auth(token))

    assert response.status_code == 422


def test_change_major_registrar_fills_academic_info(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    it_dean_token = login(client, "ITdean@aum.local")
    eng_dean_token = login(client, "ENGdean@aum.local")
    registrar_token = login(client, "registrar@aum.local")
    request_id = create_request(client, student_token, change_major_payload())
    decide(client, it_dean_token, request_id)
    decide(client, eng_dean_token, request_id)

    response = client.patch(
        f"/requests/{request_id}/record/enter",
        json={
            "entered_by_name": "Registrar User",
            "signature": "entered-signature",
            "cumulative_avg": "83.50",
            "high_school_avg": "91.00",
            "high_school_stream": "Scientific",
            "year_obtained": 2021,
            "total_passed_credits": 70,
        },
        headers=auth(registrar_token),
    )
    detail = client.get(f"/requests/{request_id}", headers=auth(registrar_token)).json()

    assert response.status_code == 200
    assert detail["details"]["cumulative_avg"] == "83.50"
    assert detail["details"]["total_passed_credits"] == 70


def test_incomplete_grade_accepted_before_deadline_and_rejected_after(client: TestClient) -> None:
    token = login(client, "student@aum.local")

    accepted = client.post("/requests", json=incomplete_payload("2026-07-01T10:00:00+00:00"), headers=auth(token))
    rejected = client.post("/requests", json=incomplete_payload("2026-07-20T10:00:00+00:00"), headers=auth(token))

    assert accepted.status_code == 200
    assert rejected.status_code == 400
    assert "deadline" in rejected.json()["detail"]


def test_incomplete_grade_student_cannot_submit_marks_or_makeup(client: TestClient) -> None:
    token = login(client, "student@aum.local")
    payload = incomplete_payload()
    payload["midterm"] = "20.00"
    payload["makeup_exam_datetime"] = "2026-07-10T09:00:00+00:00"

    response = client.post("/requests", json=payload, headers=auth(token))

    assert response.status_code == 422


def test_incomplete_grade_dean_blocked_until_instructor_marks_then_approves_with_makeup(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    instructor_token = login(client, "instructor@aum.local")
    dean_token = login(client, "ITdean@aum.local")
    request_id = create_request(client, student_token, incomplete_payload())

    blocked = client.patch(
        f"/requests/{request_id}/decision",
        json={"decision": "approved", "comment": "ok", "signature": "dean-signature"},
        headers=auth(dean_token),
    )
    marks = client.patch(
        f"/requests/{request_id}/marks",
        json={"midterm": "20.00", "participation": "10.00", "project": "25.00"},
        headers=auth(instructor_token),
    )
    approved = decide(
        client,
        dean_token,
        request_id,
        makeup_exam_datetime="2026-07-10T09:00:00+00:00",
    )

    assert blocked.status_code == 400
    assert "Instructor marks" in blocked.json()["detail"]
    assert marks.status_code == 200
    assert marks.json()["status"] == "under_review"
    assert marks.json()["details"]["instructor_marks_entered"] is True
    instructor_queue = client.get("/requests", headers=auth(instructor_token)).json()
    assert all(item["id"] != request_id for item in instructor_queue)
    assert approved["status"] == "approved"


def test_incomplete_grade_routes_to_student_faculty_dean_with_attachments(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    it_dean_token = login(client, "ITdean@aum.local")
    eng_dean_token = login(client, "ENGdean@aum.local")
    request_id = create_request(client, student_token, incomplete_payload(course_no="140101"))

    it_dean_response = client.get(f"/requests/{request_id}", headers=auth(it_dean_token))
    eng_dean_response = client.get(f"/requests/{request_id}", headers=auth(eng_dean_token))

    assert it_dean_response.status_code == 200
    body = it_dean_response.json()
    assert body["student"]["faculty"] == "IT"
    assert body["approvals"][0]["faculty"] == "IT"
    assert body["approvals"][0]["step_key"] == "student_faculty_dean"
    assert body["attachments"][0]["filename"] == "medical.pdf"
    assert eng_dean_response.status_code == 403


def test_uploaded_incomplete_grade_attachment_can_be_viewed_by_instructor_and_student_faculty_dean(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    instructor_token = login(client, "instructor@aum.local")
    dean_token = login(client, "ITdean@aum.local")
    payload = incomplete_payload()
    payload["attachments"] = []
    request_id = create_request(client, student_token, payload)

    upload = client.post(
        f"/requests/{request_id}/attachments",
        files=[("files", ("medical.pdf", b"%PDF-1.4 test", "application/pdf"))],
        headers=auth(student_token),
    )
    path = upload.json()["attachments"][0]["path"]
    instructor_view = client.get(path, headers=auth(instructor_token))
    dean_view = client.get(path, headers=auth(dean_token))

    assert upload.status_code == 200
    assert path == f"/requests/{request_id}/attachments/{upload.json()['attachments'][0]['id']}/view"
    assert instructor_view.status_code == 200
    assert instructor_view.content == b"%PDF-1.4 test"
    assert dean_view.status_code == 200


def test_decision_reject_sets_rejected(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    advisor_token = login(client, "advisor@aum.local")
    request_id = create_request(client, student_token, add_drop_payload())

    rejected = decide(client, advisor_token, request_id, decision="rejected")

    assert rejected["status"] == "rejected"


def test_rbac_student_cannot_approve_advisor_cannot_record_and_registrar_cannot_enter_marks(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    advisor_token = login(client, "advisor@aum.local")
    registrar_token = login(client, "registrar@aum.local")
    request_id = create_request(client, student_token, add_drop_payload())

    student_approve = client.patch(
        f"/requests/{request_id}/decision",
        json={"decision": "approved", "comment": "no", "signature": "student-signature"},
        headers=auth(student_token),
    )
    advisor_record = client.patch(
        f"/requests/{request_id}/record/enter",
        json={"entered_by_name": "Advisor User", "signature": "advisor-signature"},
        headers=auth(advisor_token),
    )
    registrar_marks = client.patch(
        f"/requests/{request_id}/marks",
        json={"midterm": "20.00", "participation": "10.00", "project": "25.00"},
        headers=auth(registrar_token),
    )

    assert student_approve.status_code == 403
    assert advisor_record.status_code == 403
    assert registrar_marks.status_code == 403


def test_approver_in_chain_sees_full_detail_with_student_info(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    advisor_token = login(client, "advisor@aum.local")
    request_id = create_request(client, student_token, add_drop_payload())

    response = client.get(f"/requests/{request_id}", headers=auth(advisor_token))

    assert response.status_code == 200
    body = response.json()
    assert body["student"] == {
        "univ_id": "20210001",
        "full_name": "Student User",
        "faculty": "IT",
        "major": "Software Engineering",
        "mobile": "0790000000",
    }
    assert body["details"]["total_credits_after"] == 15
    assert body["course_entries"][0]["course_no"] == "140101"
    assert body["approvals"][0]["approver_role"] == "advisor"


def test_owning_student_sees_own_request_full_detail(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    request_id = create_request(client, student_token, change_major_payload())

    response = client.get(f"/requests/{request_id}", headers=auth(student_token))

    assert response.status_code == 200
    body = response.json()
    assert body["student"]["univ_id"] == "20210001"
    assert body["student"]["full_name"] == "Student User"
    assert body["details"]["from_faculty"] == "IT"
    assert body["details"]["to_faculty"] == "Engineering"
    assert [approval["faculty"] for approval in body["approvals"]] == ["IT", "Engineering"]


def test_student_cannot_fetch_another_students_request(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    other_student_token = login(client, "special@aum.local")
    request_id = create_request(client, student_token, add_drop_payload())

    response = client.get(f"/requests/{request_id}", headers=auth(other_student_token))

    assert response.status_code == 403


def test_registrar_can_view_any_request_full_detail(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    registrar_token = login(client, "registrar@aum.local")
    request_id = create_request(client, student_token, incomplete_payload())

    response = client.get(f"/requests/{request_id}", headers=auth(registrar_token))

    assert response.status_code == 200
    body = response.json()
    assert body["student"]["univ_id"] == "20210001"
    assert body["details"]["course_no"] == "440101"
    assert body["attachments"][0]["filename"] == "medical.pdf"


def test_unrouted_dean_cannot_view_request_detail(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    eng_dean_token = login(client, "ENGdean@aum.local")
    request_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=0, drop_credits=3))

    response = client.get(f"/requests/{request_id}", headers=auth(eng_dean_token))

    assert response.status_code == 403


def test_registrar_history_search_returns_student_history_newest_first_with_recorded_marker(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    advisor_token = login(client, "advisor@aum.local")
    registrar_token = login(client, "registrar@aum.local")
    first_id = create_request(client, student_token, add_drop_payload())
    second_id = create_request(client, student_token, add_drop_payload(current_credits=12, add_credits=0, drop_credits=3))
    decide(client, advisor_token, first_id)
    enter = client.patch(
        f"/requests/{first_id}/record/enter",
        json={"entered_by_name": "Registrar User", "signature": "entered-signature"},
        headers=auth(registrar_token),
    )
    confirm = client.patch(
        f"/requests/{first_id}/record/confirm",
        json={"confirmed_by_name": "Registrar User", "signature": "confirmed-signature"},
        headers=auth(registrar_token),
    )

    response = client.get("/requests/history?univ_id=20210001", headers=auth(registrar_token))
    missing = client.get("/requests/history?univ_id=NO-SUCH-ID", headers=auth(registrar_token))

    assert enter.status_code == 200
    assert confirm.status_code == 200
    assert response.status_code == 200
    body = response.json()
    assert [item["id"] for item in body] == [second_id, first_id]
    assert body[0]["status"] == "submitted"
    assert body[0]["is_recorded"] is False
    assert body[0]["recorded_at"] is None
    assert body[1]["status"] == "recorded"
    assert body[1]["is_recorded"] is True
    assert body[1]["recorded_at"] is not None
    assert body[1]["submitted_at"] is not None
    assert missing.status_code == 200
    assert missing.json() == []


def test_non_registrar_roles_get_403_on_history_endpoint(client: TestClient) -> None:
    student_token = login(client, "student@aum.local")
    advisor_token = login(client, "advisor@aum.local")

    student_response = client.get("/requests/history?univ_id=20210001", headers=auth(student_token))
    advisor_response = client.get("/requests/history?univ_id=20210001", headers=auth(advisor_token))

    assert student_response.status_code == 403
    assert advisor_response.status_code == 403

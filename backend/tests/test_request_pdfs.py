import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.course import Course


@pytest.fixture(autouse=True)
def seed_pdf_courses(db_session: Session) -> None:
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
        ]
    )
    db_session.commit()


def login(client: TestClient, email: str) -> str:
    response = client.post("/auth/login", json={"email": email, "password": "Pass123!"})
    assert response.status_code == 200
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def add_drop_payload() -> dict:
    return {
        "form_type": "add_drop",
        "semester": "fall",
        "academic_year": "2025-2026",
        "current_credits": 12,
        "is_visitor": False,
        "student_signature": "student-signature",
        "course_entries": [
            {
                "action": "add",
                "course_no": "140101",
                "title": "Software Design",
                "cr_hrs": 3,
                "section": "A",
            }
        ],
    }


def change_major_payload() -> dict:
    return {
        "form_type": "change_major",
        "semester": "fall",
        "academic_year": "2025-2026",
        "from_faculty": "IT",
        "from_major": "Software Engineering",
        "to_faculty": "Engineering",
        "to_major": "Computer Engineering",
        "student_signature": "student-signature",
    }


def incomplete_payload() -> dict:
    return {
        "form_type": "incomplete_grade",
        "semester": "spring",
        "academic_year": "2025-2026",
        "course_no": "440101",
        "course_title": "Capstone",
        "section": "A",
        "reason": "Medical emergency",
        "student_signature": "student-signature",
        "submitted_at": "2026-07-01T10:00:00+00:00",
    }


def create_request(client: TestClient, token: str, payload: dict) -> int:
    response = client.post("/requests", json=payload, headers=auth(token))
    assert response.status_code == 200, response.text
    return response.json()["id"]


def approve(client: TestClient, token: str, request_id: int, **extra: object) -> None:
    payload = {"decision": "approved", "comment": "ok", "signature": "approver-signature", **extra}
    response = client.patch(f"/requests/{request_id}/decision", json=payload, headers=auth(token))
    assert response.status_code == 200, response.text


def assert_pdf_response(response) -> None:
    assert response.status_code == 200, response.text
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF")


def test_pdf_endpoint_returns_pdf_for_approved_add_drop(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    advisor = login(client, "advisor@aum.local")
    request_id = create_request(client, student, add_drop_payload())
    approve(client, advisor, request_id)

    response = client.get(f"/requests/{request_id}/pdf", headers=auth(student))

    assert_pdf_response(response)


def test_pdf_endpoint_returns_pdf_for_approved_change_major(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    it_dean = login(client, "ITdean@aum.local")
    eng_dean = login(client, "ENGdean@aum.local")
    request_id = create_request(client, student, change_major_payload())
    approve(client, it_dean, request_id)
    approve(client, eng_dean, request_id)

    response = client.get(f"/requests/{request_id}/pdf", headers=auth(student))

    assert_pdf_response(response)


def test_pdf_endpoint_returns_pdf_for_approved_incomplete_grade(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    instructor = login(client, "instructor@aum.local")
    dean = login(client, "ITdean@aum.local")
    request_id = create_request(client, student, incomplete_payload())
    marks = client.patch(
        f"/requests/{request_id}/marks",
        json={"midterm": "20.00", "participation": "10.00", "project": "25.00"},
        headers=auth(instructor),
    )
    assert marks.status_code == 200
    approve(client, dean, request_id, makeup_exam_datetime="2026-07-10T09:00:00+00:00")

    response = client.get(f"/requests/{request_id}/pdf", headers=auth(student))

    assert_pdf_response(response)


def test_pdf_endpoint_rejects_before_approval(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    request_id = create_request(client, student, add_drop_payload())

    response = client.get(f"/requests/{request_id}/pdf", headers=auth(student))

    assert response.status_code == 400
    assert "PDF generation is available only after" in response.json()["detail"]


def test_pdf_rbac_owner_acted_approver_and_registrar_allowed_unrelated_student_forbidden(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    unrelated_student = login(client, "special@aum.local")
    advisor = login(client, "advisor@aum.local")
    registrar = login(client, "registrar@aum.local")
    request_id = create_request(client, student, add_drop_payload())
    approve(client, advisor, request_id)

    owner_response = client.get(f"/requests/{request_id}/pdf", headers=auth(student))
    approver_response = client.get(f"/requests/{request_id}/pdf", headers=auth(advisor))
    registrar_response = client.get(f"/requests/{request_id}/pdf", headers=auth(registrar))
    unrelated_response = client.get(f"/requests/{request_id}/pdf", headers=auth(unrelated_student))

    assert_pdf_response(owner_response)
    assert_pdf_response(approver_response)
    assert registrar_response.status_code == 409
    assert "recorded" in registrar_response.json()["detail"]
    assert unrelated_response.status_code == 403


def test_registrar_pdf_fetch_rejected_until_recorded_then_succeeds(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    advisor = login(client, "advisor@aum.local")
    registrar = login(client, "registrar@aum.local")
    request_id = create_request(client, student, add_drop_payload())
    approve(client, advisor, request_id)

    before_recorded = client.get(f"/requests/{request_id}/pdf", headers=auth(registrar))
    enter = client.patch(
        f"/requests/{request_id}/record/enter",
        json={"entered_by_name": "Registrar User", "signature": "entered-signature"},
        headers=auth(registrar),
    )
    confirm = client.patch(
        f"/requests/{request_id}/record/confirm",
        json={"confirmed_by_name": "Registrar User", "signature": "confirmed-signature"},
        headers=auth(registrar),
    )
    after_recorded = client.get(f"/requests/{request_id}/pdf", headers=auth(registrar))

    assert before_recorded.status_code == 409
    assert "PDF available only after the request is recorded" in before_recorded.json()["detail"]
    assert enter.status_code == 200
    assert confirm.status_code == 200
    assert_pdf_response(after_recorded)

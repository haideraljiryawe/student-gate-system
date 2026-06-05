import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.course import Course


@pytest.fixture(autouse=True)
def seed_notification_courses(db_session: Session) -> None:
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


def notifications(client: TestClient, token: str, unread_only: bool = False) -> dict:
    response = client.get(f"/notifications?unread_only={str(unread_only).lower()}", headers=auth(token))
    assert response.status_code == 200, response.text
    return response.json()


def notification_types(client: TestClient, token: str) -> list[str]:
    return [item["type"] for item in notifications(client, token)["items"]]


def test_submitting_add_drop_notifies_student_and_advisor(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    advisor = login(client, "advisor@aum.local")

    request_id = create_request(client, student, add_drop_payload())

    student_items = notifications(client, student)["items"]
    advisor_items = notifications(client, advisor)["items"]
    assert student_items[0]["type"] == "request_submitted"
    assert student_items[0]["request_id"] == request_id
    assert advisor_items[0]["type"] == "approval_requested"
    assert advisor_items[0]["request_id"] == request_id


def test_submitting_change_major_notifies_current_major_dean(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    it_dean = login(client, "ITdean@aum.local")
    eng_dean = login(client, "ENGdean@aum.local")

    request_id = create_request(client, student, change_major_payload())

    assert notifications(client, it_dean)["items"][0]["request_id"] == request_id
    assert notifications(client, it_dean)["items"][0]["type"] == "approval_requested"
    assert notifications(client, eng_dean)["items"] == []


def test_submitting_incomplete_grade_notifies_instructor_and_student(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    instructor = login(client, "instructor@aum.local")
    dean = login(client, "ITdean@aum.local")

    request_id = create_request(client, student, incomplete_payload())

    assert notifications(client, instructor)["items"][0]["type"] == "marks_requested"
    assert notifications(client, instructor)["items"][0]["request_id"] == request_id
    assert notifications(client, student)["items"][0]["type"] == "request_submitted"
    assert notifications(client, dean)["items"] == []


def test_marks_entered_notifies_dean_and_student(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    instructor = login(client, "instructor@aum.local")
    dean = login(client, "ITdean@aum.local")
    request_id = create_request(client, student, incomplete_payload())

    response = client.patch(
        f"/requests/{request_id}/marks",
        json={"midterm": "20.00", "participation": "10.00", "project": "25.00"},
        headers=auth(instructor),
    )

    assert response.status_code == 200
    assert "marks_entered" in notification_types(client, student)
    assert notifications(client, dean)["items"][0]["type"] == "approval_requested"


def test_decision_notifies_student_next_approver_and_registrar_when_fully_approved(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    it_dean = login(client, "ITdean@aum.local")
    eng_dean = login(client, "ENGdean@aum.local")
    registrar = login(client, "registrar@aum.local")
    request_id = create_request(client, student, change_major_payload())

    approve(client, it_dean, request_id)

    assert "request_approved" in notification_types(client, student)
    assert notifications(client, eng_dean)["items"][0]["type"] == "approval_requested"

    approve(client, eng_dean, request_id)

    assert "request_fully_approved" in notification_types(client, student)
    registrar_items = notifications(client, registrar)["items"]
    assert registrar_items[0]["type"] == "ready_to_record"
    assert registrar_items[0]["request_id"] == request_id


def test_recording_after_confirm_notifies_student_with_request_id(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    advisor = login(client, "advisor@aum.local")
    registrar = login(client, "registrar@aum.local")
    request_id = create_request(client, student, add_drop_payload())
    approve(client, advisor, request_id)
    enter = client.patch(
        f"/requests/{request_id}/record/enter",
        json={"entered_by_name": "Registrar User", "signature": "entered-signature"},
        headers=auth(registrar),
    )
    assert enter.status_code == 200

    confirm = client.patch(
        f"/requests/{request_id}/record/confirm",
        json={"confirmed_by_name": "Registrar User", "signature": "confirmed-signature"},
        headers=auth(registrar),
    )

    assert confirm.status_code == 200
    student_items = notifications(client, student)["items"]
    assert student_items[0]["type"] == "request_recorded"
    assert student_items[0]["request_id"] == request_id


def test_notification_list_unread_mark_read_read_all_and_user_isolation(client: TestClient) -> None:
    student = login(client, "student@aum.local")
    special = login(client, "special@aum.local")
    advisor = login(client, "advisor@aum.local")
    request_id = create_request(client, student, add_drop_payload())
    approve(client, advisor, request_id)

    student_list = notifications(client, student)
    special_list = notifications(client, special)
    assert student_list["unread_count"] == 3
    assert all(item["request_id"] == request_id for item in student_list["items"])
    assert special_list["unread_count"] == 0
    assert special_list["items"] == []

    notification_id = student_list["items"][0]["id"]
    forbidden = client.patch(f"/notifications/{notification_id}/read", headers=auth(special))
    assert forbidden.status_code == 403

    marked = client.patch(f"/notifications/{notification_id}/read", headers=auth(student))
    assert marked.status_code == 200
    assert marked.json()["is_read"] is True
    assert notifications(client, student)["unread_count"] == 2

    read_all = client.patch("/notifications/read-all", headers=auth(student))
    assert read_all.status_code == 200
    assert read_all.json()["unread_count"] == 0
    assert notifications(client, student, unread_only=True)["items"] == []

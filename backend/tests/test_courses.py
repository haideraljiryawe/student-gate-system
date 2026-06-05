from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.course import Course


def login(client: TestClient) -> str:
    response = client.post("/auth/login", json={"email": "student@aum.local", "password": "Pass123!"})
    assert response.status_code == 200
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def seed_courses(db_session: Session) -> None:
    db_session.add_all(
        [
            Course(
                course_no="SE301",
                title="Software Design",
                cr_hrs=3,
                faculty="Engineering",
                department="Software Engineering",
                prerequisites="SE201",
                description="Design principles and patterns.",
                is_active=True,
            ),
            Course(
                course_no="SE302",
                title="Databases",
                cr_hrs=3,
                faculty="Engineering",
                department="Software Engineering",
                prerequisites="SE201",
                description="Relational database design.",
                is_active=True,
            ),
            Course(
                course_no="BUS210",
                title="Business Analytics",
                cr_hrs=3,
                faculty="Other",
                department="Management",
                prerequisites=None,
                description="Analytics for decision making.",
                is_active=False,
            ),
            Course(
                course_no="SE401",
                title="Capstone Project",
                cr_hrs=4,
                faculty="Engineering",
                department="Software Engineering",
                prerequisites="SE301, SE302",
                description="Final software engineering project.",
                is_active=True,
            ),
        ]
    )
    db_session.commit()


def test_search_by_partial_title(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    response = client.get("/courses?q=design", headers=auth(token))

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["course_no"] == "SE301"


def test_search_by_partial_course_no(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    response = client.get("/courses?q=SE3", headers=auth(token))

    assert response.status_code == 200
    assert [item["course_no"] for item in response.json()["items"]] == ["SE301", "SE302"]


def test_filter_by_faculty(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    response = client.get("/courses?faculty=Other&include_inactive=true", headers=auth(token))

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["course_no"] == "BUS210"


def test_pagination(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    first_page = client.get("/courses?page=1&page_size=2", headers=auth(token)).json()
    second_page = client.get("/courses?page=2&page_size=2", headers=auth(token)).json()

    assert first_page["total"] == 3
    assert first_page["page"] == 1
    assert len(first_page["items"]) == 2
    assert second_page["page"] == 2
    assert len(second_page["items"]) == 1
    assert first_page["items"][0]["course_no"] == "SE301"


def test_courses_hide_inactive_by_default(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    response = client.get("/courses?q=business", headers=auth(token))

    assert response.status_code == 200
    assert response.json()["total"] == 0


def test_courses_include_inactive_when_requested(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    response = client.get("/courses?q=business&include_inactive=true", headers=auth(token))

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["is_active"] is False


def test_unknown_course_no_returns_404(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    response = client.get("/courses/NOPE999", headers=auth(token))

    assert response.status_code == 404


def test_get_course_detail(client: TestClient, db_session: Session) -> None:
    seed_courses(db_session)
    token = login(client)

    response = client.get("/courses/SE301", headers=auth(token))

    assert response.status_code == 200
    body = response.json()
    assert body["title"] == "Software Design"
    assert body["cr_hrs"] == 3
    assert body["faculty"] == "Engineering"

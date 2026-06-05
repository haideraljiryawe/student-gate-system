from typing import Annotated

from fastapi import Depends
from fastapi.testclient import TestClient

from app.api.deps import require_role
from app.main import app
from app.models.enums import UserRole
from app.models.user import User


@app.get("/test/advisor-only", include_in_schema=False)
def advisor_only(_: Annotated[User, Depends(require_role(UserRole.ADVISOR))]) -> dict[str, bool]:
    return {"ok": True}


def login(client: TestClient, email: str, password: str) -> str:
    response = client.post("/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()["access_token"]


def test_successful_login_returns_token(client: TestClient) -> None:
    response = client.post(
        "/auth/login",
        json={"email": "student@aum.local", "password": "Pass123!"},
    )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["access_token"]


def test_wrong_password_returns_401(client: TestClient) -> None:
    response = client.post(
        "/auth/login",
        json={"email": "student@aum.local", "password": "wrong"},
    )

    assert response.status_code == 401


def test_users_me_without_token_returns_401(client: TestClient) -> None:
    response = client.get("/users/me")

    assert response.status_code == 401


def test_users_me_with_valid_token_returns_profile(client: TestClient) -> None:
    token = login(client, "student@aum.local", "Pass123!")

    response = client.get("/users/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == "student@aum.local"
    assert body["role"] == "student"
    assert body["student"] == {
        "univ_id": "20210001",
        "faculty": "IT",
        "major": "Software Engineering",
        "mobile": "0790000000",
    }


def test_require_role_rejects_wrong_role_and_allows_correct_role(client: TestClient) -> None:
    student_token = login(client, "student@aum.local", "Pass123!")
    advisor_token = login(client, "advisor@aum.local", "Pass123!")

    rejected = client.get(
        "/test/advisor-only",
        headers={"Authorization": f"Bearer {student_token}"},
    )
    allowed = client.get(
        "/test/advisor-only",
        headers={"Authorization": f"Bearer {advisor_token}"},
    )

    assert rejected.status_code == 403
    assert allowed.status_code == 200
    assert allowed.json() == {"ok": True}

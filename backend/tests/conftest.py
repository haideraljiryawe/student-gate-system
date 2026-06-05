import os
from collections.abc import Generator

os.environ["DATABASE_URL"] = "sqlite+pysqlite:///:memory:"
os.environ["JWT_SECRET"] = "test-secret"
os.environ["JWT_EXPIRE_MINUTES"] = "60"
os.environ["INCOMPLETE_GRADE_DEADLINE"] = "auto"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models
from app.core.security import hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models.enums import UserRole
from app.models.student import Student
from app.models.user import User

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db() -> Generator[Session, None, None]:
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def reset_database() -> Generator[None, None, None]:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        student_user = User(
            name="Student User",
            email="student@aum.local",
            password_hash=hash_password("Pass123!"),
            role=UserRole.STUDENT,
        )
        special_user = User(
            name="Special Study User",
            email="special@aum.local",
            password_hash=hash_password("Pass123!"),
            role=UserRole.STUDENT,
        )
        reviewer_user = User(
            name="Reviewer User",
            email="reviewer@aum.local",
            password_hash=hash_password("Pass123!"),
            role=UserRole.REVIEWER,
        )
        officer_user = User(
            name="Officer User",
            email="officer@aum.local",
            password_hash=hash_password("Pass123!"),
            role=UserRole.OFFICER,
        )
        db.add_all([student_user, special_user, reviewer_user, officer_user])
        db.flush()
        db.add_all(
            [
                Student(
                    user_id=student_user.id,
                    univ_id="20210001",
                    faculty="Engineering",
                    major="Software Engineering",
                    mobile="0790000000",
                    is_special_study=False,
                ),
                Student(
                    user_id=special_user.id,
                    univ_id="20210002",
                    faculty="Engineering",
                    major="Software Engineering",
                    mobile="0790000001",
                    is_special_study=True,
                ),
            ]
        )
        db.commit()
    finally:
        db.close()

    yield


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

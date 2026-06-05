from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.enums import UserRole
from app.models.student import Student
from app.models.user import User

DEFAULT_PASSWORD = "Pass123!"


def get_or_create_user(
    db: Session,
    *,
    name: str,
    email: str,
    role: UserRole,
) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user is not None:
        return user

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(DEFAULT_PASSWORD),
        role=role,
    )
    db.add(user)
    db.flush()
    return user


def seed() -> None:
    db = SessionLocal()
    try:
        student_user = get_or_create_user(
            db,
            name="Student User",
            email="student@aum.local",
            role=UserRole.STUDENT,
        )
        get_or_create_user(
            db,
            name="Reviewer User",
            email="reviewer@aum.local",
            role=UserRole.REVIEWER,
        )
        get_or_create_user(
            db,
            name="Officer User",
            email="officer@aum.local",
            role=UserRole.OFFICER,
        )

        student = db.scalar(select(Student).where(Student.user_id == student_user.id))
        if student is None:
            db.add(
                Student(
                    user_id=student_user.id,
                    univ_id="20210001",
                    faculty="Engineering",
                    major="Software Engineering",
                    mobile="0790000000",
                    is_special_study=False,
                )
            )

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    seed()

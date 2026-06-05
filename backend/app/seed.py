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
    faculty: str | None = None,
) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(
            name=name,
            email=email,
            password_hash=hash_password(DEFAULT_PASSWORD),
            role=role,
            faculty=faculty,
        )
        db.add(user)
        db.flush()
    else:
        user.name = name
        user.role = role
        user.faculty = faculty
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
            name="Advisor User",
            email="advisor@aum.local",
            role=UserRole.ADVISOR,
        )
        get_or_create_user(
            db,
            name="Instructor User",
            email="instructor@aum.local",
            role=UserRole.INSTRUCTOR,
        )
        get_or_create_user(
            db,
            name="IT Dean",
            email="ITdean@aum.local",
            role=UserRole.DEAN,
            faculty="IT",
        )
        get_or_create_user(
            db,
            name="Engineering Dean",
            email="ENGdean@aum.local",
            role=UserRole.DEAN,
            faculty="Engineering",
        )
        get_or_create_user(
            db,
            name="Registrar User",
            email="registrar@aum.local",
            role=UserRole.REGISTRAR,
        )

        student = db.scalar(select(Student).where(Student.user_id == student_user.id))
        if student is None:
            db.add(
                Student(
                    user_id=student_user.id,
                    univ_id="20210001",
                    faculty="IT",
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

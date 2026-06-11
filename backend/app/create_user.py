import json
import sys

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.enums import UserRole
from app.models.student import Student
from app.models.user import User


def create_or_update_user() -> None:
    data = json.loads(sys.stdin.read())

    role_value = data["role"].strip().lower()
    try:
        role = UserRole(role_value)
    except ValueError:
        valid = ", ".join(item.value for item in UserRole)
        raise SystemExit(f"Invalid role '{role_value}'. Use one of: {valid}") from None

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == data["email"]))
        created = user is None
        faculty = data["dean_faculty"] if role == UserRole.DEAN else None

        if user is None:
            user = User(
                name=data["name"],
                email=data["email"],
                password_hash=hash_password(data["password"]),
                role=role,
                faculty=faculty,
            )
            db.add(user)
            db.flush()
        else:
            user.name = data["name"]
            user.password_hash = hash_password(data["password"])
            user.role = role
            user.faculty = faculty

        if role == UserRole.STUDENT:
            student = db.scalar(select(Student).where(Student.user_id == user.id))
            if student is None:
                student = Student(
                    user_id=user.id,
                    univ_id=data["university_id"],
                    faculty=data["student_faculty"],
                    major=data["student_major"],
                )
                db.add(student)
            student.univ_id = data["university_id"]
            student.faculty = data["student_faculty"]
            student.major = data["student_major"]
            student.mobile = data["student_mobile"] or None
            student.is_special_study = bool(data["is_special_study"])
        elif user.student is not None:
            db.delete(user.student)

        db.commit()
        action = "Created" if created else "Updated"
        print(f"{action} {role.value} user: {user.name} <{user.email}>")
    finally:
        db.close()


if __name__ == "__main__":
    create_or_update_user()

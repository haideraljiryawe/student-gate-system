from sqlalchemy import case, func, select, update
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.course import Course


def faculty_case():
    is_six_digits = Course.course_no.op("~")(r"^\d{6}$")
    return case(
        (is_six_digits & Course.course_no.startswith("1"), "Engineering"),
        (is_six_digits & Course.course_no.startswith("4"), "IT"),
        else_="Other",
    )


def run_backfill(db: Session) -> None:
    faculty = faculty_case()
    db.execute(
        update(Course).values(
            faculty=faculty,
            is_active=case(
                (faculty.in_(["Engineering", "IT"]), True),
                else_=False,
            ),
        )
    )
    db.commit()


def print_summary(db: Session) -> None:
    rows = db.execute(
        select(
            Course.faculty,
            Course.is_active,
            func.count(Course.id),
        )
        .group_by(Course.faculty, Course.is_active)
        .order_by(Course.faculty, Course.is_active.desc())
    ).all()
    print("faculty,is_active,count")
    for faculty, is_active, count in rows:
        print(f"{faculty},{is_active},{count}")


def main() -> None:
    db = SessionLocal()
    try:
        run_backfill(db)
        print_summary(db)
    finally:
        db.close()


if __name__ == "__main__":
    main()

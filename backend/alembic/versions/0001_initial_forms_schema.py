"""Initial forms schema

Revision ID: 0001_initial_forms_schema
Revises:
Create Date: 2026-06-04 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_forms_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


user_role = postgresql.ENUM("student", "reviewer", "officer", name="user_role", create_type=False)
form_type = postgresql.ENUM(
    "add_drop",
    "change_major",
    "incomplete_grade",
    name="form_type",
    create_type=False,
)
semester = postgresql.ENUM("fall", "spring", "summer", name="semester", create_type=False)
request_status = postgresql.ENUM(
    "draft",
    "submitted",
    "under_review",
    "approved",
    "rejected",
    "recorded",
    name="request_status",
    create_type=False,
)
course_action = postgresql.ENUM("add", "drop", name="course_action", create_type=False)
approval_decision = postgresql.ENUM(
    "pending",
    "approved",
    "rejected",
    name="approval_decision",
    create_type=False,
)


def upgrade() -> None:
    bind = op.get_bind()
    user_role.create(bind, checkfirst=True)
    form_type.create(bind, checkfirst=True)
    semester.create(bind, checkfirst=True)
    request_status.create(bind, checkfirst=True)
    course_action.create(bind, checkfirst=True)
    approval_decision.create(bind, checkfirst=True)

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", user_role, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=False)

    op.create_table(
        "students",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("univ_id", sa.String(length=64), nullable=False),
        sa.Column("faculty", sa.String(length=255), nullable=False),
        sa.Column("major", sa.String(length=255), nullable=False),
        sa.Column("mobile", sa.String(length=64), nullable=True),
        sa.Column("is_special_study", sa.Boolean(), server_default="false", nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("univ_id"),
        sa.UniqueConstraint("user_id"),
    )
    op.create_index(op.f("ix_students_univ_id"), "students", ["univ_id"], unique=False)
    op.create_index(op.f("ix_students_user_id"), "students", ["user_id"], unique=False)

    op.create_table(
        "form_requests",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("form_type", form_type, nullable=False),
        sa.Column("semester", semester, nullable=False),
        sa.Column("academic_year", sa.String(length=16), nullable=False),
        sa.Column("status", request_status, server_default="draft", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_form_requests_student_id"), "form_requests", ["student_id"], unique=False)

    op.create_table(
        "add_drop_details",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.Integer(), nullable=False),
        sa.Column("total_credits_after", sa.Integer(), nullable=False),
        sa.Column("requires_dean_approval", sa.Boolean(), nullable=False),
        sa.Column("is_visitor", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(["request_id"], ["form_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("request_id"),
    )
    op.create_index(op.f("ix_add_drop_details_request_id"), "add_drop_details", ["request_id"], unique=False)

    op.create_table(
        "attachments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.Integer(), nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("path", sa.String(length=1024), nullable=False),
        sa.Column("content_type", sa.String(length=255), nullable=False),
        sa.Column("size", sa.BigInteger(), nullable=False),
        sa.ForeignKeyConstraint(["request_id"], ["form_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_attachments_request_id"), "attachments", ["request_id"], unique=False)

    op.create_table(
        "approvals",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.Integer(), nullable=False),
        sa.Column("approver_role", user_role, nullable=False),
        sa.Column("approver_name", sa.String(length=255), nullable=False),
        sa.Column("decision", approval_decision, server_default="pending", nullable=False),
        sa.Column("comment", sa.Text(), nullable=True),
        sa.Column("signature", sa.Text(), nullable=True),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["request_id"], ["form_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_approvals_request_id"), "approvals", ["request_id"], unique=False)

    op.create_table(
        "audit_log",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.Integer(), nullable=True),
        sa.Column("actor_id", sa.Integer(), nullable=True),
        sa.Column("action", sa.String(length=255), nullable=False),
        sa.Column("timestamp", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["actor_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["request_id"], ["form_requests.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_audit_log_actor_id"), "audit_log", ["actor_id"], unique=False)
    op.create_index(op.f("ix_audit_log_request_id"), "audit_log", ["request_id"], unique=False)

    op.create_table(
        "change_major_details",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.Integer(), nullable=False),
        sa.Column("from_faculty", sa.String(length=255), nullable=False),
        sa.Column("from_major", sa.String(length=255), nullable=False),
        sa.Column("to_faculty", sa.String(length=255), nullable=False),
        sa.Column("to_major", sa.String(length=255), nullable=False),
        sa.Column("cumulative_avg", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("high_school_avg", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("high_school_stream", sa.String(length=255), nullable=True),
        sa.Column("year_obtained", sa.Integer(), nullable=True),
        sa.Column("total_passed_credits", sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(["request_id"], ["form_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("request_id"),
    )
    op.create_index(
        op.f("ix_change_major_details_request_id"),
        "change_major_details",
        ["request_id"],
        unique=False,
    )

    op.create_table(
        "course_entries",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.Integer(), nullable=False),
        sa.Column("action", course_action, nullable=False),
        sa.Column("course_no", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("cr_hrs", sa.Integer(), nullable=False),
        sa.Column("section", sa.String(length=64), nullable=True),
        sa.ForeignKeyConstraint(["request_id"], ["form_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_course_entries_request_id"), "course_entries", ["request_id"], unique=False)

    op.create_table(
        "incomplete_grade_details",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("request_id", sa.Integer(), nullable=False),
        sa.Column("course_no", sa.String(length=64), nullable=False),
        sa.Column("course_title", sa.String(length=255), nullable=False),
        sa.Column("section", sa.String(length=64), nullable=True),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("midterm", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("participation", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("project", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("makeup_exam_datetime", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["request_id"], ["form_requests.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("request_id"),
    )
    op.create_index(
        op.f("ix_incomplete_grade_details_request_id"),
        "incomplete_grade_details",
        ["request_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_incomplete_grade_details_request_id"), table_name="incomplete_grade_details")
    op.drop_table("incomplete_grade_details")
    op.drop_index(op.f("ix_course_entries_request_id"), table_name="course_entries")
    op.drop_table("course_entries")
    op.drop_index(op.f("ix_change_major_details_request_id"), table_name="change_major_details")
    op.drop_table("change_major_details")
    op.drop_index(op.f("ix_audit_log_request_id"), table_name="audit_log")
    op.drop_index(op.f("ix_audit_log_actor_id"), table_name="audit_log")
    op.drop_table("audit_log")
    op.drop_index(op.f("ix_approvals_request_id"), table_name="approvals")
    op.drop_table("approvals")
    op.drop_index(op.f("ix_attachments_request_id"), table_name="attachments")
    op.drop_table("attachments")
    op.drop_index(op.f("ix_add_drop_details_request_id"), table_name="add_drop_details")
    op.drop_table("add_drop_details")
    op.drop_index(op.f("ix_form_requests_student_id"), table_name="form_requests")
    op.drop_table("form_requests")
    op.drop_index(op.f("ix_students_user_id"), table_name="students")
    op.drop_index(op.f("ix_students_univ_id"), table_name="students")
    op.drop_table("students")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")

    bind = op.get_bind()
    approval_decision.drop(bind, checkfirst=True)
    course_action.drop(bind, checkfirst=True)
    request_status.drop(bind, checkfirst=True)
    semester.drop(bind, checkfirst=True)
    form_type.drop(bind, checkfirst=True)
    user_role.drop(bind, checkfirst=True)

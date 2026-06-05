"""Refactor roles and request workflow metadata

Revision ID: 0003_roles_and_workflow_refactor
Revises: 0002_add_courses_catalog
Create Date: 2026-06-05 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_roles_and_workflow_refactor"
down_revision: Union[str, None] = "0002_add_courses_catalog"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        with op.get_context().autocommit_block():
            for value in ("advisor", "instructor", "dean", "registrar"):
                op.execute(f"ALTER TYPE user_role ADD VALUE IF NOT EXISTS '{value}'")

    op.add_column("users", sa.Column("faculty", sa.String(length=255), nullable=True))
    op.add_column("form_requests", sa.Column("entered_by_name", sa.String(length=255), nullable=True))
    op.add_column("form_requests", sa.Column("entered_signature", sa.String(length=255), nullable=True))
    op.add_column("form_requests", sa.Column("entered_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("form_requests", sa.Column("confirmed_by_name", sa.String(length=255), nullable=True))
    op.add_column("form_requests", sa.Column("confirmed_signature", sa.String(length=255), nullable=True))
    op.add_column("form_requests", sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("add_drop_details", sa.Column("student_signature", sa.String(length=255), nullable=True))
    op.add_column("change_major_details", sa.Column("student_signature", sa.String(length=255), nullable=True))
    op.add_column("incomplete_grade_details", sa.Column("student_signature", sa.String(length=255), nullable=True))
    op.add_column(
        "incomplete_grade_details",
        sa.Column("instructor_marks_entered", sa.Boolean(), server_default="false", nullable=False),
    )
    op.add_column(
        "incomplete_grade_details",
        sa.Column("instructor_marks_entered_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "approvals",
        sa.Column("sequence_order", sa.Integer(), server_default="1", nullable=False),
    )
    op.add_column("approvals", sa.Column("step_key", sa.String(length=64), nullable=True))
    op.add_column("approvals", sa.Column("faculty", sa.String(length=255), nullable=True))
    op.create_index(op.f("ix_approvals_step_key"), "approvals", ["step_key"], unique=False)
    op.create_index(op.f("ix_approvals_faculty"), "approvals", ["faculty"], unique=False)

    op.execute("UPDATE users SET role = 'advisor' WHERE role = 'reviewer'")
    op.execute("UPDATE users SET role = 'registrar' WHERE role = 'officer'")
    op.execute("UPDATE approvals SET approver_role = 'advisor' WHERE approver_role = 'reviewer'")


def downgrade() -> None:
    op.execute("UPDATE approvals SET approver_role = 'reviewer' WHERE approver_role IN ('advisor', 'instructor', 'dean')")
    op.execute("UPDATE users SET role = 'reviewer' WHERE role IN ('advisor', 'instructor', 'dean')")
    op.execute("UPDATE users SET role = 'officer' WHERE role = 'registrar'")

    op.drop_index(op.f("ix_approvals_faculty"), table_name="approvals")
    op.drop_index(op.f("ix_approvals_step_key"), table_name="approvals")
    op.drop_column("approvals", "faculty")
    op.drop_column("approvals", "step_key")
    op.drop_column("approvals", "sequence_order")
    op.drop_column("incomplete_grade_details", "instructor_marks_entered_at")
    op.drop_column("incomplete_grade_details", "instructor_marks_entered")
    op.drop_column("incomplete_grade_details", "student_signature")
    op.drop_column("change_major_details", "student_signature")
    op.drop_column("add_drop_details", "student_signature")
    op.drop_column("form_requests", "confirmed_at")
    op.drop_column("form_requests", "confirmed_signature")
    op.drop_column("form_requests", "confirmed_by_name")
    op.drop_column("form_requests", "entered_at")
    op.drop_column("form_requests", "entered_signature")
    op.drop_column("form_requests", "entered_by_name")
    op.drop_column("users", "faculty")

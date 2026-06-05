"""Add courses catalog

Revision ID: 0002_add_courses_catalog
Revises: 0001_initial_forms_schema
Create Date: 2026-06-04 00:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_add_courses_catalog"
down_revision: Union[str, None] = "0001_initial_forms_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("course_no", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("cr_hrs", sa.Integer(), nullable=False),
        sa.Column("faculty", sa.String(length=255), nullable=False),
        sa.Column("department", sa.String(length=255), nullable=False),
        sa.Column("prerequisites", sa.Text(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("course_no"),
    )
    op.create_index(op.f("ix_courses_course_no"), "courses", ["course_no"], unique=False)
    op.create_index(op.f("ix_courses_title"), "courses", ["title"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_courses_title"), table_name="courses")
    op.drop_index(op.f("ix_courses_course_no"), table_name="courses")
    op.drop_table("courses")

from alembic import op
import sqlalchemy as sa

revision = "0001_initial"
down_revision = None


def upgrade():
    op.create_table(
        "users",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(100), nullable=False),
        sa.Column("role", sa.String(8), nullable=False),
        sa.CheckConstraint("role IN ('admin', 'employee')", name="valid_role"),
    )
    op.create_table(
        "tasks",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("project", sa.String(120), nullable=False),
        sa.Column("discipline", sa.String(120), nullable=False),
        sa.Column("sub_discipline", sa.String(120), nullable=False),
        sa.Column("level", sa.String(120), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("start_date", sa.Date, nullable=False),
        sa.Column("end_date", sa.Date, nullable=False),
        sa.Column("actual_completion_date", sa.Date),
        sa.Column("employee_id", sa.Integer, sa.ForeignKey("users.id"), nullable=False),
        sa.CheckConstraint("end_date >= start_date", name="valid_schedule"),
    )
    op.create_index("ix_tasks_employee_id", "tasks", ["employee_id"])


def downgrade():
    op.drop_table("tasks")
    op.drop_table("users")

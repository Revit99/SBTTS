from alembic import op
import sqlalchemy as sa

revision = "0003_completion_session"
down_revision = "0002_task_details"


def upgrade():
    op.add_column("tasks", sa.Column("actual_completion_session", sa.String(9), nullable=True))


def downgrade():
    op.drop_column("tasks", "actual_completion_session")

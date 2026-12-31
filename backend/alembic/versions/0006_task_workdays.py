from alembic import op
import sqlalchemy as sa

revision = "0006_task_workdays"
down_revision = "0005_drawing_numbers"


def upgrade():
    for name in ("planned_workdays", "actual_workdays", "revised_workdays"):
        op.add_column("tasks", sa.Column(name, sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("tasks", "revised_workdays")
    op.drop_column("tasks", "actual_workdays")
    op.drop_column("tasks", "planned_workdays")

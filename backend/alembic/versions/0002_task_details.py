from alembic import op
import sqlalchemy as sa

revision = "0002_task_details"
down_revision = "0001_initial"


def columns():
    return (
        sa.Column("building", sa.String(120)),
        sa.Column("start_session", sa.String(9)),
        sa.Column("end_session", sa.String(9)),
        sa.Column("task_type", sa.String(20)),
        sa.Column("sheet_count", sa.Integer),
        sa.Column("delay_reason", sa.String(60)),
        sa.Column("delay_remark", sa.Text),
    )


def upgrade():
    for column in columns():
        op.add_column("tasks", column)


def downgrade():
    for column in reversed(columns()):
        op.drop_column("tasks", column.name)

from alembic import op
import sqlalchemy as sa

revision = "0004_revised_target"
down_revision = "0003_completion_session"


def upgrade():
    op.add_column("tasks", sa.Column("revised_target_date", sa.Date(), nullable=True))


def downgrade():
    op.drop_column("tasks", "revised_target_date")

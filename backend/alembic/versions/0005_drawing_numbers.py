from alembic import op
import sqlalchemy as sa

revision = "0005_drawing_numbers"
down_revision = "0004_revised_target"


def upgrade():
    op.add_column("tasks", sa.Column("drawing_numbers", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("tasks", "drawing_numbers")

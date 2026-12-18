"""one-time codes instead of link tokens

Revision ID: 1709882f7ec3
Revises: 992e28236afa
Create Date: 2026-12-10 11:05:11.234007

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1709882f7ec3'
down_revision: Union[str, Sequence[str], None] = '992e28236afa'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Emailed links become 6-digit codes: store an HMAC per row (not unique, since short codes
    can repeat across users), count wrong guesses, and drop old link tokens (they can't match)."""
    op.execute("DELETE FROM one_time_tokens")
    op.drop_constraint("one_time_tokens_token_hash_key", "one_time_tokens", type_="unique")
    op.alter_column("one_time_tokens", "token_hash", new_column_name="code_hash")
    op.add_column(
        "one_time_tokens",
        sa.Column("attempts", sa.Integer(), server_default="0", nullable=False),
    )


def downgrade() -> None:
    """Back to link tokens; outstanding codes are dropped (they are not valid link hashes)."""
    op.execute("DELETE FROM one_time_tokens")
    op.drop_column("one_time_tokens", "attempts")
    op.alter_column("one_time_tokens", "code_hash", new_column_name="token_hash")
    op.create_unique_constraint(
        "one_time_tokens_token_hash_key", "one_time_tokens", ["token_hash"]
    )

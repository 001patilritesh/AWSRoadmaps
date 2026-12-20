"""create explored services

Revision ID: 3b7e2a9c41d0
Revises:
Create Date: 2026-12-19 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3b7e2a9c41d0'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('explored_services',
    sa.Column('id', sa.BigInteger(), sa.Identity(always=False), nullable=False),
    sa.Column('owner_id', sa.Uuid(), nullable=False),
    sa.Column('roadmap_id', sa.String(length=64), nullable=False),
    sa.Column('service_id', sa.String(length=64), nullable=False),
    sa.Column('explored_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('owner_id', 'roadmap_id', 'service_id', name='uq_explored_services_owner_roadmap_service')
    )
    op.create_index('ix_explored_services_owner_explored_at', 'explored_services', ['owner_id', 'explored_at'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_explored_services_owner_explored_at', table_name='explored_services')
    op.drop_table('explored_services')

from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.sql import func

from app.db.session import Base


class McpClient(Base):
    """An AI app that registered itself; it can do nothing until a user approves a grant."""
    __tablename__ = "mcp_clients"

    id = Column(String(64), primary_key=True)
    name = Column(String(100), nullable=False)
    redirect_uris = Column(JSON, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class McpGrant(Base):
    __tablename__ = "mcp_grants"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    client_id = Column(String(64), ForeignKey("mcp_clients.id", ondelete="CASCADE"), nullable=False)
    can_write = Column(Integer, nullable=False, default=0)
    # A password change bumps the user's session_version, which also ends these grants.
    session_version = Column(Integer, nullable=False)
    redirect_uri = Column(Text, nullable=False)
    code_challenge = Column(String(128), nullable=False)
    code_hash = Column(String(64), unique=True, nullable=True)
    code_expires = Column(Integer, nullable=True)
    access_hash = Column(String(64), unique=True, nullable=True)
    access_expires = Column(Integer, nullable=True)
    refresh_hash = Column(String(64), unique=True, nullable=True)
    refresh_expires = Column(Integer, nullable=True)
    last_used = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

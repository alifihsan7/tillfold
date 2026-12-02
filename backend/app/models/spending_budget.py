from sqlalchemy import BigInteger, Column, Date, DateTime, ForeignKey, Integer, String, UniqueConstraint, func

from app.db.session import Base


class SpendingBudgetTopUp(Base):
    __tablename__ = "spending_budget_top_ups"
    __table_args__ = (UniqueConstraint("user_id", "request_id"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    account_id = Column(Integer, ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False)
    cycle_start = Column(Date, nullable=False)
    amount = Column(BigInteger, nullable=False)
    request_id = Column(String(36), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

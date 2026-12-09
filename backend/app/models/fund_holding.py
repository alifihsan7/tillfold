from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, func
from app.db.session import Base


class FundHolding(Base):
    """A mutual fund held in one account; its balance follows units × an estimated daily NAB."""
    __tablename__ = "fund_holdings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    account_id = Column(Integer, ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    name = Column(String(120), nullable=False)
    units = Column(Float, nullable=False)
    nav = Column(Float, nullable=False)
    nav_date = Column(Date, nullable=False)
    annual_yield = Column(Float, nullable=False)  # percent a year, e.g. 4.6
    # Ledger rows after this id are deposits or withdrawals made since the units were last entered.
    anchor_tx_id = Column(Integer, ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

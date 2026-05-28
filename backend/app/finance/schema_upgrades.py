from sqlalchemy import inspect, text

from app.database.database import engine
from app.platform.database import platform_engine


TENANT_CURRENCY_TABLES = {
    "payments": "amount",
    "invoices": "total_amount",
    "transactions": "amount",
    "renewals": "payment_amount",
    "conversion_logs": "revenue_generated",
}

PLATFORM_CURRENCY_TABLES = {
    "subscriptions": "monthly_price",
    "subscription_payments": "amount",
    "billing_history": "amount",
    "platform_revenue": "amount",
}


def _add_currency_columns(bind, tables: dict[str, str]) -> None:
    inspector = inspect(bind)
    existing_tables = set(inspector.get_table_names())
    with bind.begin() as conn:
        for table in tables:
            if table not in existing_tables:
                continue
            columns = {column["name"] for column in inspector.get_columns(table)}
            if "currency" not in columns:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN currency VARCHAR(10) DEFAULT 'INR' NOT NULL"))


def apply_currency_schema_upgrades() -> None:
    _add_currency_columns(engine, TENANT_CURRENCY_TABLES)
    _add_currency_columns(platform_engine, PLATFORM_CURRENCY_TABLES)

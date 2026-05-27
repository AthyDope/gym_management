from sqlalchemy import inspect, text

from app.platform.database import platform_engine


DAY12_COLUMNS = {
    "super_admins": [
        ("role", "VARCHAR(30) DEFAULT 'SUPER_ADMIN' NOT NULL"),
        ("permissions", "TEXT DEFAULT 'platform:*' NOT NULL"),
        ("account_status", "VARCHAR(30) DEFAULT 'Active' NOT NULL"),
        ("last_login", "DATETIME"),
        ("reset_token_hash", "VARCHAR(255)"),
        ("reset_token_expiry", "DATETIME"),
    ],
    "gym_owners": [
        ("role", "VARCHAR(30) DEFAULT 'GYM_OWNER' NOT NULL"),
        ("permissions", "TEXT DEFAULT 'gym:*' NOT NULL"),
        ("account_status", "VARCHAR(30) DEFAULT 'Active' NOT NULL"),
        ("last_login", "DATETIME"),
        ("reset_token_hash", "VARCHAR(255)"),
        ("reset_token_expiry", "DATETIME"),
    ],
    "receptionist_accounts": [
        ("role", "VARCHAR(30) DEFAULT 'RECEPTIONIST' NOT NULL"),
        ("permissions", "TEXT DEFAULT 'members:write,attendance:write,payments:write' NOT NULL"),
        ("last_login", "DATETIME"),
        ("reset_token_hash", "VARCHAR(255)"),
        ("reset_token_expiry", "DATETIME"),
    ],
}


def apply_day12_platform_upgrades() -> None:
    inspector = inspect(platform_engine)
    existing_tables = set(inspector.get_table_names())
    with platform_engine.begin() as conn:
        for table_name, columns in DAY12_COLUMNS.items():
            if table_name not in existing_tables:
                continue
            existing_columns = {column["name"] for column in inspector.get_columns(table_name)}
            for column_name, ddl in columns:
                if column_name not in existing_columns:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {ddl}"))


def apply_day13_platform_upgrades() -> None:
    with platform_engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS tenant_config (
                id INTEGER PRIMARY KEY,
                gym_id INTEGER UNIQUE NOT NULL,
                logo VARCHAR(255),
                gym_name VARCHAR(150) NOT NULL,
                invoice_branding TEXT,
                theme_primary VARCHAR(20) DEFAULT '#4F46E5' NOT NULL,
                theme_accent VARCHAR(20) DEFAULT '#10B981' NOT NULL,
                created_at DATETIME,
                updated_at DATETIME,
                FOREIGN KEY(gym_id) REFERENCES gyms (id)
            )
        """))


def apply_day14_subscription_upgrades() -> None:
    inspector = inspect(platform_engine)
    existing_tables = set(inspector.get_table_names())

    with platform_engine.begin() as conn:
        if "subscriptions" in existing_tables:
            existing_columns = {column["name"] for column in inspector.get_columns("subscriptions")}
            if "next_billing_date" not in existing_columns:
                conn.execute(text("ALTER TABLE subscriptions ADD COLUMN next_billing_date DATE"))
            if "updated_at" not in existing_columns:
                conn.execute(text("ALTER TABLE subscriptions ADD COLUMN updated_at DATETIME"))

        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS subscription_payments (
                id INTEGER PRIMARY KEY,
                gym_id INTEGER NOT NULL,
                amount FLOAT NOT NULL,
                payment_method VARCHAR(30) NOT NULL,
                transaction_reference VARCHAR(120),
                payment_status VARCHAR(30) DEFAULT 'Paid' NOT NULL,
                payment_date DATETIME NOT NULL,
                FOREIGN KEY(gym_id) REFERENCES gyms (id)
            )
        """))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_subscription_payments_gym_id ON subscription_payments (gym_id)"))

        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS tenant_access_logs (
                id INTEGER PRIMARY KEY,
                gym_id INTEGER,
                access_type VARCHAR(80) NOT NULL,
                access_status VARCHAR(30) NOT NULL,
                ip_address VARCHAR(80),
                created_at DATETIME NOT NULL,
                FOREIGN KEY(gym_id) REFERENCES gyms (id)
            )
        """))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_tenant_access_logs_gym_id ON tenant_access_logs (gym_id)"))

        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS billing_history (
                id INTEGER PRIMARY KEY,
                gym_id INTEGER NOT NULL,
                event_type VARCHAR(60) NOT NULL,
                previous_status VARCHAR(30),
                new_status VARCHAR(30),
                amount FLOAT,
                payment_method VARCHAR(30),
                transaction_reference VARCHAR(120),
                notes TEXT,
                created_at DATETIME NOT NULL,
                FOREIGN KEY(gym_id) REFERENCES gyms (id)
            )
        """))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_billing_history_gym_id ON billing_history (gym_id)"))


def apply_day15_branding_upgrades() -> None:
    with platform_engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS tenant_branding (
                id INTEGER PRIMARY KEY,
                gym_id INTEGER UNIQUE NOT NULL,
                gym_logo VARCHAR(255),
                gym_name VARCHAR(150) NOT NULL,
                primary_color VARCHAR(20) DEFAULT '#4F46E5' NOT NULL,
                secondary_color VARCHAR(20) DEFAULT '#10B981' NOT NULL,
                favicon VARCHAR(255),
                invoice_footer TEXT,
                created_at DATETIME NOT NULL,
                updated_at DATETIME,
                FOREIGN KEY(gym_id) REFERENCES gyms (id)
            )
        """))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_tenant_branding_gym_id ON tenant_branding (gym_id)"))

        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS tenant_settings (
                id INTEGER PRIMARY KEY,
                gym_id INTEGER UNIQUE NOT NULL,
                timezone VARCHAR(80) DEFAULT 'Asia/Kolkata' NOT NULL,
                currency VARCHAR(10) DEFAULT 'INR' NOT NULL,
                date_format VARCHAR(30) DEFAULT 'DD/MM/YYYY' NOT NULL,
                dashboard_preferences TEXT DEFAULT '{}' NOT NULL,
                created_at DATETIME NOT NULL,
                updated_at DATETIME,
                FOREIGN KEY(gym_id) REFERENCES gyms (id)
            )
        """))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_tenant_settings_gym_id ON tenant_settings (gym_id)"))

        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS tenant_domains (
                id INTEGER PRIMARY KEY,
                gym_id INTEGER NOT NULL,
                subdomain VARCHAR(80) UNIQUE NOT NULL,
                custom_domain VARCHAR(180) UNIQUE,
                ssl_status VARCHAR(30) DEFAULT 'Pending' NOT NULL,
                created_at DATETIME NOT NULL,
                updated_at DATETIME,
                FOREIGN KEY(gym_id) REFERENCES gyms (id)
            )
        """))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_tenant_domains_gym_id ON tenant_domains (gym_id)"))

from sqlalchemy import text
from database import engine, Base

# Import all models once so SQLAlchemy knows every table before migrations run.
import models


STATEMENTS = [
    "ALTER TABLE recurring_rules ADD COLUMN IF NOT EXISTS kind VARCHAR NOT NULL DEFAULT 'expense'",
    "ALTER TABLE recurring_rules ADD COLUMN IF NOT EXISTS is_paid BOOLEAN NOT NULL DEFAULT FALSE",
    "ALTER TABLE recurring_rules ADD COLUMN IF NOT EXISTS account_id INTEGER REFERENCES accounts(id)",
    "UPDATE recurring_rules SET kind = 'income' WHERE type = 'income' AND kind = 'expense'",
    "ALTER TABLE budgets ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES categories(id)",
    "UPDATE categories SET name = trim(name)",
    "WITH ranked AS (SELECT id, FIRST_VALUE(id) OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS keep_id, ROW_NUMBER() OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS rn FROM categories) UPDATE transactions t SET category_id = ranked.keep_id FROM ranked WHERE t.category_id = ranked.id AND ranked.rn > 1",
    "WITH ranked AS (SELECT id, FIRST_VALUE(id) OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS keep_id, ROW_NUMBER() OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS rn FROM categories) UPDATE recurring_rules r SET category_id = ranked.keep_id FROM ranked WHERE r.category_id = ranked.id AND ranked.rn > 1",
    "WITH ranked AS (SELECT id, FIRST_VALUE(id) OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS keep_id, ROW_NUMBER() OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS rn FROM categories) DELETE FROM budgets b USING ranked WHERE b.category_id = ranked.id AND ranked.rn > 1 AND EXISTS (SELECT 1 FROM budgets k WHERE k.user_id = b.user_id AND k.month = b.month AND k.category_id = ranked.keep_id)",
    "WITH ranked AS (SELECT id, FIRST_VALUE(id) OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS keep_id, ROW_NUMBER() OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS rn FROM categories) UPDATE budgets b SET category_id = ranked.keep_id FROM ranked WHERE b.category_id = ranked.id AND ranked.rn > 1",
    "WITH ranked AS (SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id, lower(trim(name)), type ORDER BY id) AS rn FROM categories) DELETE FROM categories c USING ranked WHERE c.id = ranked.id AND ranked.rn > 1",
    "WITH ranked AS (SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id, month, COALESCE(category_id, 0) ORDER BY id) AS rn FROM budgets) DELETE FROM budgets b USING ranked WHERE b.id = ranked.id AND ranked.rn > 1",
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_budget_user_month_category ON budgets (user_id, month, COALESCE(category_id, 0))",
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_category_user_name_type ON categories (user_id, lower(name), type)",
    "WITH ranked AS (SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id, code, month ORDER BY id) AS rn FROM notifications WHERE code IS NOT NULL) DELETE FROM notifications n USING ranked WHERE n.id = ranked.id AND ranked.rn > 1",
    "CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_user_code_month ON notifications (user_id, code, month)",
    "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS account_id INTEGER REFERENCES accounts(id)",
    "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS goal_id INTEGER REFERENCES goals(id) ON DELETE SET NULL",
    "ALTER TABLE transactions ALTER COLUMN category_id DROP NOT NULL",
    "CREATE INDEX IF NOT EXISTS ix_transactions_user_date ON transactions (user_id, date)",
    "CREATE INDEX IF NOT EXISTS ix_transactions_user_category ON transactions (user_id, category_id)",
    "CREATE INDEX IF NOT EXISTS ix_transactions_user_account ON transactions (user_id, account_id)",
    "CREATE INDEX IF NOT EXISTS ix_transactions_goal_id ON transactions (goal_id)",
    "CREATE INDEX IF NOT EXISTS ix_accounts_user ON accounts (user_id)",
    "CREATE INDEX IF NOT EXISTS ix_goals_user ON goals (user_id)",
    "CREATE INDEX IF NOT EXISTS ix_notifications_user_read ON notifications (user_id, is_read)",
    "CREATE INDEX IF NOT EXISTS ix_recurring_user_active ON recurring_rules (user_id, is_active)",
]


def run_migrations():
    """Nayi tables banata hai aur existing tables me missing column/index add karta hai."""
    Base.metadata.create_all(bind=engine)

    with engine.begin() as connection:
        for statement in STATEMENTS:
            connection.execute(text(statement))


if __name__ == "__main__":
    run_migrations()
    print("migrations applied")

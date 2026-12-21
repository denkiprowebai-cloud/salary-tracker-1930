-- Схема базы данных для Финансового трекера (Turso / SQLite)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount REAL NOT NULL CHECK (amount > 0 AND amount <= 999999999.99),
  category_id TEXT NOT NULL,
  date TEXT NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (user_id, key)
);

-- Базовые категории расходов (общие для всех пользователей, user_id IS NULL)
INSERT OR IGNORE INTO categories (id, user_id, type, name, icon, color, is_default) VALUES
  ('exp-utilities', NULL, 'expense', 'Коммуналка', '💡', '#f59e0b', 1),
  ('exp-rent', NULL, 'expense', 'Аренда', '🏠', '#ef4444', 1),
  ('exp-groceries', NULL, 'expense', 'Продукты', '🛒', '#22c55e', 1),
  ('exp-subscriptions', NULL, 'expense', 'Подписки', '📺', '#8b5cf6', 1),
  ('exp-transport', NULL, 'expense', 'Транспорт', '🚗', '#3b82f6', 1),
  ('exp-health', NULL, 'expense', 'Здоровье', '💊', '#ec4899', 1),
  ('exp-entertainment', NULL, 'expense', 'Развлечения', '🎮', '#f97316', 1),
  ('exp-clothes', NULL, 'expense', 'Одежда', '👕', '#14b8a6', 1),
  ('exp-education', NULL, 'expense', 'Образование', '📚', '#6366f1', 1),
  ('exp-other', NULL, 'expense', 'Прочее', '📦', '#94a3b8', 1);

-- Базовые категории доходов (общие для всех пользователей, user_id IS NULL)
INSERT OR IGNORE INTO categories (id, user_id, type, name, icon, color, is_default) VALUES
  ('inc-salary', NULL, 'income', 'Зарплата', '💼', '#16a34a', 1),
  ('inc-bonus', NULL, 'income', 'Премия', '🏆', '#eab308', 1),
  ('inc-sidejob', NULL, 'income', 'Подработка', '🛠️', '#3b82f6', 1),
  ('inc-gifts', NULL, 'income', 'Подарки', '🎁', '#ec4899', 1),
  ('inc-investments', NULL, 'income', 'Инвестиции', '📈', '#8b5cf6', 1),
  ('inc-refunds', NULL, 'income', 'Возврат средств', '↩️', '#14b8a6', 1),
  ('inc-other', NULL, 'income', 'Прочее', '💰', '#94a3b8', 1);

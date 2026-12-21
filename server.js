'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

function loadDotEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'finance.db');
const TURSO_DATABASE_URL = (process.env.TURSO_DATABASE_URL || '').trim();
const TURSO_AUTH_TOKEN = (process.env.TURSO_AUTH_TOKEN || '').trim();

const SESSION_COOKIE = 'ft_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 дней

const MAX_AMOUNT = 999999999.99;
const MIN_DATE = '1970-01-01';
const MAX_DATE = '2100-12-31';

const DEFAULT_CATEGORIES = [
  { id: 'exp-utilities', type: 'expense', name: 'Коммуналка', icon: '💡', color: '#f59e0b', isDefault: true },
  { id: 'exp-rent', type: 'expense', name: 'Аренда', icon: '🏠', color: '#ef4444', isDefault: true },
  { id: 'exp-groceries', type: 'expense', name: 'Продукты', icon: '🛒', color: '#22c55e', isDefault: true },
  { id: 'exp-subscriptions', type: 'expense', name: 'Подписки', icon: '📺', color: '#8b5cf6', isDefault: true },
  { id: 'exp-transport', type: 'expense', name: 'Транспорт', icon: '🚗', color: '#3b82f6', isDefault: true },
  { id: 'exp-health', type: 'expense', name: 'Здоровье', icon: '💊', color: '#ec4899', isDefault: true },
  { id: 'exp-entertainment', type: 'expense', name: 'Развлечения', icon: '🎮', color: '#f97316', isDefault: true },
  { id: 'exp-clothes', type: 'expense', name: 'Одежда', icon: '👕', color: '#14b8a6', isDefault: true },
  { id: 'exp-education', type: 'expense', name: 'Образование', icon: '📚', color: '#6366f1', isDefault: true },
  { id: 'exp-other', type: 'expense', name: 'Прочее', icon: '📦', color: '#94a3b8', isDefault: true },

  { id: 'inc-salary', type: 'income', name: 'Зарплата', icon: '💼', color: '#16a34a', isDefault: true },
  { id: 'inc-bonus', type: 'income', name: 'Премия', icon: '🏆', color: '#eab308', isDefault: true },
  { id: 'inc-sidejob', type: 'income', name: 'Подработка', icon: '🛠️', color: '#3b82f6', isDefault: true },
  { id: 'inc-gifts', type: 'income', name: 'Подарки', icon: '🎁', color: '#ec4899', isDefault: true },
  { id: 'inc-investments', type: 'income', name: 'Инвестиции', icon: '📈', color: '#8b5cf6', isDefault: true },
  { id: 'inc-refunds', type: 'income', name: 'Возврат средств', icon: '↩️', color: '#14b8a6', isDefault: true },
  { id: 'inc-other', type: 'income', name: 'Прочее', icon: '💰', color: '#94a3b8', isDefault: true }
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

// ---------------------------------------------------------------------------
// Адаптер БД: Turso (libSQL HTTP v2) или локальный SQLite (node:sqlite)
// ---------------------------------------------------------------------------
function encodeTursoArg(val) {
  if (val === null || val === undefined) {
    return { type: 'null' };
  }
  if (typeof val === 'boolean') {
    return { type: 'integer', value: val ? '1' : '0' };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { type: 'integer', value: String(val) };
    }
    return { type: 'float', value: val };
  }
  return { type: 'text', value: String(val) };
}

function decodeTursoCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer') return Number(cell.value);
  if (cell.type === 'float') return Number(cell.value);
  return cell.value;
}

function createTursoClient(rawUrl, authToken) {
  const httpBase = rawUrl.replace(/^libsql:\/\//i, 'https://').replace(/\/+$/, '');
  const pipelineUrl = `${httpBase}/v2/pipeline`;

  async function runPipeline(statements) {
    const requests = statements.map((s) => ({
      type: 'execute',
      stmt: {
        sql: s.sql,
        args: (s.args || []).map(encodeTursoArg)
      }
    }));
    requests.push({ type: 'close' });

    const headers = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const res = await fetch(pipelineUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ requests })
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Turso HTTP ${res.status}: ${text || res.statusText}`);
    }

    const data = await res.json();
    const results = data.results || [];
    const outputs = [];

    for (let i = 0; i < statements.length; i++) {
      const item = results[i];
      if (!item || item.type === 'error') {
        const msg = item && item.error ? item.error.message : 'Ошибка выполнения SQL в Turso';
        throw new Error(msg);
      }
      const result = item.response && item.response.result ? item.response.result : { cols: [], rows: [] };
      const cols = (result.cols || []).map((c) => c.name);
      const rows = (result.rows || []).map((row) => {
        const obj = {};
        for (let c = 0; c < cols.length; c++) {
          obj[cols[c]] = decodeTursoCell(row[c]);
        }
        return obj;
      });
      outputs.push({ rows });
    }

    return outputs;
  }

  return {
    driver: 'turso',
    async execute(sql, args = []) {
      const [out] = await runPipeline([{ sql, args }]);
      return out;
    },
    async all(sql, args = []) {
      const [out] = await runPipeline([{ sql, args }]);
      return out.rows;
    },
    async get(sql, args = []) {
      const [out] = await runPipeline([{ sql, args }]);
      return out.rows[0] || null;
    },
    async batch(statements) {
      const txStatements = [
        { sql: 'BEGIN IMMEDIATE' },
        ...statements,
        { sql: 'COMMIT' }
      ];
      return runPipeline(txStatements);
    }
  };
}

function createLocalSqliteClient(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  return {
    driver: 'sqlite',
    async execute(sql, args = []) {
      const stmt = db.prepare(sql);
      const info = stmt.run(...args);
      return { rows: [], info };
    },
    async all(sql, args = []) {
      return db.prepare(sql).all(...args);
    },
    async get(sql, args = []) {
      return db.prepare(sql).get(...args) || null;
    },
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE;');
      try {
        for (const s of statements) {
          db.prepare(s.sql).run(...(s.args || []));
        }
        db.exec('COMMIT;');
      } catch (err) {
        try {
          db.exec('ROLLBACK;');
        } catch (_) {
          // ignore rollback error
        }
        throw err;
      }
    }
  };
}

const dbClient = TURSO_DATABASE_URL
  ? createTursoClient(TURSO_DATABASE_URL, TURSO_AUTH_TOKEN)
  : createLocalSqliteClient(DB_PATH);

function buildDefaultCategoriesStatements() {
  return DEFAULT_CATEGORIES.map((cat) => ({
    sql: 'INSERT OR IGNORE INTO categories (id, user_id, type, name, icon, color, is_default) VALUES (?, NULL, ?, ?, ?, ?, 1)',
    args: [cat.id, cat.type, cat.name, cat.icon, cat.color]
  }));
}

async function ensureColumnExists(table, column, alterSql) {
  const cols = await dbClient.all(`PRAGMA table_info(${table})`);
  const hasCol = cols.some((c) => c.name === column);
  if (!hasCol) {
    await dbClient.execute(alterSql);
  }
}

async function initDatabase() {
  await dbClient.batch([
    {
      sql: `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`
    },
    {
      sql: 'CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)'
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        is_default INTEGER NOT NULL DEFAULT 0
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL DEFAULT '',
        type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
        amount REAL NOT NULL CHECK (amount > 0 AND amount <= 999999999.99),
        category_id TEXT NOT NULL,
        date TEXT NOT NULL,
        comment TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        FOREIGN KEY (category_id) REFERENCES categories(id)
      )`
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY (user_id, key)
      )`
    }
  ]);

  // Миграция для существующих таблиц без user_id
  await ensureColumnExists('categories', 'user_id', 'ALTER TABLE categories ADD COLUMN user_id TEXT');
  await ensureColumnExists('transactions', 'user_id', "ALTER TABLE transactions ADD COLUMN user_id TEXT NOT NULL DEFAULT ''");

  await dbClient.batch([
    { sql: 'CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id)' },
    { sql: 'CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date DESC, created_at DESC)' },
    { sql: 'CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id)' },
    ...buildDefaultCategoriesStatements()
  ]);
}

// ---------------------------------------------------------------------------
// Аутентификация (scrypt + сессии в БД)
// ---------------------------------------------------------------------------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, hexKey] = storedHash.split(':');
  if (!salt || !hexKey) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexKey, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        cookies[k] = decodeURIComponent(v);
      } catch (_) {
        cookies[k] = v;
      }
    }
  }
  return cookies;
}

function buildSessionCookie(token, maxAgeSeconds) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`;
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  await dbClient.execute(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
    [token, userId, now, expiresAt]
  );
  return token;
}

async function getAuthenticatedUser(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const row = await dbClient.get(
    `SELECT s.token, s.expires_at, u.id, u.username
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token]
  );
  if (!row) return null;

  if (Number(row.expires_at) < Date.now()) {
    await dbClient.execute('DELETE FROM sessions WHERE token = ?', [token]);
    return null;
  }

  return { id: row.id, username: row.username, token: row.token };
}

// ---------------------------------------------------------------------------
// Вспомогательные функции и валидация
// ---------------------------------------------------------------------------
function isValidISODate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return false;
  }
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return false;
  }
  return iso >= MIN_DATE && iso <= MAX_DATE;
}

function mapCategoryRow(row) {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    icon: row.icon,
    color: row.color,
    isDefault: Boolean(row.is_default)
  };
}

function mapTransactionRow(row) {
  return {
    id: row.id,
    type: row.type,
    amount: Number(row.amount),
    categoryId: row.category_id,
    date: row.date,
    comment: row.comment,
    createdAt: Number(row.created_at)
  };
}

async function getUserCategories(userId) {
  const rows = await dbClient.all(
    `SELECT id, type, name, icon, color, is_default
     FROM categories
     WHERE is_default = 1 OR user_id = ?
     ORDER BY is_default DESC, rowid ASC`,
    [userId]
  );
  return rows.map(mapCategoryRow);
}

async function getUserTransactions(userId) {
  const rows = await dbClient.all(
    `SELECT id, type, amount, category_id, date, comment, created_at
     FROM transactions
     WHERE user_id = ?
     ORDER BY date DESC, created_at DESC`,
    [userId]
  );
  return rows.map(mapTransactionRow);
}

async function getUserSettings(userId) {
  const rows = await dbClient.all('SELECT key, value FROM user_settings WHERE user_id = ?', [userId]);
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return {
    version: Number(map.version) || 1,
    theme: map.theme === 'dark' ? 'dark' : 'light',
    currency: map.currency || 'RUB'
  };
}

async function getUserFullState(userId) {
  const [transactions, categories, settings] = await Promise.all([
    getUserTransactions(userId),
    getUserCategories(userId),
    getUserSettings(userId)
  ]);
  return { transactions, categories, settings };
}

function sendJSON(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

function readJSONBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const MAX_BODY = 5 * 1024 * 1024;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', reject);
  });
}

async function validateImportPayload(obj, userId) {
  if (!obj || typeof obj !== 'object') return null;
  if (obj.app !== 'finance-tracker' || obj.version !== 1) return null;
  if (!Array.isArray(obj.transactions) || !Array.isArray(obj.categories)) return null;

  const defaultMap = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));
  const customCategories = [];
  const catIdRemap = new Map();
  const validCatTypeById = new Map();

  for (const [id, def] of defaultMap.entries()) {
    validCatTypeById.set(id, def.type);
  }

  for (const c of obj.categories) {
    if (!c || typeof c !== 'object') return null;
    if (typeof c.id !== 'string' || !c.id.trim()) return null;
    if (c.type !== 'income' && c.type !== 'expense') return null;
    if (typeof c.name !== 'string') return null;

    const trimmedName = c.name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 30) return null;

    if (defaultMap.has(c.id)) {
      catIdRemap.set(c.id, c.id);
      continue;
    }

    const icon = typeof c.icon === 'string' && c.icon.trim()
      ? c.icon.trim().slice(0, 4)
      : (c.type === 'expense' ? '📦' : '💰');
    const color = typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color)
      ? c.color
      : '#3b82f6';

    const newId = 'usr-' + crypto.randomUUID();
    customCategories.push({
      id: newId,
      type: c.type,
      name: trimmedName,
      icon,
      color,
      isDefault: false
    });
    catIdRemap.set(c.id, newId);
    validCatTypeById.set(newId, c.type);
  }

  const transactions = [];
  for (const t of obj.transactions) {
    if (!t || typeof t !== 'object') return null;
    if (t.type !== 'income' && t.type !== 'expense') return null;
    const amount = Number(t.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;
    if (typeof t.date !== 'string' || !isValidISODate(t.date)) return null;

    const fallbackId = t.type === 'expense' ? 'exp-other' : 'inc-other';
    const mappedCatId = typeof t.categoryId === 'string' ? catIdRemap.get(t.categoryId) : null;
    const resolvedCatId = mappedCatId && validCatTypeById.get(mappedCatId) === t.type ? mappedCatId : fallbackId;

    transactions.push({
      id: crypto.randomUUID(),
      type: t.type,
      amount: Math.round(amount * 100) / 100,
      categoryId: resolvedCatId,
      date: t.date,
      comment: typeof t.comment === 'string' ? t.comment.slice(0, 200) : '',
      createdAt: typeof t.createdAt === 'number' && Number.isFinite(t.createdAt) ? t.createdAt : Date.now()
    });
  }

  const currentSettings = await getUserSettings(userId);
  const theme = obj.settings && (obj.settings.theme === 'dark' || obj.settings.theme === 'light')
    ? obj.settings.theme
    : currentSettings.theme;

  return {
    customCategories,
    transactions,
    settings: { version: 1, theme, currency: 'RUB' }
  };
}

// ---------------------------------------------------------------------------
// Маршрутизация API и статики
// ---------------------------------------------------------------------------
async function handleApi(req, res, urlPath) {
  const method = req.method;

  if (method === 'GET' && urlPath === '/api/health') {
    return sendJSON(res, 200, { ok: true, driver: dbClient.driver });
  }

  // Публичные маршруты аутентификации
  if (method === 'GET' && urlPath === '/api/auth/me') {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return sendJSON(res, 401, { error: 'Не авторизован' });
    }
    return sendJSON(res, 200, { user: { id: user.id, username: user.username } });
  }

  if (method === 'POST' && urlPath === '/api/auth/register') {
    const body = await readJSONBody(req);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (username.length < 3 || username.length > 30) {
      return sendJSON(res, 400, { error: 'Логин должен быть от 3 до 30 символов' });
    }
    if (password.length < 6 || password.length > 100) {
      return sendJSON(res, 400, { error: 'Пароль должен быть не короче 6 символов' });
    }

    const existing = await dbClient.get('SELECT id FROM users WHERE lower(username) = lower(?)', [username]);
    if (existing) {
      return sendJSON(res, 409, { error: 'Пользователь с таким логином уже существует' });
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const now = Date.now();

    await dbClient.batch([
      {
        sql: 'INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)',
        args: [userId, username, passwordHash, now]
      },
      {
        sql: "INSERT INTO user_settings (user_id, key, value) VALUES (?, 'version', '1')",
        args: [userId]
      },
      {
        sql: "INSERT INTO user_settings (user_id, key, value) VALUES (?, 'theme', 'light')",
        args: [userId]
      },
      {
        sql: "INSERT INTO user_settings (user_id, key, value) VALUES (?, 'currency', 'RUB')",
        args: [userId]
      }
    ]);

    const token = await createSession(userId);
    return sendJSON(
      res,
      201,
      { user: { id: userId, username } },
      { 'Set-Cookie': buildSessionCookie(token, Math.floor(SESSION_TTL_MS / 1000)) }
    );
  }

  if (method === 'POST' && urlPath === '/api/auth/login') {
    const body = await readJSONBody(req);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      return sendJSON(res, 400, { error: 'Введите логин и пароль' });
    }

    const user = await dbClient.get(
      'SELECT id, username, password_hash FROM users WHERE lower(username) = lower(?)',
      [username]
    );
    if (!user || !verifyPassword(password, user.password_hash)) {
      return sendJSON(res, 401, { error: 'Неверный логин или пароль' });
    }

    const token = await createSession(user.id);
    return sendJSON(
      res,
      200,
      { user: { id: user.id, username: user.username } },
      { 'Set-Cookie': buildSessionCookie(token, Math.floor(SESSION_TTL_MS / 1000)) }
    );
  }

  if (method === 'POST' && urlPath === '/api/auth/logout') {
    const cookies = parseCookies(req);
    const token = cookies[SESSION_COOKIE];
    if (token) {
      await dbClient.execute('DELETE FROM sessions WHERE token = ?', [token]);
    }
    return sendJSON(res, 200, { ok: true }, { 'Set-Cookie': buildSessionCookie('', 0) });
  }

  // Все остальные /api/* требуют авторизации
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return sendJSON(res, 401, { error: 'Требуется авторизация' });
  }

  if (method === 'GET' && urlPath === '/api/state') {
    const state = await getUserFullState(user.id);
    return sendJSON(res, 200, { user: { id: user.id, username: user.username }, ...state });
  }

  if (method === 'GET' && urlPath === '/api/transactions') {
    return sendJSON(res, 200, await getUserTransactions(user.id));
  }

  if (method === 'POST' && urlPath === '/api/transactions') {
    const body = await readJSONBody(req);
    if (body.type !== 'income' && body.type !== 'expense') {
      return sendJSON(res, 400, { error: 'Некорректный тип операции' });
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return sendJSON(res, 400, { error: 'Сумма должна быть больше нуля' });
    }
    if (!isValidISODate(body.date)) {
      return sendJSON(res, 400, { error: 'Укажите корректную дату' });
    }
    const cat = await dbClient.get(
      'SELECT id, type FROM categories WHERE id = ? AND (is_default = 1 OR user_id = ?)',
      [String(body.categoryId || ''), user.id]
    );
    if (!cat || cat.type !== body.type) {
      return sendJSON(res, 400, { error: 'Выберите корректную категорию' });
    }

    const tx = {
      id: crypto.randomUUID(),
      type: body.type,
      amount: Math.round(amount * 100) / 100,
      categoryId: cat.id,
      date: body.date,
      comment: typeof body.comment === 'string' ? body.comment.slice(0, 200) : '',
      createdAt: Date.now()
    };

    await dbClient.execute(
      'INSERT INTO transactions (id, user_id, type, amount, category_id, date, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [tx.id, user.id, tx.type, tx.amount, tx.categoryId, tx.date, tx.comment, tx.createdAt]
    );

    return sendJSON(res, 201, tx);
  }

  const txMatch = urlPath.match(/^\/api\/transactions\/([^/]+)$/);
  if (txMatch) {
    const txId = decodeURIComponent(txMatch[1]);
    const existing = await dbClient.get(
      'SELECT id, created_at FROM transactions WHERE id = ? AND user_id = ?',
      [txId, user.id]
    );
    if (!existing) {
      return sendJSON(res, 404, { error: 'Операция не найдена' });
    }

    if (method === 'PUT') {
      const body = await readJSONBody(req);
      if (body.type !== 'income' && body.type !== 'expense') {
        return sendJSON(res, 400, { error: 'Некорректный тип операции' });
      }
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
        return sendJSON(res, 400, { error: 'Сумма должна быть больше нуля' });
      }
      if (!isValidISODate(body.date)) {
        return sendJSON(res, 400, { error: 'Укажите корректную дату' });
      }
      const cat = await dbClient.get(
        'SELECT id, type FROM categories WHERE id = ? AND (is_default = 1 OR user_id = ?)',
        [String(body.categoryId || ''), user.id]
      );
      if (!cat || cat.type !== body.type) {
        return sendJSON(res, 400, { error: 'Выберите корректную категорию' });
      }

      const updated = {
        id: txId,
        type: body.type,
        amount: Math.round(amount * 100) / 100,
        categoryId: cat.id,
        date: body.date,
        comment: typeof body.comment === 'string' ? body.comment.slice(0, 200) : '',
        createdAt: Number(existing.created_at)
      };

      await dbClient.execute(
        'UPDATE transactions SET type = ?, amount = ?, category_id = ?, date = ?, comment = ? WHERE id = ? AND user_id = ?',
        [updated.type, updated.amount, updated.categoryId, updated.date, updated.comment, txId, user.id]
      );

      return sendJSON(res, 200, updated);
    }

    if (method === 'DELETE') {
      await dbClient.execute('DELETE FROM transactions WHERE id = ? AND user_id = ?', [txId, user.id]);
      return sendJSON(res, 200, { deleted: true, id: txId });
    }
  }

  if (method === 'GET' && urlPath === '/api/categories') {
    return sendJSON(res, 200, await getUserCategories(user.id));
  }

  if (method === 'POST' && urlPath === '/api/categories') {
    const body = await readJSONBody(req);
    const type = body.type === 'income' ? 'income' : (body.type === 'expense' ? 'expense' : null);
    if (!type) {
      return sendJSON(res, 400, { error: 'Некорректный тип категории' });
    }
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 1 || name.length > 30) {
      return sendJSON(res, 400, { error: 'Введите название категории (от 1 до 30 символов)' });
    }

    const dup = await dbClient.get(
      'SELECT id FROM categories WHERE type = ? AND lower(trim(name)) = lower(?) AND (is_default = 1 OR user_id = ?)',
      [type, name, user.id]
    );
    if (dup) {
      return sendJSON(res, 409, { error: 'Категория с таким названием уже существует' });
    }

    const icon = typeof body.icon === 'string' && body.icon.trim()
      ? body.icon.trim().slice(0, 4)
      : (type === 'expense' ? '📦' : '💰');
    const color = typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)
      ? body.color
      : '#3b82f6';

    const cat = {
      id: 'usr-' + crypto.randomUUID(),
      type,
      name,
      icon,
      color,
      isDefault: false
    };

    await dbClient.execute(
      'INSERT INTO categories (id, user_id, type, name, icon, color, is_default) VALUES (?, ?, ?, ?, ?, ?, 0)',
      [cat.id, user.id, cat.type, cat.name, cat.icon, cat.color]
    );

    return sendJSON(res, 201, cat);
  }

  const catMatch = urlPath.match(/^\/api\/categories\/([^/]+)$/);
  if (catMatch) {
    const catId = decodeURIComponent(catMatch[1]);
    const existing = await dbClient.get(
      'SELECT id, user_id, type, name, icon, color, is_default FROM categories WHERE id = ? AND (is_default = 1 OR user_id = ?)',
      [catId, user.id]
    );
    if (!existing) {
      return sendJSON(res, 404, { error: 'Категория не найдена' });
    }
    if (existing.is_default) {
      return sendJSON(res, 403, { error: 'Базовую категорию нельзя изменить или удалить' });
    }

    if (method === 'PUT') {
      const body = await readJSONBody(req);
      const name = typeof body.name === 'string' ? body.name.trim() : existing.name;
      if (name.length < 1 || name.length > 30) {
        return sendJSON(res, 400, { error: 'Введите название категории (от 1 до 30 символов)' });
      }
      const dup = await dbClient.get(
        'SELECT id FROM categories WHERE type = ? AND lower(trim(name)) = lower(?) AND id != ? AND (is_default = 1 OR user_id = ?)',
        [existing.type, name, catId, user.id]
      );
      if (dup) {
        return sendJSON(res, 409, { error: 'Категория с таким названием уже существует' });
      }

      const icon = typeof body.icon === 'string' && body.icon.trim()
        ? body.icon.trim().slice(0, 4)
        : (existing.type === 'expense' ? '📦' : '💰');
      const color = typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)
        ? body.color
        : existing.color;

      await dbClient.execute('UPDATE categories SET name = ?, icon = ?, color = ? WHERE id = ? AND user_id = ?', [
        name, icon, color, catId, user.id
      ]);
      return sendJSON(res, 200, {
        id: catId,
        type: existing.type,
        name,
        icon,
        color,
        isDefault: false
      });
    }

    if (method === 'DELETE') {
      const fallbackId = existing.type === 'expense' ? 'exp-other' : 'inc-other';
      await dbClient.batch([
        {
          sql: 'UPDATE transactions SET category_id = ? WHERE category_id = ? AND user_id = ?',
          args: [fallbackId, catId, user.id]
        },
        {
          sql: 'DELETE FROM categories WHERE id = ? AND user_id = ?',
          args: [catId, user.id]
        }
      ]);
      return sendJSON(res, 200, { deleted: true, id: catId, fallbackId });
    }
  }

  if (method === 'PATCH' && urlPath === '/api/settings') {
    const body = await readJSONBody(req);
    if (body.theme !== 'light' && body.theme !== 'dark') {
      return sendJSON(res, 400, { error: 'Некорректная тема' });
    }
    await dbClient.execute(
      "INSERT OR REPLACE INTO user_settings (user_id, key, value) VALUES (?, 'theme', ?)",
      [user.id, body.theme]
    );
    return sendJSON(res, 200, await getUserSettings(user.id));
  }

  if (method === 'GET' && urlPath === '/api/export') {
    const state = await getUserFullState(user.id);
    return sendJSON(res, 200, {
      app: 'finance-tracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      transactions: state.transactions,
      categories: state.categories,
      settings: state.settings
    });
  }

  if (method === 'POST' && urlPath === '/api/import') {
    const body = await readJSONBody(req);
    const validated = await validateImportPayload(body, user.id);
    if (!validated) {
      return sendJSON(res, 400, { error: 'Ошибка импорта: некорректный файл' });
    }

    const statements = [
      { sql: 'DELETE FROM transactions WHERE user_id = ?', args: [user.id] },
      { sql: 'DELETE FROM categories WHERE user_id = ? AND is_default = 0', args: [user.id] }
    ];
    for (const c of validated.customCategories) {
      statements.push({
        sql: 'INSERT INTO categories (id, user_id, type, name, icon, color, is_default) VALUES (?, ?, ?, ?, ?, ?, 0)',
        args: [c.id, user.id, c.type, c.name, c.icon, c.color]
      });
    }
    for (const t of validated.transactions) {
      statements.push({
        sql: 'INSERT INTO transactions (id, user_id, type, amount, category_id, date, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        args: [t.id, user.id, t.type, t.amount, t.categoryId, t.date, t.comment, t.createdAt]
      });
    }
    statements.push({
      sql: "INSERT OR REPLACE INTO user_settings (user_id, key, value) VALUES (?, 'theme', ?)",
      args: [user.id, validated.settings.theme]
    });

    await dbClient.batch(statements);
    return sendJSON(res, 200, await getUserFullState(user.id));
  }

  if (method === 'POST' && urlPath === '/api/reset') {
    const currentTheme = (await getUserSettings(user.id)).theme;
    await dbClient.batch([
      { sql: 'DELETE FROM transactions WHERE user_id = ?', args: [user.id] },
      { sql: 'DELETE FROM categories WHERE user_id = ? AND is_default = 0', args: [user.id] },
      {
        sql: "INSERT OR REPLACE INTO user_settings (user_id, key, value) VALUES (?, 'theme', ?)",
        args: [user.id, currentTheme]
      }
    ]);
    return sendJSON(res, 200, await getUserFullState(user.id));
  }

  return sendJSON(res, 404, { error: 'Маршрут API не найден' });
}

function serveStatic(req, res, urlPath) {
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const allowed = new Set(['index.html', 'style.css', 'script.js']);
  if (!allowed.has(rel)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const filePath = path.join(__dirname, rel);
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Server error');
      return;
    }
    const ext = path.extname(rel);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  try {
    if (urlPath.startsWith('/api/')) {
      await handleApi(req, res, urlPath);
    } else if (req.method === 'GET' || req.method === 'HEAD') {
      serveStatic(req, res, urlPath);
    } else {
      sendJSON(res, 405, { error: 'Method not allowed' });
    }
  } catch (err) {
    if (err && err.message === 'INVALID_JSON') {
      return sendJSON(res, 400, { error: 'Некорректный JSON' });
    }
    if (err && err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJSON(res, 413, { error: 'Слишком большой размер запроса' });
    }
    console.error(err);
    sendJSON(res, 500, { error: 'Внутренняя ошибка сервера' });
  }
});

async function start() {
  await initDatabase();
  server.listen(PORT, HOST, () => {
    console.log(`Finance Tracker server running at http://${HOST}:${PORT} (db: ${dbClient.driver})`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { server, dbClient, initDatabase };

(function () {
  'use strict';

  var STORAGE_KEYS = {
    transactions: 'finance_transactions',
    categories: 'finance_categories',
    settings: 'finance_settings'
  };

  var MAX_AMOUNT = 999999999.99;
  var MIN_DATE = '1970-01-01';
  var MAX_DATE = '2100-12-31';

  var DEFAULT_CATEGORIES = [
    // Расходы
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
    // Доходы
    { id: 'inc-salary', type: 'income', name: 'Зарплата', icon: '💼', color: '#16a34a', isDefault: true },
    { id: 'inc-bonus', type: 'income', name: 'Премия', icon: '🏆', color: '#eab308', isDefault: true },
    { id: 'inc-sidejob', type: 'income', name: 'Подработка', icon: '🛠️', color: '#3b82f6', isDefault: true },
    { id: 'inc-gifts', type: 'income', name: 'Подарки', icon: '🎁', color: '#ec4899', isDefault: true },
    { id: 'inc-investments', type: 'income', name: 'Инвестиции', icon: '📈', color: '#8b5cf6', isDefault: true },
    { id: 'inc-refunds', type: 'income', name: 'Возврат средств', icon: '↩️', color: '#14b8a6', isDefault: true },
    { id: 'inc-other', type: 'income', name: 'Прочее', icon: '💰', color: '#94a3b8', isDefault: true }
  ];

  var MONTH_NAMES_FULL = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];

  var MONTH_NAMES_SHORT = [
    'янв', 'фев', 'мар', 'апр', 'май', 'июн',
    'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'
  ];

  var moneyFormatter = new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  var compactFormatter = new Intl.NumberFormat('ru-RU', {
    notation: 'compact',
    maximumFractionDigits: 1
  });

  var dateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });

  // ---------------------------------------------------------------------------
  // Utils
  // ---------------------------------------------------------------------------
  var Utils = {
    uid: function () {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
      }
      return String(Date.now()) + '-' + Math.random().toString(16).slice(2);
    },

    toISODate: function (date) {
      var y = date.getFullYear();
      var m = String(date.getMonth() + 1).padStart(2, '0');
      var d = String(date.getDate()).padStart(2, '0');
      return y + '-' + m + '-' + d;
    },

    todayISO: function () {
      return Utils.toISODate(new Date());
    },

    parseISODate: function (iso) {
      if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return null;
      }
      var parts = iso.split('-');
      var y = Number(parts[0]);
      var m = Number(parts[1]);
      var d = Number(parts[2]);
      var dt = new Date(y, m - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
        return null;
      }
      return dt;
    },

    isValidDateInRange: function (iso) {
      if (!Utils.parseISODate(iso)) {
        return false;
      }
      return iso >= MIN_DATE && iso <= MAX_DATE;
    },

    formatMoney: function (num) {
      return moneyFormatter.format(num);
    },

    formatCompactMoney: function (num) {
      return compactFormatter.format(num) + ' ₽';
    },

    formatDate: function (iso) {
      var dt = Utils.parseISODate(iso);
      if (!dt) {
        return '';
      }
      return dateFormatter.format(dt);
    },

    parseAmount: function (str) {
      if (typeof str === 'number') {
        return Number.isFinite(str) ? str : NaN;
      }
      if (typeof str !== 'string') {
        return NaN;
      }
      var normalized = str.trim().replace(/\s+/g, '').replace(',', '.');
      if (!normalized) {
        return NaN;
      }
      var num = Number(normalized);
      return Number.isFinite(num) ? num : NaN;
    },

    toKopecks: function (amount) {
      return Math.round(Number(amount) * 100);
    },

    fromKopecks: function (kopecks) {
      return Math.round(kopecks) / 100;
    },

    escapeHTML: function (str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    clamp: function (val, min, max) {
      return Math.min(Math.max(val, min), max);
    },

    periodRange: function (kind, offset) {
      var now = new Date();
      var off = Number(offset) || 0;

      if (kind === 'week') {
        var dayIndex = (now.getDay() + 6) % 7; // ПН = 0 .. ВС = 6
        var start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayIndex + off * 7);
        var end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
        var startShort = String(start.getDate()).padStart(2, '0') + '.' + String(start.getMonth() + 1).padStart(2, '0');
        var endFull = Utils.formatDate(Utils.toISODate(end));
        return {
          from: Utils.toISODate(start),
          to: Utils.toISODate(end),
          label: startShort + ' – ' + endFull
        };
      }

      if (kind === 'month') {
        var target = new Date(now.getFullYear(), now.getMonth() + off, 1);
        var lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0);
        return {
          from: Utils.toISODate(target),
          to: Utils.toISODate(lastDay),
          label: MONTH_NAMES_FULL[target.getMonth()] + ' ' + target.getFullYear()
        };
      }

      if (kind === 'year') {
        var year = now.getFullYear() + off;
        return {
          from: year + '-01-01',
          to: year + '-12-31',
          label: String(year)
        };
      }

      return {
        from: null,
        to: null,
        label: 'Всё время'
      };
    }
  };

  // ---------------------------------------------------------------------------
  // Api (Node.js + SQLite backend при запуске по HTTP)
  // ---------------------------------------------------------------------------
  var Api = {
    isBackend: window.location.protocol === 'http:' || window.location.protocol === 'https:',

    request: function (method, path, body) {
      var opts = {
        method: method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' }
      };
      if (body !== undefined) {
        opts.body = JSON.stringify(body);
      }
      return fetch(path, opts).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) {
            if (res.status === 401 && path.indexOf('/api/auth/') !== 0) {
              UI.showAuthScreen('login');
            }
            var err = new Error(data.error || ('Ошибка сервера (' + res.status + ')'));
            err.status = res.status;
            throw err;
          }
          return data;
        });
      });
    }
  };

  // ---------------------------------------------------------------------------
  // Storage
  // ---------------------------------------------------------------------------
  var Storage = {
    checkAvailability: function () {
      try {
        var testKey = '__finance_test__';
        window.localStorage.setItem(testKey, '1');
        window.localStorage.removeItem(testKey);
        return true;
      } catch (e) {
        return false;
      }
    },

    load: function (key, fallback, onCorrupt) {
      if (!App.state.storageAvailable) {
        return fallback;
      }
      try {
        var raw = window.localStorage.getItem(key);
        if (raw === null) {
          return fallback;
        }
        return JSON.parse(raw);
      } catch (e) {
        if (typeof onCorrupt === 'function') {
          onCorrupt();
        }
        return fallback;
      }
    },

    save: function (key, value) {
      if (!App.state.storageAvailable) {
        return false;
      }
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        App.state.storageAvailable = false;
        UI.toast('Не удалось сохранить: хранилище недоступно', 'error');
        return false;
      }
    },

    exportAll: function () {
      return {
        app: 'finance-tracker',
        version: 1,
        exportedAt: new Date().toISOString(),
        transactions: App.state.transactions.slice(),
        categories: App.state.categories.slice(),
        settings: Object.assign({}, App.state.settings)
      };
    },

    validateImport: function (obj) {
      if (!obj || typeof obj !== 'object') {
        return null;
      }
      if (obj.app !== 'finance-tracker' || obj.version !== 1) {
        return null;
      }
      if (!Array.isArray(obj.transactions) || !Array.isArray(obj.categories)) {
        return null;
      }

      var categories = [];
      var catMap = {};
      for (var i = 0; i < obj.categories.length; i++) {
        var c = obj.categories[i];
        if (!c || typeof c !== 'object') {
          return null;
        }
        if (typeof c.id !== 'string' || !c.id.trim()) {
          return null;
        }
        if (c.type !== 'income' && c.type !== 'expense') {
          return null;
        }
        if (typeof c.name !== 'string') {
          return null;
        }
        var trimmedName = c.name.trim();
        if (trimmedName.length < 1 || trimmedName.length > 30) {
          return null;
        }
        var icon = typeof c.icon === 'string' && c.icon.trim()
          ? c.icon.trim().slice(0, 4)
          : (c.type === 'expense' ? '📦' : '💰');
        var color = typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color)
          ? c.color
          : '#3b82f6';

        var normalizedCat = {
          id: c.id,
          type: c.type,
          name: trimmedName,
          icon: icon,
          color: color,
          isDefault: Boolean(c.isDefault)
        };
        categories.push(normalizedCat);
        catMap[normalizedCat.id] = normalizedCat;
      }

      var transactions = [];
      for (var j = 0; j < obj.transactions.length; j++) {
        var t = obj.transactions[j];
        if (!t || typeof t !== 'object') {
          return null;
        }
        if (t.type !== 'income' && t.type !== 'expense') {
          return null;
        }
        var amount = Number(t.amount);
        if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
          return null;
        }
        if (typeof t.date !== 'string' || !Utils.isValidDateInRange(t.date)) {
          return null;
        }

        var fallbackId = t.type === 'expense' ? 'exp-other' : 'inc-other';
        var cat = typeof t.categoryId === 'string' ? catMap[t.categoryId] : null;
        var resolvedCatId = cat && cat.type === t.type ? cat.id : fallbackId;

        var comment = typeof t.comment === 'string' ? t.comment.slice(0, 200) : '';
        var createdAt = typeof t.createdAt === 'number' && Number.isFinite(t.createdAt)
          ? t.createdAt
          : Date.now();

        transactions.push({
          id: typeof t.id === 'string' && t.id.trim() ? t.id : Utils.uid(),
          type: t.type,
          amount: Math.round(amount * 100) / 100,
          categoryId: resolvedCatId,
          date: t.date,
          comment: comment,
          createdAt: createdAt
        });
      }

      var settings = {
        version: 1,
        theme: (obj.settings && (obj.settings.theme === 'dark' || obj.settings.theme === 'light'))
          ? obj.settings.theme
          : App.state.settings.theme,
        currency: 'RUB'
      };

      return {
        categories: categories,
        transactions: transactions,
        settings: settings
      };
    },

    importAll: function (validatedData) {
      App.state.categories = validatedData.categories;
      App.state.transactions = validatedData.transactions;
      App.state.settings = validatedData.settings;
      Categories.ensureDefaults();
      Storage.save(STORAGE_KEYS.categories, App.state.categories);
      Storage.save(STORAGE_KEYS.transactions, App.state.transactions);
      Storage.save(STORAGE_KEYS.settings, App.state.settings);
    },

    resetAll: function () {
      var currentTheme = App.state.settings.theme || 'light';
      if (App.state.storageAvailable) {
        try {
          window.localStorage.removeItem(STORAGE_KEYS.transactions);
          window.localStorage.removeItem(STORAGE_KEYS.categories);
          window.localStorage.removeItem(STORAGE_KEYS.settings);
        } catch (e) {
          // Игнорируем ошибку удаления при недоступности хранилища
        }
      }
      App.state.transactions = [];
      App.state.categories = [];
      App.state.settings = { version: 1, theme: currentTheme, currency: 'RUB' };
      App.state.period = { kind: 'month', offset: 0 };
      App.state.filters = { type: 'all', categoryId: 'all', from: '', to: '' };

      Categories.ensureDefaults();
      Storage.save(STORAGE_KEYS.transactions, App.state.transactions);
      Storage.save(STORAGE_KEYS.categories, App.state.categories);
      Storage.save(STORAGE_KEYS.settings, App.state.settings);
    }
  };

  // ---------------------------------------------------------------------------
  // Categories
  // ---------------------------------------------------------------------------
  var Categories = {
    getAll: function () {
      return App.state.categories.slice();
    },

    getByType: function (type) {
      return App.state.categories.filter(function (c) {
        return c.type === type;
      });
    },

    getById: function (id) {
      for (var i = 0; i < App.state.categories.length; i++) {
        if (App.state.categories[i].id === id) {
          return App.state.categories[i];
        }
      }
      return null;
    },

    isNameTaken: function (type, name, excludeId) {
      var normalized = name.trim().toLowerCase();
      return App.state.categories.some(function (c) {
        if (c.type !== type) {
          return false;
        }
        if (excludeId && c.id === excludeId) {
          return false;
        }
        return c.name.trim().toLowerCase() === normalized;
      });
    },

    add: function (data) {
      var category = {
        id: 'usr-' + Utils.uid(),
        type: data.type,
        name: data.name.trim(),
        icon: data.icon || (data.type === 'expense' ? '📦' : '💰'),
        color: data.color || '#3b82f6',
        isDefault: false
      };
      App.state.categories.push(category);
      Storage.save(STORAGE_KEYS.categories, App.state.categories);
      return category;
    },

    update: function (id, patch) {
      var cat = Categories.getById(id);
      if (!cat || cat.isDefault) {
        return null;
      }
      if (typeof patch.name === 'string') {
        cat.name = patch.name.trim();
      }
      if (typeof patch.icon === 'string') {
        cat.icon = patch.icon || (cat.type === 'expense' ? '📦' : '💰');
      }
      if (typeof patch.color === 'string') {
        cat.color = patch.color;
      }
      Storage.save(STORAGE_KEYS.categories, App.state.categories);
      return cat;
    },

    countTransactions: function (id) {
      var count = 0;
      for (var i = 0; i < App.state.transactions.length; i++) {
        if (App.state.transactions[i].categoryId === id) {
          count++;
        }
      }
      return count;
    },

    remove: function (id) {
      var cat = Categories.getById(id);
      if (!cat || cat.isDefault) {
        return false;
      }
      var fallbackId = cat.type === 'expense' ? 'exp-other' : 'inc-other';
      var changedTx = false;
      for (var i = 0; i < App.state.transactions.length; i++) {
        if (App.state.transactions[i].categoryId === id) {
          App.state.transactions[i].categoryId = fallbackId;
          changedTx = true;
        }
      }
      App.state.categories = App.state.categories.filter(function (c) {
        return c.id !== id;
      });
      if (App.state.filters.categoryId === id) {
        App.state.filters.categoryId = 'all';
      }
      if (changedTx) {
        Storage.save(STORAGE_KEYS.transactions, App.state.transactions);
      }
      Storage.save(STORAGE_KEYS.categories, App.state.categories);
      return true;
    },

    ensureDefaults: function () {
      if (!Array.isArray(App.state.categories)) {
        App.state.categories = [];
      }
      var existingIds = {};
      for (var i = 0; i < App.state.categories.length; i++) {
        existingIds[App.state.categories[i].id] = true;
      }
      var added = false;
      for (var j = 0; j < DEFAULT_CATEGORIES.length; j++) {
        var def = DEFAULT_CATEGORIES[j];
        if (!existingIds[def.id]) {
          App.state.categories.push(Object.assign({}, def));
          added = true;
        }
      }
      if (added) {
        Storage.save(STORAGE_KEYS.categories, App.state.categories);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // Transactions
  // ---------------------------------------------------------------------------
  var Transactions = {
    getAll: function () {
      return App.state.transactions.slice().sort(function (a, b) {
        if (a.date !== b.date) {
          return a.date < b.date ? 1 : -1;
        }
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    },

    getById: function (id) {
      for (var i = 0; i < App.state.transactions.length; i++) {
        if (App.state.transactions[i].id === id) {
          return App.state.transactions[i];
        }
      }
      return null;
    },

    add: function (data) {
      var tx = {
        id: Utils.uid(),
        type: data.type,
        amount: Math.round(data.amount * 100) / 100,
        categoryId: data.categoryId,
        date: data.date,
        comment: (data.comment || '').slice(0, 200),
        createdAt: Date.now()
      };
      App.state.transactions.push(tx);
      Storage.save(STORAGE_KEYS.transactions, App.state.transactions);
      return tx;
    },

    update: function (id, data) {
      var tx = Transactions.getById(id);
      if (!tx) {
        return null;
      }
      tx.type = data.type;
      tx.amount = Math.round(data.amount * 100) / 100;
      tx.categoryId = data.categoryId;
      tx.date = data.date;
      tx.comment = (data.comment || '').slice(0, 200);
      Storage.save(STORAGE_KEYS.transactions, App.state.transactions);
      return tx;
    },

    remove: function (id) {
      var before = App.state.transactions.length;
      App.state.transactions = App.state.transactions.filter(function (t) {
        return t.id !== id;
      });
      if (App.state.transactions.length !== before) {
        Storage.save(STORAGE_KEYS.transactions, App.state.transactions);
        return true;
      }
      return false;
    },

    getFiltered: function (filters) {
      if (filters.from && filters.to && filters.from > filters.to) {
        return [];
      }
      return Transactions.getAll().filter(function (t) {
        if (filters.type !== 'all' && t.type !== filters.type) {
          return false;
        }
        if (filters.categoryId !== 'all' && t.categoryId !== filters.categoryId) {
          return false;
        }
        if (filters.from && t.date < filters.from) {
          return false;
        }
        if (filters.to && t.date > filters.to) {
          return false;
        }
        return true;
      });
    },

    getBalance: function () {
      var sumKopecks = 0;
      for (var i = 0; i < App.state.transactions.length; i++) {
        var t = App.state.transactions[i];
        var k = Utils.toKopecks(t.amount);
        sumKopecks += t.type === 'income' ? k : -k;
      }
      return Utils.fromKopecks(sumKopecks);
    },

    inRange: function (tx, range) {
      if (range.from && tx.date < range.from) {
        return false;
      }
      if (range.to && tx.date > range.to) {
        return false;
      }
      return true;
    },

    getSummary: function (range) {
      var incomeK = 0;
      var expenseK = 0;
      for (var i = 0; i < App.state.transactions.length; i++) {
        var t = App.state.transactions[i];
        if (!Transactions.inRange(t, range)) {
          continue;
        }
        var k = Utils.toKopecks(t.amount);
        if (t.type === 'income') {
          incomeK += k;
        } else {
          expenseK += k;
        }
      }
      return {
        income: Utils.fromKopecks(incomeK),
        expense: Utils.fromKopecks(expenseK),
        net: Utils.fromKopecks(incomeK - expenseK)
      };
    },

    getByCategory: function (type, range) {
      var buckets = {};
      var totalK = 0;
      var fallbackId = type === 'expense' ? 'exp-other' : 'inc-other';

      for (var i = 0; i < App.state.transactions.length; i++) {
        var t = App.state.transactions[i];
        if (t.type !== type || !Transactions.inRange(t, range)) {
          continue;
        }
        var cat = Categories.getById(t.categoryId) || Categories.getById(fallbackId);
        var catId = cat ? cat.id : fallbackId;
        var k = Utils.toKopecks(t.amount);
        buckets[catId] = (buckets[catId] || 0) + k;
        totalK += k;
      }

      if (totalK === 0) {
        return [];
      }

      var items = Object.keys(buckets).map(function (catId) {
        var k = buckets[catId];
        var category = Categories.getById(catId) || {
          id: catId,
          type: type,
          name: 'Прочее',
          icon: type === 'expense' ? '📦' : '💰',
          color: '#94a3b8'
        };
        return {
          category: category,
          total: Utils.fromKopecks(k),
          totalKopecks: k,
          percent: (k / totalK) * 100
        };
      });

      items.sort(function (a, b) {
        return b.totalKopecks - a.totalKopecks;
      });

      return items;
    },

    getMonthlyBalanceSeries: function (monthsCount) {
      var count = monthsCount || 12;
      var now = new Date();
      var months = [];
      for (var i = count - 1; i >= 0; i--) {
        var dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
        var ym = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
        months.push({
          month: ym,
          year: dt.getFullYear(),
          monthIndex: dt.getMonth(),
          shortLabel: MONTH_NAMES_SHORT[dt.getMonth()],
          fullLabel: MONTH_NAMES_FULL[dt.getMonth()] + ' ' + dt.getFullYear(),
          balance: 0
        });
      }

      for (var j = 0; j < months.length; j++) {
        var mEnd = months[j].month + '-31';
        var sumK = 0;
        for (var k = 0; k < App.state.transactions.length; k++) {
          var t = App.state.transactions[k];
          if (t.date <= mEnd) {
            var valK = Utils.toKopecks(t.amount);
            sumK += t.type === 'income' ? valK : -valK;
          }
        }
        months[j].balance = Utils.fromKopecks(sumK);
      }

      return months;
    },

    getMonthlyCashflowSeries: function (monthsCount) {
      var count = monthsCount || 12;
      var now = new Date();
      var months = [];
      for (var i = count - 1; i >= 0; i--) {
        var dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
        var ym = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
        months.push({
          month: ym,
          shortLabel: MONTH_NAMES_SHORT[dt.getMonth()],
          fullLabel: MONTH_NAMES_FULL[dt.getMonth()] + ' ' + dt.getFullYear(),
          income: 0,
          expense: 0,
          balance: 0
        });
      }

      for (var j = 0; j < months.length; j++) {
        var ymPrefix = months[j].month;
        var mEnd = ymPrefix + '-31';
        var incK = 0;
        var expK = 0;
        var balK = 0;
        for (var k = 0; k < App.state.transactions.length; k++) {
          var t = App.state.transactions[k];
          var valK = Utils.toKopecks(t.amount);
          if (t.date.slice(0, 7) === ymPrefix) {
            if (t.type === 'income') incK += valK;
            else expK += valK;
          }
          if (t.date <= mEnd) {
            balK += t.type === 'income' ? valK : -valK;
          }
        }
        months[j].income = Utils.fromKopecks(incK);
        months[j].expense = Utils.fromKopecks(expK);
        months[j].balance = Utils.fromKopecks(balK);
      }

      return months;
    }
  };

  // ---------------------------------------------------------------------------
  // Charts (чистый SVG)
  // ---------------------------------------------------------------------------
  var Charts = {
    svgEl: function (tag, attrs) {
      var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (key) {
          el.setAttribute(key, String(attrs[key]));
        });
      }
      return el;
    },

    polarToCartesian: function (cx, cy, r, angleDeg) {
      var rad = ((angleDeg - 90) * Math.PI) / 180;
      return {
        x: cx + r * Math.cos(rad),
        y: cy + r * Math.sin(rad)
      };
    },

    describeDonutArc: function (cx, cy, rOuter, rInner, startAngle, endAngle) {
      var p1 = Charts.polarToCartesian(cx, cy, rOuter, startAngle);
      var p2 = Charts.polarToCartesian(cx, cy, rOuter, endAngle);
      var p3 = Charts.polarToCartesian(cx, cy, rInner, endAngle);
      var p4 = Charts.polarToCartesian(cx, cy, rInner, startAngle);
      var largeArc = endAngle - startAngle > 180 ? 1 : 0;

      return [
        'M', p1.x.toFixed(2), p1.y.toFixed(2),
        'A', rOuter, rOuter, 0, largeArc, 1, p2.x.toFixed(2), p2.y.toFixed(2),
        'L', p3.x.toFixed(2), p3.y.toFixed(2),
        'A', rInner, rInner, 0, largeArc, 0, p4.x.toFixed(2), p4.y.toFixed(2),
        'Z'
      ].join(' ');
    },

    renderDonut: function (container, items, emptyText) {
      container.innerHTML = '';

      if (!items || items.length === 0) {
        var empty = document.createElement('p');
        empty.className = 'empty-state';
        empty.textContent = emptyText;
        container.appendChild(empty);
        return;
      }

      var totalK = 0;
      items.forEach(function (item) {
        totalK += item.totalKopecks;
      });
      var total = Utils.fromKopecks(totalK);

      var svg = Charts.svgEl('svg', {
        viewBox: '0 0 200 200',
        class: 'chart-donut-svg',
        role: 'img',
        'aria-label': 'Диаграмма распределения по категориям'
      });

      var cx = 100;
      var cy = 100;
      var rOuter = 80;
      var rInner = 52;

      if (items.length === 1) {
        var single = items[0];
        var ring = Charts.svgEl('circle', {
          cx: cx,
          cy: cy,
          r: (rOuter + rInner) / 2,
          fill: 'none',
          stroke: single.category.color,
          'stroke-width': rOuter - rInner
        });
        var singleTitle = Charts.svgEl('title');
        singleTitle.textContent = single.category.name + ': ' + Utils.formatMoney(single.total) + ' (100.0 %)';
        ring.appendChild(singleTitle);
        svg.appendChild(ring);
      } else {
        var currentAngle = 0;
        items.forEach(function (item) {
          var sweep = (item.percent / 100) * 360;
          var endAngle = currentAngle + sweep;
          var path = Charts.svgEl('path', {
            d: Charts.describeDonutArc(cx, cy, rOuter, rInner, currentAngle, endAngle),
            fill: item.category.color
          });
          var title = Charts.svgEl('title');
          title.textContent = item.category.name + ': ' + Utils.formatMoney(item.total) + ' (' + item.percent.toFixed(1) + ' %)';
          path.appendChild(title);
          svg.appendChild(path);
          currentAngle = endAngle;
        });
      }

      var centerTotal = Charts.svgEl('text', {
        x: cx,
        y: cy - 2,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        class: 'chart-donut-total'
      });
      centerTotal.textContent = Utils.formatCompactMoney(total);
      svg.appendChild(centerTotal);

      var centerSub = Charts.svgEl('text', {
        x: cx,
        y: cy + 16,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        class: 'chart-donut-sub'
      });
      centerSub.textContent = 'Всего';
      svg.appendChild(centerSub);

      container.appendChild(svg);

      var legend = document.createElement('ul');
      legend.className = 'chart-legend';
      items.forEach(function (item) {
        var li = document.createElement('li');
        li.className = 'chart-legend__item';

        var dot = document.createElement('span');
        dot.className = 'chart-legend__dot';
        dot.style.backgroundColor = item.category.color;

        var name = document.createElement('span');
        name.className = 'chart-legend__name';
        name.textContent = item.category.icon + ' ' + item.category.name;
        name.title = item.category.name;

        var val = document.createElement('span');
        val.className = 'chart-legend__value';
        val.textContent = Utils.formatMoney(item.total);

        var pct = document.createElement('span');
        pct.className = 'chart-legend__percent';
        pct.textContent = item.percent.toFixed(1) + '%';

        li.appendChild(dot);
        li.appendChild(name);
        li.appendChild(val);
        li.appendChild(pct);
        legend.appendChild(li);
      });

      container.appendChild(legend);
    },

    renderBalanceChart: function (container, series) {
      container.innerHTML = '';

      if (App.state.transactions.length === 0) {
        var empty = document.createElement('p');
        empty.className = 'empty-state';
        empty.textContent = 'Пока нет операций';
        container.appendChild(empty);
        return;
      }

      var width = 760;
      var height = 250;
      var padLeft = 68;
      var padRight = 20;
      var padTop = 20;
      var padBottom = 34;
      var plotW = width - padLeft - padRight;
      var plotH = height - padTop - padBottom;

      var minVal = 0;
      var maxVal = 0;
      series.forEach(function (pt) {
        var candidates = [pt.income || 0, pt.expense || 0, pt.balance || 0];
        candidates.forEach(function (v) {
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        });
      });

      var yMin;
      var yMax;
      if (minVal === maxVal) {
        yMin = 0;
        yMax = 100;
      } else {
        var span = maxVal - minVal;
        var margin = span * 0.12;
        yMin = minVal < 0 ? minVal - margin : 0;
        yMax = maxVal + margin;
      }

      var yFor = function (val) {
        return padTop + ((yMax - val) / (yMax - yMin)) * plotH;
      };

      var groupW = plotW / series.length;
      var barW = Math.max(6, Math.min(16, (groupW - 10) / 2));
      var xCenter = function (idx) {
        return padLeft + (idx + 0.5) * groupW;
      };

      var svg = Charts.svgEl('svg', {
        viewBox: '0 0 ' + width + ' ' + height,
        class: 'chart-balance-svg',
        role: 'img',
        'aria-label': 'График доходов, расходов и баланса за 12 месяцев'
      });

      var gridCount = 4;
      for (var g = 0; g < gridCount; g++) {
        var ratio = g / (gridCount - 1);
        var valAtGrid = yMax - ratio * (yMax - yMin);
        var gy = padTop + ratio * plotH;

        svg.appendChild(Charts.svgEl('line', {
          x1: padLeft,
          y1: gy.toFixed(1),
          x2: width - padRight,
          y2: gy.toFixed(1),
          class: 'chart-grid-line'
        }));

        var yLabel = Charts.svgEl('text', {
          x: padLeft - 8,
          y: gy.toFixed(1),
          'text-anchor': 'end',
          'dominant-baseline': 'central',
          class: 'chart-axis-label'
        });
        yLabel.textContent = Utils.formatCompactMoney(valAtGrid);
        svg.appendChild(yLabel);
      }

      var zeroY = yFor(0);
      if (yMin < 0 && yMax > 0) {
        svg.appendChild(Charts.svgEl('line', {
          x1: padLeft,
          y1: zeroY.toFixed(1),
          x2: width - padRight,
          y2: zeroY.toFixed(1),
          class: 'chart-zero-line'
        }));
      }

      // Столбцы доходов и расходов
      series.forEach(function (pt, idx) {
        var cx = xCenter(idx);
        var incH = Math.max(0, zeroY - yFor(pt.income || 0));
        if (incH > 0) {
          var incRect = Charts.svgEl('rect', {
            x: (cx - barW - 1).toFixed(1),
            y: yFor(pt.income || 0).toFixed(1),
            width: barW.toFixed(1),
            height: incH.toFixed(1),
            rx: 2,
            class: 'chart-bar-income'
          });
          var incTitle = Charts.svgEl('title');
          incTitle.textContent = pt.fullLabel + ' — Доходы: ' + Utils.formatMoney(pt.income || 0);
          incRect.appendChild(incTitle);
          svg.appendChild(incRect);
        }

        var expH = Math.max(0, zeroY - yFor(pt.expense || 0));
        if (expH > 0) {
          var expRect = Charts.svgEl('rect', {
            x: (cx + 1).toFixed(1),
            y: yFor(pt.expense || 0).toFixed(1),
            width: barW.toFixed(1),
            height: expH.toFixed(1),
            rx: 2,
            class: 'chart-bar-expense'
          });
          var expTitle = Charts.svgEl('title');
          expTitle.textContent = pt.fullLabel + ' — Расходы: ' + Utils.formatMoney(pt.expense || 0);
          expRect.appendChild(expTitle);
          svg.appendChild(expRect);
        }
      });

      // Линия накопительного баланса
      var polyPoints = series.map(function (pt, idx) {
        return xCenter(idx).toFixed(1) + ',' + yFor(pt.balance).toFixed(1);
      }).join(' ');

      svg.appendChild(Charts.svgEl('polyline', {
        points: polyPoints,
        class: 'chart-balance-line'
      }));

      series.forEach(function (pt, idx) {
        var cx = xCenter(idx);
        var cy = yFor(pt.balance);

        var xLabel = Charts.svgEl('text', {
          x: cx.toFixed(1),
          y: height - 10,
          'text-anchor': 'middle',
          class: 'chart-axis-label'
        });
        xLabel.textContent = pt.shortLabel;
        svg.appendChild(xLabel);

        var circle = Charts.svgEl('circle', {
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: 4,
          class: 'chart-balance-point'
        });
        var title = Charts.svgEl('title');
        title.textContent = pt.fullLabel + ' — Баланс: ' + Utils.formatMoney(pt.balance);
        circle.appendChild(title);
        svg.appendChild(circle);
      });

      container.appendChild(svg);

      var legend = document.createElement('div');
      legend.className = 'chart-combo-legend';
      [
        { label: 'Доходы', color: 'var(--income)' },
        { label: 'Расходы', color: 'var(--expense)' },
        { label: 'Баланс', color: 'var(--savings)' }
      ].forEach(function (item) {
        var span = document.createElement('span');
        span.className = 'chart-combo-legend__item';
        var sw = document.createElement('span');
        sw.className = 'chart-combo-legend__swatch';
        sw.style.backgroundColor = item.color;
        span.appendChild(sw);
        span.appendChild(document.createTextNode(item.label));
        legend.appendChild(span);
      });
      container.appendChild(legend);
    }
  };

  // ---------------------------------------------------------------------------
  // UI
  // ---------------------------------------------------------------------------
  var UI = {
    els: {},
    modalStack: [],

    cacheElements: function () {
      UI.els = {
        html: document.documentElement,
        authScreen: document.getElementById('auth-screen'),
        appShell: document.getElementById('app-shell'),
        authTabLogin: document.getElementById('auth-tab-login'),
        authTabRegister: document.getElementById('auth-tab-register'),
        authForm: document.getElementById('auth-form'),
        authUsername: document.getElementById('auth-username'),
        authPassword: document.getElementById('auth-password'),
        authConfirmGroup: document.getElementById('auth-confirm-group'),
        authPasswordConfirm: document.getElementById('auth-password-confirm'),
        authError: document.getElementById('auth-error'),
        authSubmit: document.getElementById('auth-submit'),
        userPanel: document.getElementById('user-panel'),
        userName: document.getElementById('user-name'),
        btnLogout: document.getElementById('btn-logout'),
        navLinks: document.querySelectorAll('.app-nav__link'),
        periodControls: document.getElementById('period-controls'),
        pageHome: document.getElementById('page-home'),
        pageTransactions: document.getElementById('page-transactions'),
        pageAnalytics: document.getElementById('page-analytics'),
        recentTransactionsList: document.getElementById('recent-transactions-list'),
        recentEmpty: document.getElementById('recent-empty'),
        balanceValue: document.getElementById('balance-value'),
        themeToggle: document.getElementById('theme-toggle'),
        btnOpenSettings: document.getElementById('btn-open-settings'),
        btnAddIncome: document.getElementById('btn-add-income'),
        btnAddExpense: document.getElementById('btn-add-expense'),
        periodTabs: document.querySelectorAll('.period-tab'),
        periodPrev: document.getElementById('period-prev'),
        periodNext: document.getElementById('period-next'),
        periodLabel: document.getElementById('period-label'),
        summaryIncome: document.getElementById('summary-income'),
        summaryExpense: document.getElementById('summary-expense'),
        summaryNet: document.getElementById('summary-net'),
        kpiRingExpense: document.getElementById('kpi-ring-expense'),
        kpiRingNet: document.getElementById('kpi-ring-net'),
        kpiBars: document.getElementById('kpi-bars'),
        tableExpenses: document.getElementById('table-expenses'),
        tableIncome: document.getElementById('table-income'),
        chartExpenses: document.getElementById('chart-expenses'),
        chartIncome: document.getElementById('chart-income'),
        chartBalance: document.getElementById('chart-balance'),
        filterType: document.getElementById('filter-type'),
        filterCategory: document.getElementById('filter-category'),
        filterDateFrom: document.getElementById('filter-date-from'),
        filterDateTo: document.getElementById('filter-date-to'),
        btnResetFilters: document.getElementById('btn-reset-filters'),
        transactionsList: document.getElementById('transactions-list'),
        historyEmpty: document.getElementById('history-empty'),

        modalTransaction: document.getElementById('modal-transaction'),
        txModalTitle: document.getElementById('transaction-modal-title'),
        txForm: document.getElementById('transaction-form'),
        txId: document.getElementById('tx-id'),
        txTypeRadios: document.querySelectorAll('input[name="tx-type"]'),
        txAmount: document.getElementById('tx-amount'),
        txCategory: document.getElementById('tx-category'),
        txDate: document.getElementById('tx-date'),
        txComment: document.getElementById('tx-comment'),
        txError: document.getElementById('tx-error'),
        txCancel: document.getElementById('tx-cancel'),

        modalSettings: document.getElementById('modal-settings'),
        settingsClose: document.getElementById('settings-close'),
        catForm: document.getElementById('category-form'),
        catId: document.getElementById('cat-id'),
        catType: document.getElementById('cat-type'),
        catName: document.getElementById('cat-name'),
        catIcon: document.getElementById('cat-icon'),
        catColor: document.getElementById('cat-color'),
        catError: document.getElementById('cat-error'),
        catSubmit: document.getElementById('cat-submit'),
        catCancelEdit: document.getElementById('cat-cancel-edit'),
        catExpenseList: document.getElementById('categories-expense-list'),
        catIncomeList: document.getElementById('categories-income-list'),
        btnExport: document.getElementById('btn-export'),
        btnImport: document.getElementById('btn-import'),
        btnResetData: document.getElementById('btn-reset-data'),
        importFile: document.getElementById('import-file'),

        modalConfirm: document.getElementById('modal-confirm'),
        confirmTitle: document.getElementById('confirm-title'),
        confirmText: document.getElementById('confirm-text'),
        confirmOk: document.getElementById('confirm-ok'),
        confirmCancel: document.getElementById('confirm-cancel'),

        toastContainer: document.getElementById('toast-container')
      };
    },

    init: function () {
      UI.cacheElements();
      UI.applyTheme(App.state.settings.theme);
      UI.bindEvents();
      UI.setPage(UI.pageFromHash(), false);
      UI.renderAll();
    },

    pageFromHash: function () {
      var hash = (window.location.hash || '').replace(/^#/, '');
      if (hash === 'transactions' || hash === 'analytics' || hash === 'home') {
        return hash;
      }
      return 'home';
    },

    setPage: function (page, updateHash) {
      var resolved = (page === 'transactions' || page === 'analytics') ? page : 'home';
      App.state.page = resolved;

      UI.els.pageHome.hidden = resolved !== 'home';
      UI.els.pageTransactions.hidden = resolved !== 'transactions';
      UI.els.pageAnalytics.hidden = resolved !== 'analytics';
      UI.els.periodControls.hidden = resolved === 'transactions';

      UI.els.navLinks.forEach(function (link) {
        var active = link.dataset.page === resolved;
        link.classList.toggle('is-active', active);
        if (active) {
          link.setAttribute('aria-current', 'page');
        } else {
          link.removeAttribute('aria-current');
        }
      });

      if (updateHash && window.location.hash !== '#' + resolved) {
        window.location.hash = '#' + resolved;
      }
    },

    applyTheme: function (theme) {
      var resolved = theme === 'dark' ? 'dark' : 'light';
      UI.els.html.setAttribute('data-theme', resolved);
      UI.els.themeToggle.textContent = resolved === 'dark' ? '☀️' : '🌙';
    },

    renderAll: function () {
      UI.renderBalance();
      UI.renderPeriodLabel();
      UI.renderSummary();
      UI.renderCharts();
      UI.renderCategorySelects();
      UI.renderRecent();
      UI.renderHistory();
      UI.renderSettingsLists();
    },

    renderBalance: function () {
      var balance = Transactions.getBalance();
      var el = UI.els.balanceValue;
      el.textContent = Utils.formatMoney(balance);
      el.classList.remove('balance-block__value--income', 'balance-block__value--expense');
      el.classList.add(balance >= 0 ? 'balance-block__value--income' : 'balance-block__value--expense');
    },

    renderPeriodLabel: function () {
      var p = App.state.period;
      var range = Utils.periodRange(p.kind, p.offset);
      UI.els.periodLabel.textContent = range.label;

      var isAll = p.kind === 'all';
      UI.els.periodPrev.disabled = isAll;
      UI.els.periodNext.disabled = isAll;

      UI.els.periodTabs.forEach(function (btn) {
        var active = btn.dataset.period === p.kind;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    },

    renderSummary: function () {
      var range = Utils.periodRange(App.state.period.kind, App.state.period.offset);
      var summary = Transactions.getSummary(range);
      UI.els.summaryIncome.textContent = Utils.formatMoney(summary.income);
      UI.els.summaryExpense.textContent = Utils.formatMoney(summary.expense);
      UI.els.summaryNet.textContent = Utils.formatMoney(summary.net);
      UI.els.summaryNet.classList.remove('kpi-card__value--net', 'kpi-card__value--expense');
      UI.els.summaryNet.classList.add(summary.net >= 0 ? 'kpi-card__value--net' : 'kpi-card__value--expense');

      var expPct = summary.income > 0 ? Utils.clamp((summary.expense / summary.income) * 100, 0, 100) : (summary.expense > 0 ? 100 : 0);
      var netPct = summary.income > 0 ? Utils.clamp((summary.net / summary.income) * 100, 0, 100) : 0;
      UI.renderMiniRing(UI.els.kpiRingExpense, expPct, 'var(--expense)');
      UI.renderMiniRing(UI.els.kpiRingNet, netPct, summary.net >= 0 ? 'var(--savings)' : 'var(--expense)');
      UI.renderKpiBars(summary);
    },

    renderMiniRing: function (container, percent, strokeColor) {
      container.innerHTML = '';
      var r = 21;
      var c = 2 * Math.PI * r;
      var offset = c * (1 - Utils.clamp(percent, 0, 100) / 100);
      var svg = Charts.svgEl('svg', { viewBox: '0 0 54 54', width: 54, height: 54, 'aria-hidden': 'true' });
      svg.appendChild(Charts.svgEl('circle', {
        cx: 27, cy: 27, r: r, fill: 'none', stroke: 'var(--border)', 'stroke-width': 5
      }));
      svg.appendChild(Charts.svgEl('circle', {
        cx: 27, cy: 27, r: r, fill: 'none', stroke: strokeColor, 'stroke-width': 5,
        'stroke-dasharray': c.toFixed(2), 'stroke-dashoffset': offset.toFixed(2),
        'stroke-linecap': 'round', transform: 'rotate(-90 27 27)'
      }));
      var txt = Charts.svgEl('text', {
        x: 27, y: 27, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'kpi-ring-text'
      });
      txt.textContent = Math.round(percent) + '%';
      svg.appendChild(txt);
      container.appendChild(svg);
    },

    renderKpiBars: function (summary) {
      var container = UI.els.kpiBars;
      container.innerHTML = '';
      var maxVal = Math.max(summary.income, summary.expense, Math.abs(summary.net), 1);
      var rows = [
        { label: 'Доходы', value: summary.income, cls: 'kpi-bar-fill--income' },
        { label: 'Расходы', value: summary.expense, cls: 'kpi-bar-fill--expense' },
        { label: 'Итог', value: summary.net, cls: summary.net >= 0 ? 'kpi-bar-fill--net' : 'kpi-bar-fill--expense' }
      ];
      rows.forEach(function (row) {
        var rowEl = document.createElement('div');
        rowEl.className = 'kpi-bar-row';

        var lbl = document.createElement('span');
        lbl.className = 'kpi-bar-label';
        lbl.textContent = row.label;

        var track = document.createElement('div');
        track.className = 'kpi-bar-track';

        var fill = document.createElement('div');
        fill.className = 'kpi-bar-fill ' + row.cls;
        var pct = Math.max(0, (Math.abs(row.value) / maxVal) * 100);
        fill.style.width = (row.value === 0 ? 0 : Math.max(4, pct * 0.68)) + '%';

        var val = document.createElement('span');
        val.className = 'kpi-bar-val';
        val.textContent = Utils.formatMoney(row.value);

        track.appendChild(fill);
        track.appendChild(val);
        rowEl.appendChild(lbl);
        rowEl.appendChild(track);
        container.appendChild(rowEl);
      });
    },

    renderCategoryTable: function (container, items, emptyText, totalLabel) {
      container.innerHTML = '';
      if (!items || items.length === 0) {
        var empty = document.createElement('p');
        empty.className = 'empty-state';
        empty.textContent = emptyText;
        container.appendChild(empty);
        return;
      }

      var table = document.createElement('table');
      table.className = 'cat-table';

      var thead = document.createElement('thead');
      thead.innerHTML = '<tr><th>Категория</th><th class="num">%</th><th class="num">Сумма</th></tr>';
      table.appendChild(thead);

      var tbody = document.createElement('tbody');
      var totalK = 0;
      items.forEach(function (item) {
        totalK += item.totalKopecks;
        var tr = document.createElement('tr');

        var tdCat = document.createElement('td');
        var cell = document.createElement('div');
        cell.className = 'cat-cell';
        var badge = document.createElement('span');
        badge.className = 'cat-badge';
        badge.style.backgroundColor = item.category.color;
        badge.textContent = item.category.icon;
        var name = document.createElement('span');
        name.className = 'cat-cell__name';
        name.textContent = item.category.name;
        name.title = item.category.name;
        cell.appendChild(badge);
        cell.appendChild(name);
        tdCat.appendChild(cell);

        var tdPct = document.createElement('td');
        tdPct.className = 'num';
        tdPct.textContent = item.percent.toFixed(0) + '%';

        var tdAmt = document.createElement('td');
        tdAmt.className = 'num';
        tdAmt.textContent = Utils.formatMoney(item.total);

        tr.appendChild(tdCat);
        tr.appendChild(tdPct);
        tr.appendChild(tdAmt);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);

      var tfoot = document.createElement('tfoot');
      var footTr = document.createElement('tr');
      var footLabel = document.createElement('td');
      footLabel.colSpan = 2;
      footLabel.textContent = totalLabel;
      var footSum = document.createElement('td');
      footSum.className = 'num';
      footSum.textContent = Utils.formatMoney(Utils.fromKopecks(totalK));
      footTr.appendChild(footLabel);
      footTr.appendChild(footSum);
      tfoot.appendChild(footTr);
      table.appendChild(tfoot);

      container.appendChild(table);
    },

    renderCharts: function () {
      var range = Utils.periodRange(App.state.period.kind, App.state.period.offset);
      var expItems = Transactions.getByCategory('expense', range);
      var incItems = Transactions.getByCategory('income', range);

      UI.renderCategoryTable(UI.els.tableExpenses, expItems, 'Нет данных за выбранный период', 'Итого расходы');
      UI.renderCategoryTable(UI.els.tableIncome, incItems, 'Нет данных за выбранный период', 'Итого доходы');

      Charts.renderDonut(UI.els.chartExpenses, expItems, 'Нет данных за выбранный период');
      Charts.renderDonut(UI.els.chartIncome, incItems, 'Нет данных за выбранный период');

      var series = Transactions.getMonthlyCashflowSeries(12);
      Charts.renderBalanceChart(UI.els.chartBalance, series);
    },

    renderCategorySelects: function () {
      // Фильтр категорий в истории
      var filterSelect = UI.els.filterCategory;
      var currentFilterCat = App.state.filters.categoryId;
      var filterType = App.state.filters.type;

      filterSelect.innerHTML = '';
      var allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = 'Все категории';
      filterSelect.appendChild(allOpt);

      var catsForFilter = filterType === 'all'
        ? Categories.getAll()
        : Categories.getByType(filterType);

      catsForFilter.forEach(function (c) {
        var opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.icon + ' ' + c.name;
        filterSelect.appendChild(opt);
      });

      var hasOption = catsForFilter.some(function (c) {
        return c.id === currentFilterCat;
      });
      if (!hasOption) {
        App.state.filters.categoryId = 'all';
      }
      filterSelect.value = App.state.filters.categoryId;
    },

    populateTxCategorySelect: function (type, selectedCategoryId) {
      var select = UI.els.txCategory;
      select.innerHTML = '';
      var cats = Categories.getByType(type);
      cats.forEach(function (c) {
        var opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.icon + ' ' + c.name;
        select.appendChild(opt);
      });
      if (selectedCategoryId && cats.some(function (c) { return c.id === selectedCategoryId; })) {
        select.value = selectedCategoryId;
      } else if (cats.length > 0) {
        select.value = cats[0].id;
      }
    },

    createTransactionItem: function (tx) {
      var fallbackId = tx.type === 'expense' ? 'exp-other' : 'inc-other';
      var cat = Categories.getById(tx.categoryId) || Categories.getById(fallbackId) || {
        icon: tx.type === 'expense' ? '📦' : '💰',
        name: 'Прочее'
      };

      var li = document.createElement('li');
      li.className = 'transaction';
      li.dataset.id = tx.id;

      var iconEl = document.createElement('span');
      iconEl.className = 'transaction__icon';
      iconEl.setAttribute('aria-hidden', 'true');
      iconEl.textContent = cat.icon;

      var mainEl = document.createElement('div');
      mainEl.className = 'transaction__main';

      var topEl = document.createElement('div');
      topEl.className = 'transaction__top';

      var catEl = document.createElement('span');
      catEl.className = 'transaction__category';
      catEl.textContent = cat.name;

      var dateEl = document.createElement('span');
      dateEl.className = 'transaction__date';
      dateEl.textContent = Utils.formatDate(tx.date);

      topEl.appendChild(catEl);
      topEl.appendChild(dateEl);
      mainEl.appendChild(topEl);

      if (tx.comment) {
        var commentEl = document.createElement('div');
        commentEl.className = 'transaction__comment';
        commentEl.textContent = tx.comment;
        commentEl.title = tx.comment;
        mainEl.appendChild(commentEl);
      }

      var rightEl = document.createElement('div');
      rightEl.className = 'transaction__right';

      var amountEl = document.createElement('span');
      amountEl.className = 'transaction__amount ' + (
        tx.type === 'income' ? 'transaction__amount--income' : 'transaction__amount--expense'
      );
      amountEl.textContent = (tx.type === 'income' ? '+' : '−') + Utils.formatMoney(tx.amount);

      var actionsEl = document.createElement('div');
      actionsEl.className = 'transaction__actions';

      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-btn icon-btn--sm';
      editBtn.dataset.action = 'edit';
      editBtn.setAttribute('aria-label', 'Редактировать операцию');
      editBtn.textContent = '✏️';

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn icon-btn--sm';
      delBtn.dataset.action = 'delete';
      delBtn.setAttribute('aria-label', 'Удалить операцию');
      delBtn.textContent = '🗑️';

      actionsEl.appendChild(editBtn);
      actionsEl.appendChild(delBtn);

      rightEl.appendChild(amountEl);
      rightEl.appendChild(actionsEl);

      li.appendChild(iconEl);
      li.appendChild(mainEl);
      li.appendChild(rightEl);
      return li;
    },

    renderRecent: function () {
      var list = UI.els.recentTransactionsList;
      var emptyEl = UI.els.recentEmpty;
      list.innerHTML = '';

      var recent = Transactions.getAll().slice(0, 5);
      if (recent.length === 0) {
        emptyEl.textContent = 'Пока нет операций. Добавьте первый доход или расход.';
        emptyEl.hidden = false;
        return;
      }

      emptyEl.hidden = true;
      var frag = document.createDocumentFragment();
      recent.forEach(function (tx) {
        frag.appendChild(UI.createTransactionItem(tx));
      });
      list.appendChild(frag);
    },

    renderHistory: function () {
      var list = UI.els.transactionsList;
      var emptyEl = UI.els.historyEmpty;
      var f = App.state.filters;

      UI.els.filterType.value = f.type;
      UI.els.filterDateFrom.value = f.from;
      UI.els.filterDateTo.value = f.to;

      list.innerHTML = '';

      if (f.from && f.to && f.from > f.to) {
        emptyEl.textContent = 'Начальная дата позже конечной';
        emptyEl.hidden = false;
        return;
      }

      var allCount = App.state.transactions.length;
      if (allCount === 0) {
        emptyEl.textContent = 'Пока нет операций. Добавьте первый доход или расход.';
        emptyEl.hidden = false;
        return;
      }

      var filtered = Transactions.getFiltered(f);
      if (filtered.length === 0) {
        emptyEl.textContent = 'Ничего не найдено. Измените фильтры.';
        emptyEl.hidden = false;
        return;
      }

      emptyEl.hidden = true;
      var frag = document.createDocumentFragment();

      filtered.forEach(function (tx) {
        frag.appendChild(UI.createTransactionItem(tx));
      });

      list.appendChild(frag);
    },

    renderSettingsLists: function () {
      UI.renderCategoryList(UI.els.catExpenseList, Categories.getByType('expense'));
      UI.renderCategoryList(UI.els.catIncomeList, Categories.getByType('income'));
    },

    renderCategoryList: function (listEl, categories) {
      listEl.innerHTML = '';
      var frag = document.createDocumentFragment();

      categories.forEach(function (cat) {
        var li = document.createElement('li');
        li.className = 'category-item';
        li.dataset.id = cat.id;

        var colorDot = document.createElement('span');
        colorDot.className = 'category-item__color';
        colorDot.style.backgroundColor = cat.color;

        var iconEl = document.createElement('span');
        iconEl.className = 'category-item__icon';
        iconEl.textContent = cat.icon;

        var nameEl = document.createElement('span');
        nameEl.className = 'category-item__name';
        nameEl.textContent = cat.name;
        nameEl.title = cat.name;

        li.appendChild(colorDot);
        li.appendChild(iconEl);
        li.appendChild(nameEl);

        if (cat.isDefault) {
          var badge = document.createElement('span');
          badge.className = 'category-item__badge';
          badge.textContent = 'базовая';
          li.appendChild(badge);
        } else {
          var actions = document.createElement('div');
          actions.className = 'category-item__actions';

          var editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'icon-btn icon-btn--sm';
          editBtn.dataset.action = 'edit-cat';
          editBtn.setAttribute('aria-label', 'Редактировать категорию ' + cat.name);
          editBtn.textContent = '✏️';

          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'icon-btn icon-btn--sm';
          delBtn.dataset.action = 'delete-cat';
          delBtn.setAttribute('aria-label', 'Удалить категорию ' + cat.name);
          delBtn.textContent = '🗑️';

          actions.appendChild(editBtn);
          actions.appendChild(delBtn);
          li.appendChild(actions);
        }

        frag.appendChild(li);
      });

      listEl.appendChild(frag);
    },

    getFocusableElements: function (container) {
      var nodes = container.querySelectorAll(
        'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      return Array.prototype.filter.call(nodes, function (el) {
        return !el.hidden && el.offsetParent !== null;
      });
    },

    openModal: function (modalEl, focusTarget, onCancel) {
      var opener = document.activeElement;
      modalEl.hidden = false;
      document.body.classList.add('modal-open');
      UI.modalStack.push({
        modalEl: modalEl,
        openerEl: opener,
        onCancel: onCancel || null
      });

      var target = focusTarget;
      if (!target) {
        var focusables = UI.getFocusableElements(modalEl);
        target = focusables[0] || null;
      }
      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    },

    closeModal: function (modalEl, skipCancelCallback) {
      var idx = -1;
      for (var i = UI.modalStack.length - 1; i >= 0; i--) {
        if (UI.modalStack[i].modalEl === modalEl) {
          idx = i;
          break;
        }
      }
      if (idx === -1) {
        modalEl.hidden = true;
        return;
      }

      var entry = UI.modalStack.splice(idx, 1)[0];
      modalEl.hidden = true;

      if (UI.modalStack.length === 0) {
        document.body.classList.remove('modal-open');
      }

      if (!skipCancelCallback && typeof entry.onCancel === 'function') {
        entry.onCancel();
      }

      if (entry.openerEl && document.contains(entry.openerEl) && typeof entry.openerEl.focus === 'function') {
        entry.openerEl.focus();
      }
    },

    openTransactionModal: function (type, transaction) {
      UI.els.txError.hidden = true;
      UI.els.txError.textContent = '';

      if (transaction) {
        App.state.editingTransactionId = transaction.id;
        UI.els.txModalTitle.textContent = 'Редактирование операции';
        UI.els.txId.value = transaction.id;
        UI.setTxTypeRadio(transaction.type);
        UI.els.txAmount.value = String(transaction.amount);
        UI.populateTxCategorySelect(transaction.type, transaction.categoryId);
        UI.els.txDate.value = transaction.date;
        UI.els.txComment.value = transaction.comment || '';
      } else {
        App.state.editingTransactionId = null;
        var initialType = type === 'income' ? 'income' : 'expense';
        UI.els.txModalTitle.textContent = initialType === 'income' ? 'Новый доход' : 'Новый расход';
        UI.els.txId.value = '';
        UI.setTxTypeRadio(initialType);
        UI.els.txAmount.value = '';
        UI.populateTxCategorySelect(initialType);
        UI.els.txDate.value = Utils.todayISO();
        UI.els.txComment.value = '';
      }

      UI.openModal(UI.els.modalTransaction, UI.els.txAmount);
    },

    setTxTypeRadio: function (type) {
      UI.els.txTypeRadios.forEach(function (r) {
        r.checked = r.value === type;
      });
    },

    getSelectedTxType: function () {
      for (var i = 0; i < UI.els.txTypeRadios.length; i++) {
        if (UI.els.txTypeRadios[i].checked) {
          return UI.els.txTypeRadios[i].value;
        }
      }
      return 'expense';
    },

    openSettings: function () {
      UI.resetCategoryForm();
      UI.renderSettingsLists();
      UI.openModal(UI.els.modalSettings, UI.els.catName);
    },

    resetCategoryForm: function () {
      App.state.editingCategoryId = null;
      UI.els.catId.value = '';
      UI.els.catType.disabled = false;
      UI.els.catType.value = 'expense';
      UI.els.catName.value = '';
      UI.els.catIcon.value = '';
      UI.els.catColor.value = '#3b82f6';
      UI.els.catError.hidden = true;
      UI.els.catError.textContent = '';
      UI.els.catSubmit.textContent = 'Добавить категорию';
      UI.els.catCancelEdit.hidden = true;
    },

    confirm: function (opts) {
      return new Promise(function (resolve) {
        var settled = false;
        var finish = function (result) {
          if (settled) return;
          settled = true;
          resolve(result);
        };

        UI.els.confirmTitle.textContent = opts.title || 'Подтверждение';
        UI.els.confirmText.textContent = opts.text || '';
        UI.els.confirmOk.textContent = opts.okLabel || 'ОК';
        UI.els.confirmOk.className = opts.danger ? 'btn btn--danger' : 'btn btn--primary';

        var onOk = function () {
          UI.els.confirmOk.removeEventListener('click', onOk);
          UI.els.confirmCancel.removeEventListener('click', onCancelBtn);
          UI.closeModal(UI.els.modalConfirm, true);
          finish(true);
        };

        var onCancelBtn = function () {
          UI.els.confirmOk.removeEventListener('click', onOk);
          UI.els.confirmCancel.removeEventListener('click', onCancelBtn);
          UI.closeModal(UI.els.modalConfirm, true);
          finish(false);
        };

        UI.els.confirmOk.addEventListener('click', onOk);
        UI.els.confirmCancel.addEventListener('click', onCancelBtn);

        UI.openModal(UI.els.modalConfirm, UI.els.confirmCancel, function () {
          UI.els.confirmOk.removeEventListener('click', onOk);
          UI.els.confirmCancel.removeEventListener('click', onCancelBtn);
          finish(false);
        });
      });
    },

    toast: function (message, kind) {
      var container = UI.els.toastContainer;
      while (container.children.length >= 3) {
        container.removeChild(container.firstElementChild);
      }

      var toastEl = document.createElement('div');
      toastEl.className = 'toast toast--' + (kind || 'info');
      toastEl.textContent = message;

      var timer = setTimeout(function () {
        if (toastEl.parentNode) {
          toastEl.parentNode.removeChild(toastEl);
        }
      }, 3500);

      toastEl.addEventListener('click', function () {
        clearTimeout(timer);
        if (toastEl.parentNode) {
          toastEl.parentNode.removeChild(toastEl);
        }
      });

      container.appendChild(toastEl);
    },

    bindEvents: function () {
      // Навигация между страницами
      UI.els.navLinks.forEach(function (link) {
        link.addEventListener('click', function (e) {
          e.preventDefault();
          UI.setPage(link.dataset.page, true);
        });
      });

      window.addEventListener('hashchange', function () {
        UI.setPage(UI.pageFromHash(), false);
      });

      // Аутентификация
      var setAuthMode = function (mode) {
        App.state.authMode = mode === 'register' ? 'register' : 'login';
        var isReg = App.state.authMode === 'register';
        UI.els.authTabLogin.classList.toggle('is-active', !isReg);
        UI.els.authTabLogin.setAttribute('aria-selected', isReg ? 'false' : 'true');
        UI.els.authTabRegister.classList.toggle('is-active', isReg);
        UI.els.authTabRegister.setAttribute('aria-selected', isReg ? 'true' : 'false');
        UI.els.authConfirmGroup.hidden = !isReg;
        UI.els.authPassword.setAttribute('autocomplete', isReg ? 'new-password' : 'current-password');
        UI.els.authSubmit.textContent = isReg ? 'Зарегистрироваться' : 'Войти';
        UI.els.authError.hidden = true;
        UI.els.authError.textContent = '';
      };

      UI.setAuthMode = setAuthMode;

      UI.els.authTabLogin.addEventListener('click', function () {
        setAuthMode('login');
        UI.els.authUsername.focus();
      });

      UI.els.authTabRegister.addEventListener('click', function () {
        setAuthMode('register');
        UI.els.authUsername.focus();
      });

      UI.els.authForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var mode = App.state.authMode || 'login';
        var username = UI.els.authUsername.value.trim();
        var password = UI.els.authPassword.value;
        var confirmPwd = UI.els.authPasswordConfirm.value;

        var showAuthErr = function (msg) {
          UI.els.authError.textContent = msg;
          UI.els.authError.hidden = false;
        };

        if (username.length < 3 || username.length > 30) {
          showAuthErr('Логин должен быть от 3 до 30 символов');
          UI.els.authUsername.focus();
          return;
        }
        if (password.length < 6) {
          showAuthErr('Пароль должен быть не короче 6 символов');
          UI.els.authPassword.focus();
          return;
        }
        if (mode === 'register' && password !== confirmPwd) {
          showAuthErr('Пароли не совпадают');
          UI.els.authPasswordConfirm.focus();
          return;
        }

        UI.els.authError.hidden = true;
        UI.els.authSubmit.disabled = true;

        var endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
        Api.request('POST', endpoint, { username: username, password: password })
          .then(function () {
            UI.els.authPassword.value = '';
            UI.els.authPasswordConfirm.value = '';
            return App.loadBackendState();
          })
          .then(function () {
            UI.toast(mode === 'register' ? 'Регистрация выполнена' : 'Добро пожаловать!', 'success');
          })
          .catch(function (err) {
            showAuthErr(err.message || 'Ошибка авторизации');
          })
          .finally(function () {
            UI.els.authSubmit.disabled = false;
          });
      });

      UI.els.btnLogout.addEventListener('click', function () {
        Api.request('POST', '/api/auth/logout')
          .catch(function () { /* игнорируем */ })
          .finally(function () {
            App.state.user = null;
            App.state.transactions = [];
            App.state.categories = DEFAULT_CATEGORIES.map(function (c) { return Object.assign({}, c); });
            App.state.period = { kind: 'month', offset: 0 };
            App.state.filters = { type: 'all', categoryId: 'all', from: '', to: '' };
            UI.showAuthScreen('login');
            UI.toast('Вы вышли из аккаунта', 'info');
          });
      });

      // Переключение темы
      UI.els.themeToggle.addEventListener('click', function () {
        var next = App.state.settings.theme === 'dark' ? 'light' : 'dark';
        App.state.settings.theme = next;
        UI.applyTheme(next);
        if (Api.isBackend) {
          Api.request('PATCH', '/api/settings', { theme: next }).catch(function (err) {
            UI.toast(err.message || 'Не удалось сохранить тему', 'error');
          });
        } else {
          Storage.save(STORAGE_KEYS.settings, App.state.settings);
        }
      });

      // Настройки
      UI.els.btnOpenSettings.addEventListener('click', function () {
        UI.openSettings();
      });

      UI.els.settingsClose.addEventListener('click', function () {
        UI.closeModal(UI.els.modalSettings);
      });

      // Быстрые действия
      UI.els.btnAddIncome.addEventListener('click', function () {
        UI.openTransactionModal('income');
      });

      UI.els.btnAddExpense.addEventListener('click', function () {
        UI.openTransactionModal('expense');
      });

      // Переключение типа в форме операции
      UI.els.txTypeRadios.forEach(function (radio) {
        radio.addEventListener('change', function () {
          if (radio.checked) {
            UI.populateTxCategorySelect(radio.value);
          }
        });
      });

      // Отмена и submit формы операции
      UI.els.txCancel.addEventListener('click', function () {
        UI.closeModal(UI.els.modalTransaction);
      });

      UI.els.txForm.addEventListener('submit', function (e) {
        e.preventDefault();
        UI.handleTransactionSubmit();
      });

      // Периоды
      UI.els.periodTabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          App.state.period.kind = tab.dataset.period;
          App.state.period.offset = 0;
          UI.renderPeriodLabel();
          UI.renderSummary();
          UI.renderCharts();
        });
      });

      UI.els.periodPrev.addEventListener('click', function () {
        if (App.state.period.kind === 'all') return;
        App.state.period.offset -= 1;
        UI.renderPeriodLabel();
        UI.renderSummary();
        UI.renderCharts();
      });

      UI.els.periodNext.addEventListener('click', function () {
        if (App.state.period.kind === 'all') return;
        App.state.period.offset += 1;
        UI.renderPeriodLabel();
        UI.renderSummary();
        UI.renderCharts();
      });

      // Фильтры истории
      UI.els.filterType.addEventListener('change', function () {
        App.state.filters.type = UI.els.filterType.value;
        UI.renderCategorySelects();
        UI.renderHistory();
      });

      UI.els.filterCategory.addEventListener('change', function () {
        App.state.filters.categoryId = UI.els.filterCategory.value;
        UI.renderHistory();
      });

      UI.els.filterDateFrom.addEventListener('change', function () {
        App.state.filters.from = UI.els.filterDateFrom.value;
        UI.renderHistory();
      });

      UI.els.filterDateTo.addEventListener('change', function () {
        App.state.filters.to = UI.els.filterDateTo.value;
        UI.renderHistory();
      });

      UI.els.btnResetFilters.addEventListener('click', function () {
        App.state.filters = { type: 'all', categoryId: 'all', from: '', to: '' };
        UI.renderCategorySelects();
        UI.renderHistory();
      });

      // Делегирование в списке операций (история и последние операции)
      var handleTxListClick = function (e) {
        var btn = e.target.closest('button[data-action]');
        if (!btn) return;
        var row = btn.closest('li.transaction');
        if (!row) return;
        var txId = row.dataset.id;
        var tx = Transactions.getById(txId);
        if (!tx) return;

        if (btn.dataset.action === 'edit') {
          UI.openTransactionModal(tx.type, tx);
        } else if (btn.dataset.action === 'delete') {
          UI.confirm({
            title: 'Удалить операцию?',
            text: 'Операция будет удалена безвозвратно.',
            okLabel: 'Удалить',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            var applyRemove = function () {
              UI.renderBalance();
              UI.renderSummary();
              UI.renderCharts();
              UI.renderRecent();
              UI.renderHistory();
              UI.toast('Операция удалена', 'success');
            };
            if (Api.isBackend) {
              Api.request('DELETE', '/api/transactions/' + encodeURIComponent(txId)).then(function () {
                App.state.transactions = App.state.transactions.filter(function (t) { return t.id !== txId; });
                applyRemove();
              }).catch(function (err) {
                UI.toast(err.message || 'Ошибка удаления операции', 'error');
              });
            } else {
              Transactions.remove(txId);
              applyRemove();
            }
          });
        }
      };

      UI.els.transactionsList.addEventListener('click', handleTxListClick);
      UI.els.recentTransactionsList.addEventListener('click', handleTxListClick);

      // Форма категории
      UI.els.catForm.addEventListener('submit', function (e) {
        e.preventDefault();
        UI.handleCategorySubmit();
      });

      UI.els.catCancelEdit.addEventListener('click', function () {
        UI.resetCategoryForm();
      });

      // Делегирование в списках категорий
      var handleCatListClick = function (e) {
        var btn = e.target.closest('button[data-action]');
        if (!btn) return;
        var item = btn.closest('li.category-item');
        if (!item) return;
        var catId = item.dataset.id;
        var cat = Categories.getById(catId);
        if (!cat || cat.isDefault) return;

        if (btn.dataset.action === 'edit-cat') {
          App.state.editingCategoryId = cat.id;
          UI.els.catId.value = cat.id;
          UI.els.catType.value = cat.type;
          UI.els.catType.disabled = true;
          UI.els.catName.value = cat.name;
          UI.els.catIcon.value = cat.icon;
          UI.els.catColor.value = cat.color;
          UI.els.catError.hidden = true;
          UI.els.catSubmit.textContent = 'Сохранить';
          UI.els.catCancelEdit.hidden = false;
          UI.els.catName.focus();
        } else if (btn.dataset.action === 'delete-cat') {
          var txCount = Categories.countTransactions(cat.id);
          UI.confirm({
            title: 'Удалить категорию?',
            text: txCount > 0
              ? 'Операции этой категории будут перенесены в «Прочее».'
              : 'Категория будет удалена.',
            okLabel: 'Удалить',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            var applyCatRemove = function () {
              if (App.state.editingCategoryId === cat.id) {
                UI.resetCategoryForm();
              }
              UI.renderAll();
              UI.toast('Категория удалена', 'success');
            };
            if (Api.isBackend) {
              Api.request('DELETE', '/api/categories/' + encodeURIComponent(cat.id)).then(function () {
                Categories.remove(cat.id);
                applyCatRemove();
              }).catch(function (err) {
                UI.toast(err.message || 'Ошибка удаления категории', 'error');
              });
            } else {
              Categories.remove(cat.id);
              applyCatRemove();
            }
          });
        }
      };

      UI.els.catExpenseList.addEventListener('click', handleCatListClick);
      UI.els.catIncomeList.addEventListener('click', handleCatListClick);

      // Экспорт / Импорт / Сброс
      UI.els.btnExport.addEventListener('click', function () {
        var payload = Storage.exportAll();
        var json = JSON.stringify(payload, null, 2);
        var blob = new Blob([json], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'finance-tracker-' + Utils.todayISO() + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UI.toast('Экспорт выполнен', 'success');
      });

      UI.els.btnImport.addEventListener('click', function () {
        UI.els.importFile.click();
      });

      UI.els.importFile.addEventListener('change', function () {
        var file = UI.els.importFile.files && UI.els.importFile.files[0];
        if (!file) return;

        var resetInput = function () {
          UI.els.importFile.value = '';
        };

        var processText = function (text) {
          var parsed;
          try {
            parsed = JSON.parse(text);
          } catch (err) {
            resetInput();
            UI.toast('Ошибка импорта: некорректный файл', 'error');
            return;
          }

          var validated = Storage.validateImport(parsed);
          if (!validated) {
            resetInput();
            UI.toast('Ошибка импорта: некорректный файл', 'error');
            return;
          }

          resetInput();
          UI.confirm({
            title: 'Импортировать данные?',
            text: 'Текущие данные будут полностью заменены данными из файла.',
            okLabel: 'Импортировать',
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            if (Api.isBackend) {
              Api.request('POST', '/api/import', parsed).then(function (state) {
                App.state.transactions = state.transactions || [];
                App.state.categories = state.categories || [];
                App.state.settings = state.settings || App.state.settings;
                UI.applyTheme(App.state.settings.theme);
                UI.renderAll();
                UI.toast('Импорт завершён', 'success');
              }).catch(function (err) {
                UI.toast(err.message || 'Ошибка импорта', 'error');
              });
            } else {
              Storage.importAll(validated);
              UI.applyTheme(App.state.settings.theme);
              UI.renderAll();
              UI.toast('Импорт завершён', 'success');
            }
          });
        };

        if (typeof file.text === 'function') {
          file.text().then(processText).catch(function () {
            resetInput();
            UI.toast('Ошибка импорта: некорректный файл', 'error');
          });
        } else {
          var reader = new FileReader();
          reader.onload = function () {
            processText(String(reader.result || ''));
          };
          reader.onerror = function () {
            resetInput();
            UI.toast('Ошибка импорта: некорректный файл', 'error');
          };
          reader.readAsText(file);
        }
      });

      UI.els.btnResetData.addEventListener('click', function () {
        UI.confirm({
          title: 'Сбросить все данные?',
          text: 'Все операции и пользовательские категории будут удалены безвозвратно.',
          okLabel: 'Сбросить',
          danger: true
        }).then(function (ok) {
          if (!ok) return;
          if (Api.isBackend) {
            Api.request('POST', '/api/reset').then(function (state) {
              App.state.transactions = state.transactions || [];
              App.state.categories = state.categories || [];
              App.state.settings = state.settings || App.state.settings;
              App.state.period = { kind: 'month', offset: 0 };
              App.state.filters = { type: 'all', categoryId: 'all', from: '', to: '' };
              UI.resetCategoryForm();
              UI.renderAll();
              UI.toast('Данные сброшены', 'info');
            }).catch(function (err) {
              UI.toast(err.message || 'Ошибка сброса данных', 'error');
            });
          } else {
            Storage.resetAll();
            UI.resetCategoryForm();
            UI.renderAll();
            UI.toast('Данные сброшены', 'info');
          }
        });
      });

      // Клик по оверлею закрывает модалку
      document.querySelectorAll('.modal__overlay').forEach(function (overlay) {
        overlay.addEventListener('click', function () {
          var modal = overlay.closest('.modal');
          if (modal) {
            UI.closeModal(modal);
          }
        });
      });

      // Esc и focus-trap для верхней модалки
      document.addEventListener('keydown', function (e) {
        if (UI.modalStack.length === 0) return;
        var topEntry = UI.modalStack[UI.modalStack.length - 1];
        var topModal = topEntry.modalEl;

        if (e.key === 'Escape') {
          e.preventDefault();
          UI.closeModal(topModal);
          return;
        }

        if (e.key === 'Tab') {
          var dialog = topModal.querySelector('.modal__dialog');
          var focusables = UI.getFocusableElements(dialog || topModal);
          if (focusables.length === 0) {
            e.preventDefault();
            return;
          }
          var first = focusables[0];
          var last = focusables[focusables.length - 1];

          if (e.shiftKey) {
            if (document.activeElement === first || !topModal.contains(document.activeElement)) {
              e.preventDefault();
              last.focus();
            }
          } else {
            if (document.activeElement === last || !topModal.contains(document.activeElement)) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      });
    },

    handleTransactionSubmit: function () {
      var type = UI.getSelectedTxType();
      var amount = Utils.parseAmount(UI.els.txAmount.value);
      var categoryId = UI.els.txCategory.value;
      var date = UI.els.txDate.value;
      var comment = UI.els.txComment.value.slice(0, 200);

      var showError = function (msg) {
        UI.els.txError.textContent = msg;
        UI.els.txError.hidden = false;
      };

      if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
        showError('Сумма должна быть больше нуля');
        UI.els.txAmount.focus();
        return;
      }

      var cat = Categories.getById(categoryId);
      if (!cat || cat.type !== type) {
        showError('Выберите корректную категорию');
        UI.els.txCategory.focus();
        return;
      }

      if (!Utils.isValidDateInRange(date)) {
        showError('Укажите корректную дату');
        UI.els.txDate.focus();
        return;
      }

      var payload = {
        type: type,
        amount: amount,
        categoryId: categoryId,
        date: date,
        comment: comment
      };

      var finishTxSave = function () {
        UI.closeModal(UI.els.modalTransaction);
        UI.renderBalance();
        UI.renderSummary();
        UI.renderCharts();
        UI.renderRecent();
        UI.renderHistory();
        UI.toast('Операция сохранена', 'success');
      };

      if (Api.isBackend) {
        var editingId = App.state.editingTransactionId;
        var method = editingId ? 'PUT' : 'POST';
        var path = editingId ? ('/api/transactions/' + encodeURIComponent(editingId)) : '/api/transactions';
        Api.request(method, path, payload).then(function (savedTx) {
          if (editingId) {
            App.state.transactions = App.state.transactions.map(function (t) {
              return t.id === editingId ? savedTx : t;
            });
          } else {
            App.state.transactions.push(savedTx);
          }
          finishTxSave();
        }).catch(function (err) {
          showError(err.message || 'Не удалось сохранить операцию');
        });
      } else {
        if (App.state.editingTransactionId) {
          Transactions.update(App.state.editingTransactionId, payload);
        } else {
          Transactions.add(payload);
        }
        finishTxSave();
      }
    },

    handleCategorySubmit: function () {
      var editingId = App.state.editingCategoryId;
      var type = UI.els.catType.value === 'income' ? 'income' : 'expense';
      var name = UI.els.catName.value.trim();
      var icon = UI.els.catIcon.value.trim().slice(0, 4);
      var color = /^#[0-9a-fA-F]{6}$/.test(UI.els.catColor.value) ? UI.els.catColor.value : '#3b82f6';

      var showError = function (msg) {
        UI.els.catError.textContent = msg;
        UI.els.catError.hidden = false;
      };

      if (name.length < 1 || name.length > 30) {
        showError('Введите название категории (от 1 до 30 символов)');
        UI.els.catName.focus();
        return;
      }

      if (editingId) {
        var existing = Categories.getById(editingId);
        if (!existing || existing.isDefault) {
          UI.resetCategoryForm();
          return;
        }
        if (Categories.isNameTaken(existing.type, name, editingId)) {
          showError('Категория с таким названием уже существует');
          UI.els.catName.focus();
          return;
        }
        if (Api.isBackend) {
          Api.request('PUT', '/api/categories/' + encodeURIComponent(editingId), { name: name, icon: icon, color: color })
            .then(function (updated) {
              App.state.categories = App.state.categories.map(function (c) {
                return c.id === editingId ? updated : c;
              });
              UI.resetCategoryForm();
              UI.renderAll();
              UI.toast('Категория обновлена', 'success');
            })
            .catch(function (err) {
              showError(err.message || 'Не удалось обновить категорию');
            });
        } else {
          Categories.update(editingId, { name: name, icon: icon, color: color });
          UI.resetCategoryForm();
          UI.renderAll();
          UI.toast('Категория обновлена', 'success');
        }
      } else {
        if (Categories.isNameTaken(type, name)) {
          showError('Категория с таким названием уже существует');
          UI.els.catName.focus();
          return;
        }
        if (Api.isBackend) {
          Api.request('POST', '/api/categories', { type: type, name: name, icon: icon, color: color })
            .then(function (created) {
              App.state.categories.push(created);
              UI.resetCategoryForm();
              UI.renderAll();
              UI.toast('Категория добавлена', 'success');
            })
            .catch(function (err) {
              showError(err.message || 'Не удалось добавить категорию');
            });
        } else {
          Categories.add({ type: type, name: name, icon: icon, color: color });
          UI.resetCategoryForm();
          UI.renderAll();
          UI.toast('Категория добавлена', 'success');
        }
      }
    },

    showAuthScreen: function (mode) {
      if (typeof UI.setAuthMode === 'function') {
        UI.setAuthMode(mode || 'login');
      }
      UI.els.appShell.hidden = true;
      UI.els.authScreen.hidden = false;
      UI.els.userPanel.hidden = true;
      UI.els.authPassword.value = '';
      UI.els.authPasswordConfirm.value = '';
      UI.els.authUsername.focus();
    },

    showAppShell: function (user) {
      UI.els.authScreen.hidden = true;
      UI.els.appShell.hidden = false;
      if (user && user.username) {
        UI.els.userName.textContent = '👤 ' + user.username;
        UI.els.userPanel.hidden = false;
      } else {
        UI.els.userPanel.hidden = true;
      }
    }
  };

  // ---------------------------------------------------------------------------
  // App
  // ---------------------------------------------------------------------------
  var App = {
    state: {
      page: 'home',
      authMode: 'login',
      user: null,
      transactions: [],
      categories: [],
      settings: {},
      period: { kind: 'month', offset: 0 },
      filters: { type: 'all', categoryId: 'all', from: '', to: '' },
      editingTransactionId: null,
      editingCategoryId: null,
      storageAvailable: true
    },

    loadBackendState: function () {
      return Api.request('GET', '/api/state').then(function (state) {
        App.state.user = state.user || null;
        App.state.transactions = Array.isArray(state.transactions) ? state.transactions : [];
        App.state.categories = Array.isArray(state.categories) ? state.categories : [];
        App.state.settings = state.settings || { version: 1, theme: 'light', currency: 'RUB' };
        UI.showAppShell(App.state.user);
        UI.applyTheme(App.state.settings.theme);
        UI.renderAll();
      });
    },

    init: function () {
      if (Api.isBackend) {
        App.state.settings = { version: 1, theme: 'light', currency: 'RUB' };
        App.state.categories = DEFAULT_CATEGORIES.map(function (c) { return Object.assign({}, c); });
        App.state.transactions = [];
        UI.init();
        UI.els.appShell.hidden = true;

        Api.request('GET', '/api/auth/me')
          .then(function () {
            return App.loadBackendState();
          })
          .catch(function (err) {
            if (err && err.status === 401) {
              UI.showAuthScreen('login');
            } else {
              UI.showAuthScreen('login');
              UI.toast('Не удалось подключиться к серверу', 'error');
            }
          });
        return;
      }

      App.state.storageAvailable = Storage.checkAvailability();

      var corruptNotified = false;
      var notifyCorrupt = function () {
        if (!corruptNotified) {
          corruptNotified = true;
          setTimeout(function () {
            UI.toast('Данные повреждены, загружены значения по умолчанию', 'info');
          }, 0);
        }
      };

      var prefersDark = false;
      try {
        prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      } catch (e) {
        prefersDark = false;
      }
      var defaultSettings = {
        version: 1,
        theme: prefersDark ? 'dark' : 'light',
        currency: 'RUB'
      };

      var loadedSettings = Storage.load(STORAGE_KEYS.settings, null, notifyCorrupt);
      if (!loadedSettings || typeof loadedSettings !== 'object') {
        App.state.settings = defaultSettings;
        Storage.save(STORAGE_KEYS.settings, App.state.settings);
      } else {
        App.state.settings = {
          version: 1,
          theme: loadedSettings.theme === 'dark' ? 'dark' : 'light',
          currency: 'RUB'
        };
      }

      var loadedCategories = Storage.load(STORAGE_KEYS.categories, [], notifyCorrupt);
      App.state.categories = Array.isArray(loadedCategories) ? loadedCategories : [];
      Categories.ensureDefaults();

      var loadedTransactions = Storage.load(STORAGE_KEYS.transactions, [], notifyCorrupt);
      App.state.transactions = Array.isArray(loadedTransactions) ? loadedTransactions : [];

      UI.init();

      if (!App.state.storageAvailable) {
        UI.toast('Хранилище недоступно — данные не сохранятся после закрытия', 'error');
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', App.init);
  } else {
    App.init();
  }
})();

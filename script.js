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

      var width = 600;
      var height = 240;
      var padLeft = 68;
      var padRight = 20;
      var padTop = 20;
      var padBottom = 34;
      var plotW = width - padLeft - padRight;
      var plotH = height - padTop - padBottom;

      var minVal = series[0].balance;
      var maxVal = series[0].balance;
      series.forEach(function (pt) {
        if (pt.balance < minVal) minVal = pt.balance;
        if (pt.balance > maxVal) maxVal = pt.balance;
      });

      var allEqual = minVal === maxVal;
      var yMin;
      var yMax;
      if (allEqual) {
        var base = minVal === 0 ? 100 : Math.abs(minVal) * 0.2;
        yMin = minVal - base;
        yMax = maxVal + base;
      } else {
        var span = maxVal - minVal;
        var margin = span * 0.1;
        yMin = minVal - margin;
        yMax = maxVal + margin;
      }

      var yFor = function (val) {
        if (allEqual) {
          return padTop + plotH / 2;
        }
        return padTop + ((yMax - val) / (yMax - yMin)) * plotH;
      };

      var xFor = function (idx) {
        if (series.length <= 1) {
          return padLeft + plotW / 2;
        }
        return padLeft + (idx / (series.length - 1)) * plotW;
      };

      var svg = Charts.svgEl('svg', {
        viewBox: '0 0 ' + width + ' ' + height,
        class: 'chart-balance-svg',
        role: 'img',
        'aria-label': 'График динамики баланса за последние 12 месяцев'
      });

      // 4 горизонтальные линии сетки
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

      // Выделить нулевую линию, если диапазон пересекает ноль
      if (yMin < 0 && yMax > 0) {
        var zeroY = yFor(0);
        svg.appendChild(Charts.svgEl('line', {
          x1: padLeft,
          y1: zeroY.toFixed(1),
          x2: width - padRight,
          y2: zeroY.toFixed(1),
          class: 'chart-zero-line'
        }));
      }

      // Ломаная
      var polyPoints = series.map(function (pt, idx) {
        return xFor(idx).toFixed(1) + ',' + yFor(pt.balance).toFixed(1);
      }).join(' ');

      svg.appendChild(Charts.svgEl('polyline', {
        points: polyPoints,
        class: 'chart-balance-line'
      }));

      // Точки и подписи X
      series.forEach(function (pt, idx) {
        var cx = xFor(idx);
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
        title.textContent = pt.fullLabel + ': ' + Utils.formatMoney(pt.balance);
        circle.appendChild(title);
        svg.appendChild(circle);
      });

      container.appendChild(svg);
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

        toastContainer: document.getElementById('toast-container'),
        pages: document.querySelectorAll('.page[data-page]'),
        navLinks: document.querySelectorAll('.app-nav__link[data-page-link]')
      };
    },

    getPageFromHash: function () {
      var hash = (window.location.hash || '').replace(/^#/, '').trim();
      if (hash === 'transactions' || hash === 'analytics' || hash === 'home') {
        return hash;
      }
      return 'home';
    },

    setActivePage: function (page) {
      var resolved = (page === 'transactions' || page === 'analytics') ? page : 'home';
      UI.els.pages.forEach(function (el) {
        var isTarget = el.getAttribute('data-page') === resolved;
        el.hidden = !isTarget;
      });
      UI.els.navLinks.forEach(function (link) {
        var isTarget = link.getAttribute('data-page-link') === resolved;
        link.classList.toggle('is-active', isTarget);
        if (isTarget) {
          link.setAttribute('aria-current', 'page');
        } else {
          link.removeAttribute('aria-current');
        }
      });
      if (resolved === 'analytics') {
        UI.renderCharts();
      }
    },

    init: function () {
      UI.cacheElements();
      UI.applyTheme(App.state.settings.theme);
      UI.bindEvents();
      UI.renderAll();
      UI.setActivePage(UI.getPageFromHash());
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
      UI.els.summaryNet.classList.remove('summary__value--income', 'summary__value--expense');
      UI.els.summaryNet.classList.add(summary.net >= 0 ? 'summary__value--income' : 'summary__value--expense');
    },

    renderCharts: function () {
      var range = Utils.periodRange(App.state.period.kind, App.state.period.offset);
      var expItems = Transactions.getByCategory('expense', range);
      var incItems = Transactions.getByCategory('income', range);
      Charts.renderDonut(UI.els.chartExpenses, expItems, 'Нет данных за выбранный период');
      Charts.renderDonut(UI.els.chartIncome, incItems, 'Нет данных за выбранный период');

      var series = Transactions.getMonthlyBalanceSeries(12);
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
        frag.appendChild(li);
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
      // Навигация по страницам
      window.addEventListener('hashchange', function () {
        UI.setActivePage(UI.getPageFromHash());
      });

      // Переключение темы
      UI.els.themeToggle.addEventListener('click', function () {
        var next = App.state.settings.theme === 'dark' ? 'light' : 'dark';
        App.state.settings.theme = next;
        UI.applyTheme(next);
        Storage.save(STORAGE_KEYS.settings, App.state.settings);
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

      // Делегирование в списке операций
      UI.els.transactionsList.addEventListener('click', function (e) {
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
            Transactions.remove(txId);
            UI.renderBalance();
            UI.renderSummary();
            UI.renderCharts();
            UI.renderHistory();
            UI.toast('Операция удалена', 'success');
          });
        }
      });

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
            Categories.remove(cat.id);
            if (App.state.editingCategoryId === cat.id) {
              UI.resetCategoryForm();
            }
            UI.renderAll();
            UI.toast('Категория удалена', 'success');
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
            Storage.importAll(validated);
            UI.applyTheme(App.state.settings.theme);
            UI.renderAll();
            UI.toast('Импорт завершён', 'success');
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
          Storage.resetAll();
          UI.resetCategoryForm();
          UI.renderAll();
          UI.toast('Данные сброшены', 'info');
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

      if (App.state.editingTransactionId) {
        Transactions.update(App.state.editingTransactionId, payload);
      } else {
        Transactions.add(payload);
      }

      UI.closeModal(UI.els.modalTransaction);
      UI.renderBalance();
      UI.renderSummary();
      UI.renderCharts();
      UI.renderHistory();
      UI.toast('Операция сохранена', 'success');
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
        Categories.update(editingId, { name: name, icon: icon, color: color });
        UI.resetCategoryForm();
        UI.renderAll();
        UI.toast('Категория обновлена', 'success');
      } else {
        if (Categories.isNameTaken(type, name)) {
          showError('Категория с таким названием уже существует');
          UI.els.catName.focus();
          return;
        }
        Categories.add({ type: type, name: name, icon: icon, color: color });
        UI.resetCategoryForm();
        UI.renderAll();
        UI.toast('Категория добавлена', 'success');
      }
    }
  };

  // ---------------------------------------------------------------------------
  // App
  // ---------------------------------------------------------------------------
  var App = {
    state: {
      transactions: [],
      categories: [],
      settings: {},
      period: { kind: 'month', offset: 0 },
      filters: { type: 'all', categoryId: 'all', from: '', to: '' },
      editingTransactionId: null,
      editingCategoryId: null,
      storageAvailable: true
    },

    init: function () {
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

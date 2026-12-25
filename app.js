(function () {
  'use strict';

  var STORAGE_KEY = 'finance_tracker_state_v1';
  var SCHEMA_VERSION = 1;
  var MAX_AMOUNT_MINOR = 99999999999;

  var CURRENCIES = {
    RUB: { code: 'RUB', locale: 'ru-RU' },
    USD: { code: 'USD', locale: 'en-US' },
    EUR: { code: 'EUR', locale: 'de-DE' },
    KZT: { code: 'KZT', locale: 'ru-KZ' },
    BYN: { code: 'BYN', locale: 'ru-BY' }
  };

  var MONTH_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  var MONTH_FULL = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];

  var PAGE_TITLES = {
    home: 'Бюджет доходов и расходов',
    transactions: 'Транзакции и фильтры',
    analytics: 'Аналитика финансов'
  };

  var CUSTOM_ICONS = [
    '💡', '🏠', '🛒', '🔄', '🚕', '☕', '💊', '👕',
    '🎮', '📚', '🎁', '📦', '💼', '🏆', '🛠️', '💳',
    '🎉', '💰', '🏋️', '✈️', '🐾', '📱', '🎵', '🧾'
  ];

  var DEFAULT_CATEGORIES = [
    { id: 'cat_exp_utilities', name: 'Коммуналка', type: 'expense', icon: '💡', color: '#f5b841', isCustom: false },
    { id: 'cat_exp_rent', name: 'Аренда жилья', type: 'expense', icon: '🏠', color: '#d9f900', isCustom: false },
    { id: 'cat_exp_groceries', name: 'Продукты', type: 'expense', icon: '🛒', color: '#6c8ef2', isCustom: false },
    { id: 'cat_exp_subscriptions', name: 'Подписки', type: 'expense', icon: '🔄', color: '#a78bfa', isCustom: false },
    { id: 'cat_exp_transport', name: 'Транспорт', type: 'expense', icon: '🚕', color: '#38bdf8', isCustom: false },
    { id: 'cat_exp_cafe', name: 'Кафе и рестораны', type: 'expense', icon: '☕', color: '#f472b6', isCustom: false },
    { id: 'cat_exp_health', name: 'Здоровье', type: 'expense', icon: '💊', color: '#2dd4bf', isCustom: false },
    { id: 'cat_exp_clothes', name: 'Одежда', type: 'expense', icon: '👕', color: '#818cf8', isCustom: false },
    { id: 'cat_exp_entertainment', name: 'Развлечения', type: 'expense', icon: '🎮', color: '#fb923c', isCustom: false },
    { id: 'cat_exp_education', name: 'Образование', type: 'expense', icon: '📚', color: '#22d3ee', isCustom: false },
    { id: 'cat_exp_gifts', name: 'Подарки', type: 'expense', icon: '🎁', color: '#e879f9', isCustom: false },
    { id: 'cat_exp_other', name: 'Прочие расходы', type: 'expense', icon: '📦', color: '#94a3b8', isCustom: false },

    { id: 'cat_inc_salary', name: 'Зарплата', type: 'income', icon: '💼', color: '#f5b841', isCustom: false },
    { id: 'cat_inc_bonus', name: 'Премия', type: 'income', icon: '🏆', color: '#6c8ef2', isCustom: false },
    { id: 'cat_inc_side', name: 'Подработка', type: 'income', icon: '🛠️', color: '#d9f900', isCustom: false },
    { id: 'cat_inc_cashback', name: 'Кэшбэк и проценты', type: 'income', icon: '💳', color: '#34d399', isCustom: false },
    { id: 'cat_inc_gifts', name: 'Подарки', type: 'income', icon: '🎉', color: '#f472b6', isCustom: false },
    { id: 'cat_inc_refund', name: 'Возврат средств', type: 'income', icon: '↩️', color: '#2dd4bf', isCustom: false },
    { id: 'cat_inc_other', name: 'Прочие доходы', type: 'income', icon: '💰', color: '#94a3b8', isCustom: false }
  ];

  var state = loadState();
  var nowDate = new Date();
  var ui = {
    currentPage: parseHashRoute(),
    selectedYear: nowDate.getFullYear(),
    selectedQuarter: null,
    selectedMonth: null,
    analyticsType: 'expense',
    filterType: 'all',
    filterCategory: 'all',
    filterSearch: '',
    filterSort: 'date_desc',
    filterDateFrom: '',
    filterDateTo: '',
    editingTxId: null,
    selectedIcon: CUSTOM_ICONS[0],
    pendingImport: null,
    confirmCallback: null
  };

  var formatterCache = {};
  var dateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  var els = {};

  function cacheDom() {
    els.btnMobileMenu = document.getElementById('btn-mobile-menu');
    els.sidebarCollapsible = document.getElementById('sidebar-collapsible');
    els.navTxBadge = document.getElementById('nav-tx-badge');
    els.slicerYears = document.getElementById('slicer-years');
    els.slicerQuarters = document.getElementById('slicer-quarters');
    els.slicerMonths = document.getElementById('slicer-months');

    els.currencySelect = document.getElementById('currency-select');
    els.themeSelect = document.getElementById('theme-select');
    els.btnOpenCategories = document.getElementById('btn-open-categories');
    els.btnExportJson = document.getElementById('btn-export-json');
    els.btnExportCsv = document.getElementById('btn-export-csv');
    els.btnOpenImport = document.getElementById('btn-open-import');
    els.btnResetData = document.getElementById('btn-reset-data');

    els.pageTitle = document.getElementById('page-title');
    els.activePeriodLabel = document.getElementById('active-period-label');
    els.btnQuickAdd = document.getElementById('btn-quick-add');

    // Home page
    els.kpiIncome = document.getElementById('kpi-income');
    els.kpiIncomeBar = document.getElementById('kpi-income-bar');
    els.kpiIncomePct = document.getElementById('kpi-income-pct');
    els.sparkIncome = document.getElementById('spark-income');

    els.kpiBalance = document.getElementById('kpi-balance');
    els.kpiBalanceBar = document.getElementById('kpi-balance-bar');
    els.kpiBalancePct = document.getElementById('kpi-balance-pct');
    els.gaugeSavings = document.getElementById('gauge-savings');

    els.kpiExpense = document.getElementById('kpi-expense');
    els.kpiExpenseBar = document.getElementById('kpi-expense-bar');
    els.kpiExpensePct = document.getElementById('kpi-expense-pct');
    els.sparkExpense = document.getElementById('spark-expense');

    els.kpiAvgExpense = document.getElementById('kpi-avg-expense');
    els.kpiOpsBar = document.getElementById('kpi-ops-bar');
    els.kpiOpsCount = document.getElementById('kpi-ops-count');
    els.sparkNet = document.getElementById('spark-net');

    els.chartOverviewLines = document.getElementById('chart-overview-lines');
    els.chartIncomeCombo = document.getElementById('chart-income-combo');
    els.chartExpenseCombo = document.getElementById('chart-expense-combo');
    els.homeIncomeBars = document.getElementById('home-income-bars');
    els.homeExpenseStructure = document.getElementById('home-expense-structure');

    // Transactions page
    els.formTitle = document.getElementById('form-title');
    els.btnCancelEdit = document.getElementById('btn-cancel-edit');
    els.txForm = document.getElementById('tx-form');
    els.typeExpense = document.getElementById('type-expense');
    els.typeIncome = document.getElementById('type-income');
    els.txAmount = document.getElementById('tx-amount');
    els.txDate = document.getElementById('tx-date');
    els.txCategory = document.getElementById('tx-category');
    els.txNote = document.getElementById('tx-note');
    els.txFormError = document.getElementById('tx-form-error');
    els.txSubmitBtn = document.getElementById('tx-submit-btn');

    els.txCountBadge = document.getElementById('tx-count-badge');
    els.btnResetFilters = document.getElementById('btn-reset-filters');
    els.filterSearch = document.getElementById('filter-search');
    els.filterType = document.getElementById('filter-type');
    els.filterCategory = document.getElementById('filter-category');
    els.filterSort = document.getElementById('filter-sort');
    els.filterDateFrom = document.getElementById('filter-date-from');
    els.filterDateTo = document.getElementById('filter-date-to');
    els.txFilteredSummary = document.getElementById('tx-filtered-summary');
    els.txList = document.getElementById('tx-list');
    els.txEmpty = document.getElementById('tx-empty');
    els.txEmptyDesc = document.getElementById('tx-empty-desc');

    // Analytics page
    els.analyticsBtnExpense = document.getElementById('analytics-btn-expense');
    els.analyticsBtnIncome = document.getElementById('analytics-btn-income');
    els.analyticsMetricsPills = document.getElementById('analytics-metrics-pills');
    els.donutContainer = document.getElementById('donut-container');
    els.analyticsDonutEmpty = document.getElementById('analytics-donut-empty');
    els.categoryBreakdown = document.getElementById('category-breakdown');
    els.analyticsListEmpty = document.getElementById('analytics-list-empty');
    els.analyticsYearSub = document.getElementById('analytics-year-sub');
    els.analyticsMonthlyComparison = document.getElementById('analytics-monthly-comparison');

    // Modals
    els.categoriesDialog = document.getElementById('categories-dialog');
    els.catForm = document.getElementById('cat-form');
    els.catName = document.getElementById('cat-name');
    els.catType = document.getElementById('cat-type');
    els.catIconPicker = document.getElementById('cat-icon-picker');
    els.catColor = document.getElementById('cat-color');
    els.catFormError = document.getElementById('cat-form-error');
    els.catManageList = document.getElementById('cat-manage-list');

    els.importDialog = document.getElementById('import-dialog');
    els.importForm = document.getElementById('import-form');
    els.importFile = document.getElementById('import-file');
    els.importPreview = document.getElementById('import-preview');
    els.importError = document.getElementById('import-error');
    els.btnConfirmImport = document.getElementById('btn-confirm-import');

    els.confirmDialog = document.getElementById('confirm-dialog');
    els.confirmMessage = document.getElementById('confirm-dialog-message');
    els.confirmCancelBtn = document.getElementById('confirm-cancel-btn');
    els.confirmOkBtn = document.getElementById('confirm-ok-btn');

    els.toastContainer = document.getElementById('toast-container');
  }

  // ---------- Routing ----------

  function parseHashRoute() {
    var hash = (window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
    if (hash === 'transactions' || hash === 'analytics' || hash === 'home') {
      return hash;
    }
    return 'home';
  }

  function navigateTo(page) {
    if (!PAGE_TITLES[page]) page = 'home';
    ui.currentPage = page;
    if (window.location.hash !== '#' + page) {
      window.location.hash = '#' + page;
    }
    if (els.sidebarCollapsible) {
      els.sidebarCollapsible.classList.remove('is-open');
      els.btnMobileMenu.setAttribute('aria-expanded', 'false');
    }
    renderApp();
  }

  // ---------- Money & Date Utils ----------

  function parseAmountToMinor(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw <= 0) return null;
      var rounded = Math.round(raw * 100);
      return rounded > 0 && rounded <= MAX_AMOUNT_MINOR ? rounded : null;
    }
    if (typeof raw !== 'string') return null;
    var cleaned = raw.replace(/\s+/g, '').replace(/,/g, '.');
    if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
    var parts = cleaned.split('.');
    var intPart = Number(parts[0]);
    var fracPart = Number((parts[1] || '').padEnd(2, '0'));
    var minor = intPart * 100 + fracPart;
    if (!Number.isSafeInteger(minor) || minor <= 0 || minor > MAX_AMOUNT_MINOR) {
      return null;
    }
    return minor;
  }

  function formatMinorPlain(amountMinor) {
    var whole = Math.floor(Math.abs(amountMinor) / 100);
    var frac = Math.abs(amountMinor) % 100;
    return whole + '.' + String(frac).padStart(2, '0');
  }

  function formatMoney(amountMinor, currencyCode) {
    var cfg = CURRENCIES[currencyCode] || CURRENCIES.RUB;
    var key = cfg.locale + '_' + cfg.code;
    if (!formatterCache[key]) {
      try {
        formatterCache[key] = new Intl.NumberFormat(cfg.locale, {
          style: 'currency',
          currency: cfg.code,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        });
      } catch (e) {
        formatterCache[key] = new Intl.NumberFormat('ru-RU', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        });
      }
    }
    return formatterCache[key].format(amountMinor / 100);
  }

  function formatCompactMoney(amountMinor, currencyCode) {
    var abs = Math.abs(amountMinor);
    if (abs >= 100000000) {
      return (amountMinor / 100000000).toFixed(1) + ' млн';
    }
    if (abs >= 100000) {
      return Math.round(amountMinor / 100000) + ' тыс.';
    }
    return formatMoney(amountMinor, currencyCode);
  }

  function formatAxisNumber(amountMinor) {
    var val = amountMinor / 100;
    if (Math.abs(val) >= 1000) {
      return Math.round(val / 1000) + 'k';
    }
    return String(Math.round(val));
  }

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function toISODateLocal(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function getTodayISO() {
    return toISODateLocal(new Date());
  }

  function isValidISODate(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    var parts = str.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.getFullYear() === parts[0] && d.getMonth() === parts[1] - 1 && d.getDate() === parts[2];
  }

  function formatDateDisplay(isoStr) {
    if (!isValidISODate(isoStr)) return isoStr;
    var parts = isoStr.split('-').map(Number);
    return dateFormatter.format(new Date(parts[0], parts[1] - 1, parts[2]));
  }

  function generateId(prefix) {
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  }

  // ---------- Storage ----------

  function cloneDefaults() {
    return DEFAULT_CATEGORIES.map(function (c) {
      return Object.assign({}, c);
    });
  }

  function createDefaultState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      settings: {
        currency: 'RUB',
        locale: 'ru-RU',
        theme: 'dark'
      },
      categories: cloneDefaults(),
      transactions: []
    };
  }

  function ensureFallbackCategories(categories) {
    var byId = {};
    categories.forEach(function (c) { byId[c.id] = c; });
    DEFAULT_CATEGORIES.forEach(function (def) {
      if ((def.id === 'cat_exp_other' || def.id === 'cat_inc_other') && !byId[def.id]) {
        categories.push(Object.assign({}, def));
      }
    });
    return categories;
  }

  function sanitizeCategory(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || !raw.id) return null;
    if (raw.type !== 'expense' && raw.type !== 'income') return null;
    var name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 32) : '';
    if (!name) return null;
    return {
      id: raw.id,
      name: name,
      type: raw.type,
      icon: typeof raw.icon === 'string' && raw.icon.trim() ? raw.icon.trim().slice(0, 4) : '📦',
      color: typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color) ? raw.color : '#94a3b8',
      isCustom: Boolean(raw.isCustom)
    };
  }

  function sanitizeTransaction(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || !raw.id) return null;
    if (raw.type !== 'expense' && raw.type !== 'income') return null;
    if (!isValidISODate(raw.date)) return null;

    var amountMinor = null;
    if (Number.isSafeInteger(raw.amountMinor) && raw.amountMinor > 0 && raw.amountMinor <= MAX_AMOUNT_MINOR) {
      amountMinor = raw.amountMinor;
    } else if (raw.amount !== undefined) {
      amountMinor = parseAmountToMinor(raw.amount);
    }
    if (amountMinor === null) return null;

    var fallbackCat = raw.type === 'income' ? 'cat_inc_other' : 'cat_exp_other';
    var categoryId = typeof raw.categoryId === 'string' && raw.categoryId ? raw.categoryId : fallbackCat;
    var note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 120) : '';
    var nowISO = new Date().toISOString();

    return {
      id: raw.id,
      type: raw.type,
      amountMinor: amountMinor,
      categoryId: categoryId,
      date: raw.date,
      note: note,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowISO,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowISO
    };
  }

  function loadState() {
    var fallback = createDefaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      var currency = parsed.settings && CURRENCIES[parsed.settings.currency] ? parsed.settings.currency : 'RUB';
      var theme = parsed.settings && (parsed.settings.theme === 'light' || parsed.settings.theme === 'dark')
        ? parsed.settings.theme
        : 'dark';

      var categories = Array.isArray(parsed.categories)
        ? parsed.categories.map(sanitizeCategory).filter(Boolean)
        : cloneDefaults();
      if (categories.length === 0) categories = cloneDefaults();
      categories = ensureFallbackCategories(categories);

      var transactions = Array.isArray(parsed.transactions)
        ? parsed.transactions.map(sanitizeTransaction).filter(Boolean)
        : [];

      return {
        schemaVersion: SCHEMA_VERSION,
        settings: {
          currency: currency,
          locale: CURRENCIES[currency].locale,
          theme: theme
        },
        categories: categories,
        transactions: transactions
      };
    } catch (e) {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast('Не удалось сохранить данные: хранилище браузера переполнено');
    }
  }

  // ---------- Selectors & Analytics ----------

  function buildCategoryMap(categories) {
    var map = {};
    categories.forEach(function (c) { map[c.id] = c; });
    return map;
  }

  function getCategoryOrFallback(categoryMap, categoryId, txType) {
    if (categoryMap[categoryId]) return categoryMap[categoryId];
    var fallbackId = txType === 'income' ? 'cat_inc_other' : 'cat_exp_other';
    if (categoryMap[fallbackId]) return categoryMap[fallbackId];
    return {
      id: fallbackId,
      name: 'Без категории',
      type: txType,
      icon: '📦',
      color: '#94a3b8',
      isCustom: false
    };
  }

  function getAvailableYears() {
    var currentYear = new Date().getFullYear();
    var set = {};
    set[currentYear - 1] = true;
    set[currentYear] = true;
    state.transactions.forEach(function (tx) {
      var y = Number(tx.date.slice(0, 4));
      if (y) set[y] = true;
    });
    return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
  }

  function getSlicerPeriodLabel() {
    var parts = [];
    if (ui.selectedYear !== null) {
      parts.push(ui.selectedYear + ' год');
    } else {
      parts.push('Все годы');
    }
    if (ui.selectedMonth !== null) {
      parts.push(MONTH_FULL[ui.selectedMonth]);
    } else if (ui.selectedQuarter !== null) {
      parts.push('Квартал ' + ui.selectedQuarter);
    }
    return parts.join(' · ');
  }

  function filterBySlicers(transactions) {
    return transactions.filter(function (tx) {
      var y = Number(tx.date.slice(0, 4));
      var m = Number(tx.date.slice(5, 7)) - 1;
      if (ui.selectedYear !== null && y !== ui.selectedYear) return false;
      if (ui.selectedQuarter !== null) {
        var q = Math.floor(m / 3) + 1;
        if (q !== ui.selectedQuarter) return false;
      }
      if (ui.selectedMonth !== null && m !== ui.selectedMonth) return false;
      return true;
    });
  }

  function filterHistoryTransactions(periodTransactions, categoryMap) {
    var query = ui.filterSearch.trim().toLowerCase();
    var hasCustomFrom = isValidISODate(ui.filterDateFrom);
    var hasCustomTo = isValidISODate(ui.filterDateTo);

    var source = (hasCustomFrom || hasCustomTo) ? state.transactions : periodTransactions;

    return source.filter(function (tx) {
      if (hasCustomFrom && tx.date < ui.filterDateFrom) return false;
      if (hasCustomTo && tx.date > ui.filterDateTo) return false;
      if (ui.filterType !== 'all' && tx.type !== ui.filterType) return false;
      if (ui.filterCategory !== 'all' && tx.categoryId !== ui.filterCategory) return false;
      if (query) {
        var cat = getCategoryOrFallback(categoryMap, tx.categoryId, tx.type);
        if (tx.note.toLowerCase().indexOf(query) === -1 && cat.name.toLowerCase().indexOf(query) === -1) {
          return false;
        }
      }
      return true;
    });
  }

  function sortTransactions(transactions, sortBy) {
    return transactions.slice().sort(function (a, b) {
      if (sortBy === 'date_asc') {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return a.createdAt < b.createdAt ? -1 : 1;
      }
      if (sortBy === 'amount_desc') {
        if (a.amountMinor !== b.amountMinor) return b.amountMinor - a.amountMinor;
        return b.date.localeCompare(a.date);
      }
      if (sortBy === 'amount_asc') {
        if (a.amountMinor !== b.amountMinor) return a.amountMinor - b.amountMinor;
        return b.date.localeCompare(a.date);
      }
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  function calculateSummary(transactions) {
    var incomeMinor = 0;
    var expenseMinor = 0;
    var expenseCount = 0;
    var incomeCount = 0;

    transactions.forEach(function (tx) {
      if (tx.type === 'income') {
        incomeMinor += tx.amountMinor;
        incomeCount += 1;
      } else {
        expenseMinor += tx.amountMinor;
        expenseCount += 1;
      }
    });

    var balanceMinor = incomeMinor - expenseMinor;
    var savingsRate = incomeMinor > 0 ? (balanceMinor / incomeMinor) * 100 : null;
    var avgExpenseMinor = expenseCount > 0 ? Math.round(expenseMinor / expenseCount) : 0;

    return {
      incomeMinor: incomeMinor,
      expenseMinor: expenseMinor,
      balanceMinor: balanceMinor,
      savingsRate: savingsRate,
      avgExpenseMinor: avgExpenseMinor,
      expenseCount: expenseCount,
      incomeCount: incomeCount,
      totalCount: transactions.length
    };
  }

  function calculateCategoryBreakdown(transactions, categoryMap, type) {
    var totals = {};
    var grandTotal = 0;

    transactions.forEach(function (tx) {
      if (tx.type !== type) return;
      var cat = getCategoryOrFallback(categoryMap, tx.categoryId, type);
      if (!totals[cat.id]) {
        totals[cat.id] = { category: cat, totalMinor: 0, count: 0 };
      }
      totals[cat.id].totalMinor += tx.amountMinor;
      totals[cat.id].count += 1;
      grandTotal += tx.amountMinor;
    });

    var items = Object.keys(totals).map(function (id) {
      var entry = totals[id];
      return {
        category: entry.category,
        totalMinor: entry.totalMinor,
        count: entry.count,
        percent: grandTotal > 0 ? (entry.totalMinor / grandTotal) * 100 : 0
      };
    });

    items.sort(function (a, b) { return b.totalMinor - a.totalMinor; });
    return { items: items, totalMinor: grandTotal };
  }

  function calculateMonthlySeries(targetYear) {
    var income = [];
    var expense = [];
    var balance = [];
    for (var i = 0; i < 12; i++) {
      income.push(0);
      expense.push(0);
      balance.push(0);
    }

    state.transactions.forEach(function (tx) {
      var y = Number(tx.date.slice(0, 4));
      if (targetYear !== null && y !== targetYear) return;
      var m = Number(tx.date.slice(5, 7)) - 1;
      if (m < 0 || m > 11) return;
      if (tx.type === 'income') income[m] += tx.amountMinor;
      else expense[m] += tx.amountMinor;
    });

    for (var j = 0; j < 12; j++) {
      balance[j] = income[j] - expense[j];
    }

    return { income: income, expense: expense, balance: balance };
  }

  // ---------- Safe DOM Helper ----------

  function createEl(tag, opts, children) {
    var node = document.createElement(tag);
    if (opts) {
      if (opts.className) node.className = opts.className;
      if (opts.text !== undefined) node.textContent = opts.text;
      if (opts.attrs) {
        Object.keys(opts.attrs).forEach(function (k) { node.setAttribute(k, opts.attrs[k]); });
      }
      if (opts.dataset) {
        Object.keys(opts.dataset).forEach(function (k) { node.dataset[k] = opts.dataset[k]; });
      }
    }
    if (Array.isArray(children)) {
      children.forEach(function (c) { if (c) node.appendChild(c); });
    }
    return node;
  }

  function svgEl(tag, attrs) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { el.setAttribute(k, String(attrs[k])); });
    }
    return el;
  }

  // ---------- SVG Chart Builders ----------

  function renderSparkline(container, values, strokeColor) {
    container.textContent = '';
    var w = 82;
    var h = 44;
    var pad = 5;
    var svg = svgEl('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'chart-svg' });

    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    if (min === max) {
      min = min - 1;
      max = max + 1;
    }

    var points = values.map(function (v, idx) {
      var x = pad + (idx / (values.length - 1)) * (w - pad * 2);
      var y = h - pad - ((v - min) / (max - min)) * (h - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');

    svg.appendChild(svgEl('polyline', {
      fill: 'none',
      stroke: strokeColor,
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      points: points
    }));

    container.appendChild(svg);
  }

  function renderSavingsGauge(container, savingsRate) {
    container.textContent = '';
    var size = 68;
    var r = 25;
    var c = 2 * Math.PI * r;
    var pct = savingsRate === null ? 0 : Math.max(0, Math.min(100, savingsRate));
    var dash = (pct / 100) * c;

    var svg = svgEl('svg', { viewBox: '0 0 68 68', class: 'chart-svg' });
    svg.appendChild(svgEl('circle', {
      cx: 34, cy: 34, r: r,
      fill: 'none',
      stroke: 'var(--bar-track)',
      'stroke-width': 6
    }));
    svg.appendChild(svgEl('circle', {
      cx: 34, cy: 34, r: r,
      fill: 'none',
      stroke: 'var(--blue)',
      'stroke-width': 6,
      'stroke-linecap': 'round',
      'stroke-dasharray': dash.toFixed(2) + ' ' + c.toFixed(2),
      transform: 'rotate(-90 34 34)'
    }));

    var label = createEl('span', {
      className: 'kpi-gauge-label',
      text: savingsRate === null ? '—' : Math.round(savingsRate) + '%'
    });

    container.appendChild(svg);
    container.appendChild(label);
  }

  function renderOverviewLinesChart(container, series) {
    container.textContent = '';
    var w = 440;
    var h = 190;
    var padL = 40;
    var padR = 12;
    var padT = 12;
    var padB = 24;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    var allVals = series.income.concat(series.expense, series.balance, [0]);
    var minV = Math.min.apply(null, allVals);
    var maxV = Math.max.apply(null, allVals);
    if (maxV === minV) maxV = minV + 10000;

    var svg = svgEl('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'chart-svg' });

    function yPos(val) {
      return padT + plotH - ((val - minV) / (maxV - minV)) * plotH;
    }

    function xPos(idx) {
      return padL + (idx / 11) * plotW;
    }

    // Horizontal grid
    for (var g = 0; g <= 4; g++) {
      var val = minV + (g / 4) * (maxV - minV);
      var gy = yPos(val);
      svg.appendChild(svgEl('line', {
        x1: padL, y1: gy, x2: w - padR, y2: gy,
        stroke: 'var(--grid-line)', 'stroke-width': 1
      }));
      var txt = svgEl('text', {
        x: padL - 6, y: gy + 3, 'text-anchor': 'end', class: 'chart-axis-text'
      });
      txt.textContent = formatAxisNumber(val);
      svg.appendChild(txt);
    }

    // X month labels
    for (var m = 0; m < 12; m++) {
      var mx = xPos(m);
      var mTxt = svgEl('text', {
        x: mx, y: h - 6, 'text-anchor': 'middle', class: 'chart-axis-text'
      });
      mTxt.textContent = MONTH_SHORT[m];
      svg.appendChild(mTxt);
    }

    var lines = [
      { data: series.income, color: 'var(--gold)' },
      { data: series.balance, color: 'var(--blue)' },
      { data: series.expense, color: 'var(--lime)' }
    ];

    lines.forEach(function (line) {
      var pts = line.data.map(function (v, idx) {
        return xPos(idx).toFixed(1) + ',' + yPos(v).toFixed(1);
      }).join(' ');
      svg.appendChild(svgEl('polyline', {
        fill: 'none',
        stroke: line.color,
        'stroke-width': 2.2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        points: pts
      }));
    });

    container.appendChild(svg);
  }

  function renderComboBarLineChart(container, values, lineColor) {
    container.textContent = '';
    var w = 440;
    var h = 190;
    var padL = 40;
    var padR = 12;
    var padT = 12;
    var padB = 24;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    var maxV = Math.max.apply(null, values.concat([10000]));
    var svg = svgEl('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'chart-svg' });

    function yPos(v) {
      return padT + plotH - (v / maxV) * plotH;
    }

    var step = plotW / 12;
    var barW = Math.max(8, step * 0.56);

    for (var g = 0; g <= 4; g++) {
      var val = (g / 4) * maxV;
      var gy = yPos(val);
      svg.appendChild(svgEl('line', {
        x1: padL, y1: gy, x2: w - padR, y2: gy,
        stroke: 'var(--grid-line)', 'stroke-width': 1
      }));
      var txt = svgEl('text', {
        x: padL - 6, y: gy + 3, 'text-anchor': 'end', class: 'chart-axis-text'
      });
      txt.textContent = formatAxisNumber(val);
      svg.appendChild(txt);
    }

    var pts = [];
    values.forEach(function (v, idx) {
      var cx = padL + idx * step + step / 2;
      var topY = yPos(v);
      var barH = Math.max(0, padT + plotH - topY);

      svg.appendChild(svgEl('rect', {
        x: (cx - barW / 2).toFixed(1),
        y: topY.toFixed(1),
        width: barW.toFixed(1),
        height: barH.toFixed(1),
        rx: 2,
        fill: 'var(--bar-muted)',
        opacity: '0.55'
      }));

      pts.push(cx.toFixed(1) + ',' + topY.toFixed(1));

      var mTxt = svgEl('text', {
        x: cx, y: h - 6, 'text-anchor': 'middle', class: 'chart-axis-text'
      });
      mTxt.textContent = MONTH_SHORT[idx];
      svg.appendChild(mTxt);
    });

    svg.appendChild(svgEl('polyline', {
      fill: 'none',
      stroke: lineColor,
      'stroke-width': 2.4,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      points: pts.join(' ')
    }));

    values.forEach(function (v, idx) {
      var cx = padL + idx * step + step / 2;
      var cy = yPos(v);
      svg.appendChild(svgEl('circle', {
        cx: cx.toFixed(1), cy: cy.toFixed(1), r: 2.6, fill: lineColor
      }));
    });

    container.appendChild(svg);
  }

  function renderMonthlyComparisonChart(container, series) {
    container.textContent = '';
    var w = 880;
    var h = 240;
    var padL = 46;
    var padR = 16;
    var padT = 16;
    var padB = 26;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;

    var all = series.income.concat(series.expense, series.balance, [0, 10000]);
    var minV = Math.min.apply(null, all);
    var maxV = Math.max.apply(null, all);
    if (maxV === minV) maxV = minV + 10000;

    var svg = svgEl('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'chart-svg' });

    function yPos(v) {
      return padT + plotH - ((v - minV) / (maxV - minV)) * plotH;
    }

    var zeroY = yPos(0);
    var step = plotW / 12;
    var barW = Math.max(8, step * 0.28);

    for (var g = 0; g <= 4; g++) {
      var val = minV + (g / 4) * (maxV - minV);
      var gy = yPos(val);
      svg.appendChild(svgEl('line', {
        x1: padL, y1: gy, x2: w - padR, y2: gy,
        stroke: 'var(--grid-line)', 'stroke-width': 1
      }));
      var txt = svgEl('text', {
        x: padL - 8, y: gy + 3, 'text-anchor': 'end', class: 'chart-axis-text'
      });
      txt.textContent = formatAxisNumber(val);
      svg.appendChild(txt);
    }

    var netPts = [];
    for (var i = 0; i < 12; i++) {
      var cx = padL + i * step + step / 2;

      var incY = yPos(series.income[i]);
      svg.appendChild(svgEl('rect', {
        x: (cx - barW - 2).toFixed(1),
        y: incY.toFixed(1),
        width: barW.toFixed(1),
        height: Math.max(0, zeroY - incY).toFixed(1),
        rx: 2,
        fill: 'var(--gold)',
        opacity: '0.85'
      }));

      var expY = yPos(series.expense[i]);
      svg.appendChild(svgEl('rect', {
        x: (cx + 2).toFixed(1),
        y: expY.toFixed(1),
        width: barW.toFixed(1),
        height: Math.max(0, zeroY - expY).toFixed(1),
        rx: 2,
        fill: 'var(--lime)',
        opacity: '0.88'
      }));

      netPts.push(cx.toFixed(1) + ',' + yPos(series.balance[i]).toFixed(1));

      var mTxt = svgEl('text', {
        x: cx, y: h - 6, 'text-anchor': 'middle', class: 'chart-axis-text'
      });
      mTxt.textContent = MONTH_SHORT[i];
      svg.appendChild(mTxt);
    }

    svg.appendChild(svgEl('polyline', {
      fill: 'none',
      stroke: 'var(--blue)',
      'stroke-width': 2.5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      points: netPts.join(' ')
    }));

    container.appendChild(svg);
  }

  function renderHorizontalComparisonBars(container, breakdown, fgClass, emptyMsg) {
    container.textContent = '';
    if (breakdown.items.length === 0) {
      container.appendChild(createEl('div', { className: 'empty-state' }, [
        createEl('p', { className: 'empty-desc', text: emptyMsg })
      ]));
      return;
    }

    var maxMinor = breakdown.items[0].totalMinor || 1;
    breakdown.items.forEach(function (item) {
      var fgPct = (item.totalMinor / maxMinor) * 100;
      // Subtle reference track bar behind the actual value (similar to plan/fact comparison in screenshot)
      var bgPct = Math.min(100, Math.max(fgPct, fgPct * 1.12));

      var bgBar = createEl('div', { className: 'hbar-bg' });
      bgBar.style.width = bgPct.toFixed(1) + '%';

      var fgBar = createEl('div', { className: 'hbar-fg ' + fgClass });
      fgBar.style.width = Math.max(3, fgPct).toFixed(1) + '%';

      var btn = createEl('button', {
        className: 'hbar-item',
        attrs: { type: 'button', title: 'Открыть операции категории «' + item.category.name + '»' },
        dataset: { jumpCategoryId: item.category.id, jumpType: item.category.type }
      }, [
        createEl('span', { className: 'hbar-name', text: item.category.icon + ' ' + item.category.name }),
        createEl('div', { className: 'hbar-track-wrap' }, [
          createEl('div', { className: 'hbar-layers' }, [bgBar, fgBar]),
          createEl('span', {
            className: 'hbar-val',
            text: formatMoney(item.totalMinor, state.settings.currency)
          })
        ])
      ]);
      container.appendChild(btn);
    });
  }

  // ---------- Slicers & Navigation Render ----------

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    els.themeSelect.value = state.settings.theme;
  }

  function renderSlicers() {
    // Years
    var years = getAvailableYears();
    els.slicerYears.textContent = '';
    years.forEach(function (y) {
      var btn = createEl('button', {
        className: 'slicer-btn' + (ui.selectedYear === y ? ' is-active' : ''),
        text: String(y),
        attrs: { type: 'button' },
        dataset: { year: String(y) }
      });
      els.slicerYears.appendChild(btn);
    });

    // Quarters (2x2)
    els.slicerQuarters.textContent = '';
    for (var q = 1; q <= 4; q++) {
      els.slicerQuarters.appendChild(createEl('button', {
        className: 'slicer-btn' + (ui.selectedQuarter === q ? ' is-active' : ''),
        text: 'Кв-л ' + q,
        attrs: { type: 'button' },
        dataset: { quarter: String(q) }
      }));
    }

    // Months (2x6)
    els.slicerMonths.textContent = '';
    MONTH_SHORT.forEach(function (label, idx) {
      els.slicerMonths.appendChild(createEl('button', {
        className: 'slicer-btn' + (ui.selectedMonth === idx ? ' is-active' : ''),
        text: label,
        attrs: { type: 'button' },
        dataset: { month: String(idx) }
      }));
    });
  }

  function renderNavigationAndTopbar() {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      link.classList.toggle('is-active', link.dataset.nav === ui.currentPage);
    });
    document.querySelectorAll('[data-page-view]').forEach(function (view) {
      view.classList.toggle('hidden', view.dataset.pageView !== ui.currentPage);
    });

    els.pageTitle.textContent = PAGE_TITLES[ui.currentPage] || PAGE_TITLES.home;
    els.activePeriodLabel.textContent = getSlicerPeriodLabel();
    els.navTxBadge.textContent = String(state.transactions.length);
  }

  // ---------- Page 1: Home Render ----------

  function renderHomePage(periodTransactions, categoryMap) {
    var cur = state.settings.currency;
    var summary = calculateSummary(periodTransactions);

    els.kpiIncome.textContent = formatMoney(summary.incomeMinor, cur);
    els.kpiBalance.textContent = (summary.balanceMinor > 0 ? '+' : '') + formatMoney(summary.balanceMinor, cur);
    els.kpiExpense.textContent = formatMoney(summary.expenseMinor, cur);
    els.kpiAvgExpense.textContent = formatMoney(summary.avgExpenseMinor, cur);

    var totalFlow = summary.incomeMinor + summary.expenseMinor;
    var incShare = totalFlow > 0 ? Math.round((summary.incomeMinor / totalFlow) * 100) : 0;
    var expShare = summary.incomeMinor > 0
      ? Math.min(100, Math.round((summary.expenseMinor / summary.incomeMinor) * 100))
      : (summary.expenseMinor > 0 ? 100 : 0);
    var balShare = summary.savingsRate !== null ? Math.max(0, Math.min(100, Math.round(summary.savingsRate))) : 0;

    els.kpiIncomeBar.style.width = incShare + '%';
    els.kpiIncomePct.textContent = incShare + '%';

    els.kpiBalanceBar.style.width = balShare + '%';
    els.kpiBalancePct.textContent = summary.savingsRate === null ? '0%' : Math.round(summary.savingsRate) + '%';
    renderSavingsGauge(els.gaugeSavings, summary.savingsRate);

    els.kpiExpenseBar.style.width = expShare + '%';
    els.kpiExpensePct.textContent = expShare + '%';

    var opsShare = state.transactions.length > 0
      ? Math.round((summary.totalCount / state.transactions.length) * 100)
      : 0;
    els.kpiOpsBar.style.width = opsShare + '%';
    els.kpiOpsCount.textContent = summary.totalCount + ' опер.';

    var targetYear = ui.selectedYear !== null ? ui.selectedYear : new Date().getFullYear();
    var series = calculateMonthlySeries(targetYear);

    renderSparkline(els.sparkIncome, series.income, 'var(--gold)');
    renderSparkline(els.sparkExpense, series.expense, 'var(--lime)');
    renderSparkline(els.sparkNet, series.balance, '#e5e7eb');

    renderOverviewLinesChart(els.chartOverviewLines, series);
    renderComboBarLineChart(els.chartIncomeCombo, series.income, 'var(--gold)');
    renderComboBarLineChart(els.chartExpenseCombo, series.expense, 'var(--lime)');

    var incomeBreakdown = calculateCategoryBreakdown(periodTransactions, categoryMap, 'income');
    renderHorizontalComparisonBars(
      els.homeIncomeBars,
      incomeBreakdown,
      'hbar-fg-blue',
      'За выбранный период доходов нет'
    );

    var expenseBreakdown = calculateCategoryBreakdown(periodTransactions, categoryMap, 'expense');
    renderHorizontalComparisonBars(
      els.homeExpenseStructure,
      expenseBreakdown,
      'hbar-fg-lime',
      'За выбранный период расходов нет'
    );
  }

  // ---------- Page 2: Transactions Render ----------

  function renderCategorySelectForForm(selectedCategoryId) {
    var type = els.typeIncome.checked ? 'income' : 'expense';
    var filtered = state.categories.filter(function (c) { return c.type === type; });

    els.txCategory.textContent = '';
    filtered.forEach(function (cat) {
      els.txCategory.appendChild(createEl('option', {
        text: cat.icon + ' ' + cat.name,
        attrs: { value: cat.id }
      }));
    });

    if (selectedCategoryId && filtered.some(function (c) { return c.id === selectedCategoryId; })) {
      els.txCategory.value = selectedCategoryId;
    } else if (filtered.length > 0) {
      els.txCategory.value = filtered[0].id;
    }
  }

  function renderFilterCategorySelect() {
    var current = ui.filterCategory;
    els.filterCategory.textContent = '';
    els.filterCategory.appendChild(createEl('option', {
      text: 'Все категории',
      attrs: { value: 'all' }
    }));

    var expenses = state.categories.filter(function (c) { return c.type === 'expense'; });
    var incomes = state.categories.filter(function (c) { return c.type === 'income'; });

    if (expenses.length > 0) {
      var expGroup = createEl('optgroup', { attrs: { label: 'Расходы' } });
      expenses.forEach(function (c) {
        expGroup.appendChild(createEl('option', { text: c.icon + ' ' + c.name, attrs: { value: c.id } }));
      });
      els.filterCategory.appendChild(expGroup);
    }

    if (incomes.length > 0) {
      var incGroup = createEl('optgroup', { attrs: { label: 'Доходы' } });
      incomes.forEach(function (c) {
        incGroup.appendChild(createEl('option', { text: c.icon + ' ' + c.name, attrs: { value: c.id } }));
      });
      els.filterCategory.appendChild(incGroup);
    }

    var stillExists = current === 'all' || state.categories.some(function (c) { return c.id === current; });
    ui.filterCategory = stillExists ? current : 'all';
    els.filterCategory.value = ui.filterCategory;
  }

  function renderTransactionsPage(periodTransactions, categoryMap) {
    var filtered = filterHistoryTransactions(periodTransactions, categoryMap);
    var sorted = sortTransactions(filtered, ui.filterSort);
    var summary = calculateSummary(sorted);
    var cur = state.settings.currency;

    var hasFilters = ui.filterType !== 'all' ||
      ui.filterCategory !== 'all' ||
      ui.filterSearch.trim() !== '' ||
      ui.filterDateFrom !== '' ||
      ui.filterDateTo !== '';

    els.btnResetFilters.classList.toggle('hidden', !hasFilters);
    els.txCountBadge.textContent = String(sorted.length);

    els.txFilteredSummary.textContent = '';
    els.txFilteredSummary.appendChild(createEl('span', { text: 'Выбрано: ' + sorted.length }));
    els.txFilteredSummary.appendChild(createEl('span', {
      className: 'tx-sum-income',
      text: 'Доходы: +' + formatMoney(summary.incomeMinor, cur)
    }));
    els.txFilteredSummary.appendChild(createEl('span', {
      className: 'tx-sum-expense',
      text: 'Расходы: −' + formatMoney(summary.expenseMinor, cur)
    }));
    els.txFilteredSummary.appendChild(createEl('span', {
      className: 'tx-sum-net',
      text: 'Итог: ' + (summary.balanceMinor > 0 ? '+' : '') + formatMoney(summary.balanceMinor, cur)
    }));

    els.txList.textContent = '';
    if (sorted.length === 0) {
      els.txEmpty.classList.remove('hidden');
      els.txEmptyDesc.textContent = state.transactions.length === 0
        ? 'Внесите первый доход или расход через форму слева.'
        : 'Попробуйте изменить фильтры или выбрать другой период в боковой панели.';
      return;
    }

    els.txEmpty.classList.add('hidden');
    var frag = document.createDocumentFragment();

    sorted.forEach(function (tx) {
      var cat = getCategoryOrFallback(categoryMap, tx.categoryId, tx.type);
      var isEditing = ui.editingTxId === tx.id;

      var iconBadge = createEl('div', {
        className: 'tx-icon-badge',
        text: cat.icon,
        attrs: { 'aria-hidden': 'true' }
      });
      iconBadge.style.borderColor = cat.color;

      var topLine = createEl('div', { className: 'tx-top-line' }, [
        createEl('span', { className: 'tx-category', text: cat.name }),
        createEl('span', { className: 'tx-date', text: formatDateDisplay(tx.date) })
      ]);

      var mainChildren = [topLine];
      if (tx.note) {
        mainChildren.push(createEl('p', { className: 'tx-note', text: tx.note }));
      }

      var sign = tx.type === 'income' ? '+' : '−';
      var amountEl = createEl('div', {
        className: 'tx-amount ' + (tx.type === 'income' ? 'is-income' : 'is-expense'),
        text: sign + formatMoney(tx.amountMinor, cur)
      });

      var actionsEl = createEl('div', { className: 'tx-actions' }, [
        createEl('button', {
          className: 'btn-icon',
          text: '↻',
          attrs: { type: 'button', title: 'Повторить сегодня', 'aria-label': 'Повторить операцию' },
          dataset: { action: 'repeat', id: tx.id }
        }),
        createEl('button', {
          className: 'btn-icon',
          text: '✎',
          attrs: { type: 'button', title: 'Редактировать', 'aria-label': 'Редактировать операцию' },
          dataset: { action: 'edit', id: tx.id }
        }),
        createEl('button', {
          className: 'btn-icon btn-icon-danger',
          text: '🗑',
          attrs: { type: 'button', title: 'Удалить', 'aria-label': 'Удалить операцию' },
          dataset: { action: 'delete', id: tx.id }
        })
      ]);

      frag.appendChild(createEl('li', {
        className: 'tx-item' + (isEditing ? ' is-editing' : '')
      }, [iconBadge, createEl('div', { className: 'tx-main' }, mainChildren), amountEl, actionsEl]));
    });

    els.txList.appendChild(frag);
  }

  // ---------- Page 3: Analytics Render ----------

  function renderDonut(breakdown) {
    els.donutContainer.textContent = '';

    var svg = svgEl('svg', {
      viewBox: '0 0 200 200',
      class: 'donut-svg',
      role: 'img',
      'aria-label': 'Кольцевая диаграмма по категориям'
    });

    var radius = 70;
    var strokeWidth = 28;
    var circumference = 2 * Math.PI * radius;

    svg.appendChild(svgEl('circle', {
      cx: 100, cy: 100, r: radius,
      fill: 'none',
      stroke: 'var(--bar-track)',
      'stroke-width': strokeWidth
    }));

    var offset = 0;
    var activeFilter = ui.filterCategory;

    breakdown.items.forEach(function (item) {
      var dashLen = (item.percent / 100) * circumference;
      var segClass = 'donut-segment';
      if (activeFilter !== 'all' && activeFilter !== item.category.id) {
        segClass += ' is-dimmed';
      }

      var seg = svgEl('circle', {
        cx: 100, cy: 100, r: radius,
        fill: 'none',
        stroke: item.category.color,
        'stroke-width': strokeWidth,
        'stroke-dasharray': dashLen.toFixed(3) + ' ' + circumference.toFixed(3),
        'stroke-dashoffset': (-offset).toFixed(3),
        transform: 'rotate(-90 100 100)',
        class: segClass
      });
      seg.dataset.categoryId = item.category.id;

      var title = svgEl('title');
      title.textContent = item.category.name + ': ' +
        formatMoney(item.totalMinor, state.settings.currency) +
        ' (' + item.percent.toFixed(1) + '%)';
      seg.appendChild(title);

      svg.appendChild(seg);
      offset += dashLen;
    });

    els.donutContainer.appendChild(svg);
    els.donutContainer.appendChild(createEl('div', { className: 'donut-center' }, [
      createEl('span', {
        className: 'donut-center-label',
        text: ui.analyticsType === 'expense' ? 'Расходы' : 'Доходы'
      }),
      createEl('strong', {
        className: 'donut-center-value',
        text: formatMoney(breakdown.totalMinor, state.settings.currency)
      })
    ]));
  }

  function renderAnalyticsPage(periodTransactions, categoryMap) {
    var cur = state.settings.currency;
    els.analyticsBtnExpense.classList.toggle('is-active', ui.analyticsType === 'expense');
    els.analyticsBtnIncome.classList.toggle('is-active', ui.analyticsType === 'income');

    var breakdown = calculateCategoryBreakdown(periodTransactions, categoryMap, ui.analyticsType);

    // Top metric pills
    var filteredTypeTx = periodTransactions.filter(function (t) { return t.type === ui.analyticsType; });
    var maxTx = filteredTypeTx.reduce(function (best, t) {
      return !best || t.amountMinor > best.amountMinor ? t : best;
    }, null);

    els.analyticsMetricsPills.textContent = '';
    els.analyticsMetricsPills.appendChild(createEl('div', { className: 'metric-pill' }, [
      createEl('span', { text: 'Операций: ' }),
      createEl('strong', { text: String(filteredTypeTx.length) })
    ]));
    if (breakdown.items.length > 0) {
      els.analyticsMetricsPills.appendChild(createEl('div', { className: 'metric-pill' }, [
        createEl('span', { text: 'Топ категория: ' }),
        createEl('strong', { text: breakdown.items[0].category.name + ' (' + breakdown.items[0].percent.toFixed(1) + '%)' })
      ]));
    }
    if (maxTx) {
      els.analyticsMetricsPills.appendChild(createEl('div', { className: 'metric-pill' }, [
        createEl('span', { text: 'Макс. операция: ' }),
        createEl('strong', { text: formatMoney(maxTx.amountMinor, cur) })
      ]));
    }

    if (breakdown.items.length === 0) {
      els.donutContainer.classList.add('hidden');
      els.analyticsDonutEmpty.classList.remove('hidden');
      els.categoryBreakdown.classList.add('hidden');
      els.analyticsListEmpty.classList.remove('hidden');
    } else {
      els.donutContainer.classList.remove('hidden');
      els.analyticsDonutEmpty.classList.add('hidden');
      els.categoryBreakdown.classList.remove('hidden');
      els.analyticsListEmpty.classList.add('hidden');

      renderDonut(breakdown);

      els.categoryBreakdown.textContent = '';
      breakdown.items.forEach(function (item) {
        var dot = createEl('span', { className: 'cat-dot' });
        dot.style.backgroundColor = item.category.color;

        var barFill = createEl('div', { className: 'breakdown-bar-fill' });
        barFill.style.width = Math.max(2, item.percent).toFixed(1) + '%';
        barFill.style.backgroundColor = item.category.color;

        var btn = createEl('button', {
          className: 'breakdown-item' + (ui.filterCategory === item.category.id ? ' is-selected' : ''),
          attrs: { type: 'button', title: 'Перейти к операциям категории' },
          dataset: { categoryId: item.category.id }
        }, [
          createEl('div', { className: 'breakdown-top' }, [
            createEl('span', { className: 'breakdown-name' }, [
              dot,
              createEl('span', { text: item.category.icon + ' ' + item.category.name + ' (' + item.count + ')' })
            ]),
            createEl('span', { className: 'breakdown-values' }, [
              createEl('span', { className: 'breakdown-amount', text: formatMoney(item.totalMinor, cur) }),
              createEl('span', { className: 'breakdown-percent', text: item.percent.toFixed(1) + '%' })
            ])
          ]),
          createEl('div', { className: 'breakdown-bar' }, [barFill])
        ]);

        els.categoryBreakdown.appendChild(createEl('li', null, [btn]));
      });
    }

    var targetYear = ui.selectedYear !== null ? ui.selectedYear : new Date().getFullYear();
    els.analyticsYearSub.textContent = 'Помесячное сравнение за ' + targetYear + ' год';
    renderMonthlyComparisonChart(els.analyticsMonthlyComparison, calculateMonthlySeries(targetYear));
  }

  // ---------- Main Render ----------

  function renderApp() {
    applyTheme();
    els.currencySelect.value = state.settings.currency;

    renderNavigationAndTopbar();
    renderSlicers();

    var categoryMap = buildCategoryMap(state.categories);
    var periodTransactions = filterBySlicers(state.transactions);

    if (ui.currentPage === 'home') {
      renderHomePage(periodTransactions, categoryMap);
    } else if (ui.currentPage === 'transactions') {
      renderTransactionsPage(periodTransactions, categoryMap);
    } else if (ui.currentPage === 'analytics') {
      renderAnalyticsPage(periodTransactions, categoryMap);
    }
  }

  // ---------- Form & CRUD ----------

  function showFormError(msg) {
    if (!msg) {
      els.txFormError.classList.add('hidden');
      els.txFormError.textContent = '';
    } else {
      els.txFormError.textContent = msg;
      els.txFormError.classList.remove('hidden');
    }
  }

  function resetTxForm(keepType) {
    ui.editingTxId = null;
    els.formTitle.textContent = 'Новая операция';
    els.btnCancelEdit.classList.add('hidden');
    els.txSubmitBtn.textContent = 'Добавить операцию';

    if (!keepType) els.typeExpense.checked = true;
    renderCategorySelectForForm();
    els.txAmount.value = '';
    els.txDate.value = getTodayISO();
    els.txNote.value = '';
    showFormError('');
  }

  function startEditTransaction(txId) {
    var tx = state.transactions.find(function (t) { return t.id === txId; });
    if (!tx) return;

    ui.editingTxId = tx.id;
    els.formTitle.textContent = 'Редактирование операции';
    els.btnCancelEdit.classList.remove('hidden');
    els.txSubmitBtn.textContent = 'Сохранить изменения';

    if (tx.type === 'income') els.typeIncome.checked = true;
    else els.typeExpense.checked = true;

    renderCategorySelectForForm(tx.categoryId);
    els.txAmount.value = formatMinorPlain(tx.amountMinor);
    els.txDate.value = tx.date;
    els.txNote.value = tx.note;
    showFormError('');

    renderApp();
    els.txAmount.focus();
  }

  function repeatTransaction(txId) {
    var tx = state.transactions.find(function (t) { return t.id === txId; });
    if (!tx) return;

    ui.editingTxId = null;
    els.formTitle.textContent = 'Новая операция';
    els.btnCancelEdit.classList.add('hidden');
    els.txSubmitBtn.textContent = 'Добавить операцию';

    if (tx.type === 'income') els.typeIncome.checked = true;
    else els.typeExpense.checked = true;

    renderCategorySelectForForm(tx.categoryId);
    els.txAmount.value = formatMinorPlain(tx.amountMinor);
    els.txDate.value = getTodayISO();
    els.txNote.value = tx.note;
    showFormError('');

    renderApp();
    els.txAmount.focus();
    showToast('Поля заполнены по шаблону — проверьте и нажмите «Добавить»');
  }

  function deleteTransactionWithUndo(txId) {
    var idx = state.transactions.findIndex(function (t) { return t.id === txId; });
    if (idx === -1) return;

    var removed = state.transactions[idx];
    state.transactions.splice(idx, 1);
    if (ui.editingTxId === txId) resetTxForm(true);

    saveState();
    renderApp();

    showToast('Операция удалена', {
      undoLabel: 'Отменить',
      onUndo: function () {
        if (state.transactions.some(function (t) { return t.id === removed.id; })) return;
        state.transactions.splice(Math.min(idx, state.transactions.length), 0, removed);
        saveState();
        renderApp();
      }
    });
  }

  function handleTxSubmit(e) {
    e.preventDefault();
    showFormError('');

    var type = els.typeIncome.checked ? 'income' : 'expense';
    var amountMinor = parseAmountToMinor(els.txAmount.value);
    if (amountMinor === null) {
      showFormError('Введите корректную положительную сумму (например: 450 или 199.90).');
      els.txAmount.focus();
      return;
    }

    var date = els.txDate.value;
    if (!isValidISODate(date)) {
      showFormError('Выберите корректную дату операции.');
      els.txDate.focus();
      return;
    }

    var categoryId = els.txCategory.value;
    if (!state.categories.some(function (c) { return c.id === categoryId && c.type === type; })) {
      showFormError('Выберите категорию для выбранного типа операции.');
      els.txCategory.focus();
      return;
    }

    var note = els.txNote.value.trim().slice(0, 120);
    var nowISO = new Date().toISOString();

    if (ui.editingTxId) {
      var existing = state.transactions.find(function (t) { return t.id === ui.editingTxId; });
      if (existing) {
        existing.type = type;
        existing.amountMinor = amountMinor;
        existing.categoryId = categoryId;
        existing.date = date;
        existing.note = note;
        existing.updatedAt = nowISO;
        saveState();
        resetTxForm(true);
        renderApp();
        showToast('Операция обновлена');
        return;
      }
    }

    state.transactions.push({
      id: generateId('tx'),
      type: type,
      amountMinor: amountMinor,
      categoryId: categoryId,
      date: date,
      note: note,
      createdAt: nowISO,
      updatedAt: nowISO
    });

    // Ensure selected year matches added transaction year if currently filtered
    var txYear = Number(date.slice(0, 4));
    if (ui.selectedYear !== null && ui.selectedYear !== txYear) {
      ui.selectedYear = txYear;
      ui.selectedQuarter = null;
      ui.selectedMonth = null;
    }

    saveState();
    resetTxForm(true);
    renderApp();
    showToast('Операция добавлена');
  }

  // ---------- Categories Management ----------

  function renderIconPicker() {
    els.catIconPicker.textContent = '';
    CUSTOM_ICONS.forEach(function (icon) {
      els.catIconPicker.appendChild(createEl('button', {
        className: 'icon-choice' + (ui.selectedIcon === icon ? ' is-selected' : ''),
        text: icon,
        attrs: { type: 'button', 'aria-label': 'Иконка ' + icon },
        dataset: { icon: icon }
      }));
    });
  }

  function renderManageCategoriesList() {
    els.catManageList.textContent = '';
    state.categories.forEach(function (cat) {
      var dot = createEl('span', { className: 'cat-dot' });
      dot.style.backgroundColor = cat.color;

      var info = createEl('div', { className: 'cat-manage-info' }, [
        dot,
        createEl('span', { text: cat.icon + ' ' + cat.name }),
        createEl('span', {
          className: 'cat-type-tag ' + (cat.type === 'income' ? 'is-income' : 'is-expense'),
          text: cat.type === 'income' ? 'Доход' : 'Расход'
        })
      ]);

      var right = cat.isCustom
        ? createEl('button', {
            className: 'btn-icon btn-icon-danger',
            text: '🗑',
            attrs: { type: 'button', title: 'Удалить категорию', 'aria-label': 'Удалить категорию' },
            dataset: { deleteCategoryId: cat.id }
          })
        : createEl('span', { className: 'optional', text: 'Базовая' });

      els.catManageList.appendChild(createEl('li', { className: 'cat-manage-item' }, [info, right]));
    });
  }

  function openCategoriesDialog() {
    els.catFormError.classList.add('hidden');
    els.catName.value = '';
    renderIconPicker();
    renderManageCategoriesList();
    els.categoriesDialog.showModal();
  }

  function handleAddCategory(e) {
    e.preventDefault();
    els.catFormError.classList.add('hidden');

    var name = els.catName.value.trim().slice(0, 32);
    var type = els.catType.value === 'income' ? 'income' : 'expense';
    var color = /^#[0-9a-fA-F]{6}$/.test(els.catColor.value) ? els.catColor.value : '#d9f900';

    if (!name) {
      els.catFormError.textContent = 'Введите название категории.';
      els.catFormError.classList.remove('hidden');
      els.catName.focus();
      return;
    }

    if (state.categories.some(function (c) { return c.type === type && c.name.toLowerCase() === name.toLowerCase(); })) {
      els.catFormError.textContent = 'Категория с таким названием уже существует.';
      els.catFormError.classList.remove('hidden');
      return;
    }

    state.categories.push({
      id: generateId('cat_custom'),
      name: name,
      type: type,
      icon: ui.selectedIcon || '📦',
      color: color,
      isCustom: true
    });

    saveState();
    els.catName.value = '';
    renderManageCategoriesList();
    renderCategorySelectForForm(els.txCategory.value);
    renderFilterCategorySelect();
    renderApp();
    showToast('Категория «' + name + '» добавлена');
  }

  function performDeleteCategory(cat) {
    var fallbackId = cat.type === 'income' ? 'cat_inc_other' : 'cat_exp_other';
    state.transactions.forEach(function (tx) {
      if (tx.categoryId === cat.id) tx.categoryId = fallbackId;
    });
    state.categories = state.categories.filter(function (c) { return c.id !== cat.id; });
    if (ui.filterCategory === cat.id) ui.filterCategory = 'all';

    saveState();
    renderManageCategoriesList();
    renderCategorySelectForForm();
    renderFilterCategorySelect();
    renderApp();
    showToast('Категория удалена');
  }

  function requestDeleteCategory(catId) {
    var cat = state.categories.find(function (c) { return c.id === catId && c.isCustom; });
    if (!cat) return;

    var usedCount = state.transactions.filter(function (tx) { return tx.categoryId === cat.id; }).length;
    if (usedCount === 0) {
      performDeleteCategory(cat);
      return;
    }

    var targetName = cat.type === 'income' ? '«Прочие доходы»' : '«Прочие расходы»';
    openConfirmDialog(
      'В категории «' + cat.name + '» найдено операций: ' + usedCount +
      '. При удалении они будут перенесены в ' + targetName + '. Продолжить?',
      function () { performDeleteCategory(cat); }
    );
  }

  // ---------- Export / Import ----------

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportJSON() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, 'finance-backup-' + getTodayISO() + '.json');
    showToast('Резервная копия JSON скачана');
  }

  function escapeCsvCell(val) {
    var str = String(val == null ? '' : val);
    if (/[;"\n\r]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function exportCSV() {
    var categoryMap = buildCategoryMap(state.categories);
    var periodTx = filterBySlicers(state.transactions);
    var filtered = filterHistoryTransactions(periodTx, categoryMap);
    var sorted = sortTransactions(filtered, ui.filterSort);

    if (sorted.length === 0) {
      showToast('Нет операций для экспорта в CSV за текущий выбор');
      return;
    }

    var lines = ['Дата;Тип;Категория;Сумма;Валюта;Комментарий'];
    sorted.forEach(function (tx) {
      var cat = getCategoryOrFallback(categoryMap, tx.categoryId, tx.type);
      lines.push([
        escapeCsvCell(tx.date),
        escapeCsvCell(tx.type === 'income' ? 'Доход' : 'Расход'),
        escapeCsvCell(cat.name),
        escapeCsvCell(formatMinorPlain(tx.amountMinor).replace('.', ',')),
        escapeCsvCell(state.settings.currency),
        escapeCsvCell(tx.note)
      ].join(';'));
    });

    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, 'finance-export-' + getTodayISO() + '.csv');
    showToast('CSV-отчёт скачан (' + sorted.length + ' операций)');
  }

  function validateImportedPayload(parsed) {
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
      return { error: 'Некорректная структура файла: отсутствует массив transactions.' };
    }

    var categories = Array.isArray(parsed.categories)
      ? parsed.categories.map(sanitizeCategory).filter(Boolean)
      : [];

    var transactions = [];
    var invalidCount = 0;
    parsed.transactions.forEach(function (item) {
      var clean = sanitizeTransaction(item);
      if (clean) transactions.push(clean);
      else invalidCount += 1;
    });

    if (transactions.length === 0 && parsed.transactions.length > 0) {
      return { error: 'Ни одна операция в файле не прошла проверку формата.' };
    }

    var settings = null;
    if (parsed.settings && typeof parsed.settings === 'object') {
      settings = {
        currency: CURRENCIES[parsed.settings.currency] ? parsed.settings.currency : state.settings.currency,
        theme: (parsed.settings.theme === 'light' || parsed.settings.theme === 'dark')
          ? parsed.settings.theme
          : state.settings.theme
      };
    }

    return { categories: categories, transactions: transactions, invalidCount: invalidCount, settings: settings };
  }

  function openImportDialog() {
    ui.pendingImport = null;
    els.importFile.value = '';
    els.importPreview.classList.add('hidden');
    els.importPreview.textContent = '';
    els.importError.classList.add('hidden');
    els.btnConfirmImport.disabled = true;
    els.importDialog.showModal();
  }

  function handleImportFileChange() {
    ui.pendingImport = null;
    els.importPreview.classList.add('hidden');
    els.importError.classList.add('hidden');
    els.btnConfirmImport.disabled = true;

    var file = els.importFile.files && els.importFile.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ''));
        var result = validateImportedPayload(parsed);
        if (result.error) {
          els.importError.textContent = result.error;
          els.importError.classList.remove('hidden');
          return;
        }
        ui.pendingImport = result;
        var previewText = 'Найдено операций: ' + result.transactions.length + ', категорий: ' + result.categories.length + '.';
        if (result.invalidCount > 0) {
          previewText += ' Пропущено некорректных записей: ' + result.invalidCount + '.';
        }
        els.importPreview.textContent = previewText;
        els.importPreview.classList.remove('hidden');
        els.btnConfirmImport.disabled = false;
      } catch (err) {
        els.importError.textContent = 'Ошибка чтения JSON: проверьте корректность файла.';
        els.importError.classList.remove('hidden');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function handleImportSubmit(e) {
    e.preventDefault();
    if (!ui.pendingImport) return;

    var modeInput = els.importForm.querySelector('input[name="import-mode"]:checked');
    var mode = modeInput ? modeInput.value : 'merge';
    var data = ui.pendingImport;

    if (mode === 'replace') {
      state.categories = data.categories.length > 0 ? ensureFallbackCategories(data.categories) : cloneDefaults();
      state.transactions = data.transactions;
      if (data.settings) {
        state.settings.currency = data.settings.currency;
        state.settings.locale = CURRENCIES[data.settings.currency].locale;
        state.settings.theme = data.settings.theme;
      }
      showToast('Данные заменены (импортировано операций: ' + data.transactions.length + ')');
    } else {
      var catIds = {};
      state.categories.forEach(function (c) { catIds[c.id] = true; });
      data.categories.forEach(function (c) {
        if (!catIds[c.id]) {
          state.categories.push(c);
          catIds[c.id] = true;
        }
      });

      var txIds = {};
      state.transactions.forEach(function (t) { txIds[t.id] = true; });
      var added = 0;
      data.transactions.forEach(function (t) {
        if (!txIds[t.id]) {
          state.transactions.push(t);
          txIds[t.id] = true;
          added += 1;
        }
      });
      showToast('Импорт завершён: добавлено новых операций — ' + added);
    }

    saveState();
    renderCategorySelectForForm();
    renderFilterCategorySelect();
    renderApp();
    els.importDialog.close();
  }

  // ---------- Confirm Dialog & Toasts ----------

  function openConfirmDialog(message, onConfirm) {
    els.confirmMessage.textContent = message;
    ui.confirmCallback = onConfirm;
    els.confirmDialog.showModal();
  }

  function showToast(message, opts) {
    var toast = createEl('div', { className: 'toast' });
    toast.appendChild(createEl('span', { text: message }));

    var timerId = null;
    function dismiss() {
      if (timerId) clearTimeout(timerId);
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }

    if (opts && opts.undoLabel && typeof opts.onUndo === 'function') {
      var undoBtn = createEl('button', {
        className: 'toast-undo',
        text: opts.undoLabel,
        attrs: { type: 'button' }
      });
      undoBtn.addEventListener('click', function () {
        opts.onUndo();
        dismiss();
      });
      toast.appendChild(undoBtn);
    }

    els.toastContainer.appendChild(toast);
    timerId = setTimeout(dismiss, opts && opts.onUndo ? 5500 : 3200);
  }

  // ---------- Events ----------

  function bindEvents() {
    window.addEventListener('hashchange', function () {
      ui.currentPage = parseHashRoute();
      renderApp();
    });

    document.querySelectorAll('[data-nav]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        navigateTo(link.dataset.nav);
      });
    });

    els.btnMobileMenu.addEventListener('click', function () {
      var isOpen = els.sidebarCollapsible.classList.toggle('is-open');
      els.btnMobileMenu.setAttribute('aria-expanded', String(isOpen));
    });

    els.btnQuickAdd.addEventListener('click', function () {
      navigateTo('transactions');
      setTimeout(function () { els.txAmount.focus(); }, 40);
    });

    // Slicers
    els.slicerYears.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-year]');
      if (!btn) return;
      var y = Number(btn.dataset.year);
      ui.selectedYear = ui.selectedYear === y ? null : y;
      renderApp();
    });

    els.slicerQuarters.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-quarter]');
      if (!btn) return;
      var q = Number(btn.dataset.quarter);
      ui.selectedQuarter = ui.selectedQuarter === q ? null : q;
      ui.selectedMonth = null;
      renderApp();
    });

    els.slicerMonths.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-month]');
      if (!btn) return;
      var m = Number(btn.dataset.month);
      ui.selectedMonth = ui.selectedMonth === m ? null : m;
      if (ui.selectedMonth !== null) {
        ui.selectedQuarter = Math.floor(m / 3) + 1;
      }
      renderApp();
    });

    document.querySelectorAll('[data-clear-slicer]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var which = btn.dataset.clearSlicer;
        if (which === 'year') ui.selectedYear = null;
        else if (which === 'quarter') ui.selectedQuarter = null;
        else if (which === 'month') ui.selectedMonth = null;
        renderApp();
      });
    });

    // Home bars jump to filtered transactions
    function handleHomeJump(e) {
      var btn = e.target.closest('[data-jump-category-id]');
      if (!btn) return;
      ui.filterCategory = btn.dataset.jumpCategoryId;
      ui.filterType = btn.dataset.jumpType || 'all';
      els.filterCategory.value = ui.filterCategory;
      els.filterType.value = ui.filterType;
      navigateTo('transactions');
    }
    els.homeIncomeBars.addEventListener('click', handleHomeJump);
    els.homeExpenseStructure.addEventListener('click', handleHomeJump);

    // Settings
    els.currencySelect.addEventListener('change', function () {
      var code = els.currencySelect.value;
      if (CURRENCIES[code]) {
        state.settings.currency = code;
        state.settings.locale = CURRENCIES[code].locale;
        saveState();
        renderApp();
      }
    });

    els.themeSelect.addEventListener('change', function () {
      state.settings.theme = els.themeSelect.value === 'light' ? 'light' : 'dark';
      saveState();
      applyTheme();
    });

    // Transaction form
    els.typeExpense.addEventListener('change', function () { renderCategorySelectForForm(); });
    els.typeIncome.addEventListener('change', function () { renderCategorySelectForForm(); });
    els.btnCancelEdit.addEventListener('click', function () {
      resetTxForm(false);
      renderApp();
    });
    els.txForm.addEventListener('submit', handleTxSubmit);

    // Filters on Transactions page
    els.filterSearch.addEventListener('input', function () {
      ui.filterSearch = els.filterSearch.value;
      renderApp();
    });
    els.filterType.addEventListener('change', function () {
      ui.filterType = els.filterType.value;
      renderApp();
    });
    els.filterCategory.addEventListener('change', function () {
      ui.filterCategory = els.filterCategory.value;
      renderApp();
    });
    els.filterSort.addEventListener('change', function () {
      ui.filterSort = els.filterSort.value;
      renderApp();
    });
    els.filterDateFrom.addEventListener('change', function () {
      ui.filterDateFrom = els.filterDateFrom.value;
      renderApp();
    });
    els.filterDateTo.addEventListener('change', function () {
      ui.filterDateTo = els.filterDateTo.value;
      renderApp();
    });

    els.btnResetFilters.addEventListener('click', function () {
      ui.filterSearch = '';
      ui.filterType = 'all';
      ui.filterCategory = 'all';
      ui.filterDateFrom = '';
      ui.filterDateTo = '';
      els.filterSearch.value = '';
      els.filterType.value = 'all';
      els.filterCategory.value = 'all';
      els.filterDateFrom.value = '';
      els.filterDateTo.value = '';
      renderApp();
    });

    els.txList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var action = btn.dataset.action;
      var id = btn.dataset.id;
      if (action === 'repeat') repeatTransaction(id);
      else if (action === 'edit') startEditTransaction(id);
      else if (action === 'delete') deleteTransactionWithUndo(id);
    });

    // Analytics page
    els.analyticsBtnExpense.addEventListener('click', function () {
      ui.analyticsType = 'expense';
      renderApp();
    });
    els.analyticsBtnIncome.addEventListener('click', function () {
      ui.analyticsType = 'income';
      renderApp();
    });

    function jumpFromAnalytics(categoryId) {
      if (!categoryId) return;
      ui.filterCategory = categoryId;
      ui.filterType = 'all';
      els.filterCategory.value = categoryId;
      els.filterType.value = 'all';
      navigateTo('transactions');
    }

    els.donutContainer.addEventListener('click', function (e) {
      var seg = e.target.closest('[data-category-id]');
      if (seg) jumpFromAnalytics(seg.dataset.categoryId);
    });
    els.categoryBreakdown.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-category-id]');
      if (btn) jumpFromAnalytics(btn.dataset.categoryId);
    });

    // Categories modal
    els.btnOpenCategories.addEventListener('click', openCategoriesDialog);
    els.catForm.addEventListener('submit', handleAddCategory);
    els.catIconPicker.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-icon]');
      if (!btn) return;
      ui.selectedIcon = btn.dataset.icon;
      renderIconPicker();
    });
    els.catManageList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-delete-category-id]');
      if (btn) requestDeleteCategory(btn.dataset.deleteCategoryId);
    });

    // Import / Export / Reset
    els.btnExportJson.addEventListener('click', exportJSON);
    els.btnExportCsv.addEventListener('click', exportCSV);
    els.btnOpenImport.addEventListener('click', openImportDialog);
    els.importFile.addEventListener('change', handleImportFileChange);
    els.importForm.addEventListener('submit', handleImportSubmit);

    els.btnResetData.addEventListener('click', function () {
      openConfirmDialog(
        'Вы уверены, что хотите удалить все операции и пользовательские категории? Рекомендуем сначала сделать экспорт JSON.',
        function () {
          var currentCurrency = state.settings.currency;
          var currentTheme = state.settings.theme;
          state = createDefaultState();
          state.settings.currency = currentCurrency;
          state.settings.locale = CURRENCIES[currentCurrency].locale;
          state.settings.theme = currentTheme;
          saveState();
          resetTxForm(false);
          renderFilterCategorySelect();
          renderApp();
          showToast('Все данные очищены');
        }
      );
    });

    els.confirmCancelBtn.addEventListener('click', function () {
      ui.confirmCallback = null;
      els.confirmDialog.close();
    });
    els.confirmOkBtn.addEventListener('click', function () {
      var cb = ui.confirmCallback;
      ui.confirmCallback = null;
      els.confirmDialog.close();
      if (typeof cb === 'function') cb();
    });

    document.querySelectorAll('[data-close-dialog]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dlg = document.getElementById(btn.dataset.closeDialog);
        if (dlg && dlg.open) dlg.close();
      });
    });
  }

  // ---------- Init ----------

  function init() {
    cacheDom();
    els.txDate.value = getTodayISO();
    renderCategorySelectForForm();
    renderFilterCategorySelect();
    bindEvents();
    renderApp();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

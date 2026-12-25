(function () {
  'use strict';

  /* ==========================================================================
     Константы и начальные данные
     ========================================================================== */

  const STORAGE_KEY = 'mybudget_state_v1';
  const SCHEMA_VERSION = 1;
  const MAX_AMOUNT_CENTS = 99999999999; // 999 999 999.99

  const CURRENCIES = {
    RUB: { symbol: '₽', locale: 'ru-RU' },
    USD: { symbol: '$', locale: 'ru-RU' },
    EUR: { symbol: '€', locale: 'ru-RU' },
    KZT: { symbol: '₸', locale: 'ru-RU' },
    BYN: { symbol: 'Br', locale: 'ru-RU' },
    UAH: { symbol: '₴', locale: 'ru-RU' },
  };

  const MONTHS_NOMINATIVE = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
  ];

  const MONTHS_GENITIVE = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
  ];

  const MONTHS_SHORT = [
    'янв', 'фев', 'мар', 'апр', 'май', 'июн',
    'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
  ];

  const COLOR_SWATCHES = [
    '#6366f1', '#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b',
    '#ec4899', '#ef4444', '#14b8a6', '#f97316', '#16a34a',
    '#0284c7', '#64748b',
  ];

  const EMOJI_SWATCHES = {
    expense: ['🏠', '💡', '🛒', '🔁', '🚇', '☕', '💊', '🛍️', '🎬', '🚗', '🐾', '✈️', '📚', '🏋️', '📱', '🎁'],
    income: ['💼', '🏆', '💻', '📈', '🎁', '💰', '🏦', '🧾', '🤝', '🪙', '🎯', '📦'],
  };

  const SYSTEM_CATEGORY_IDS = {
    expense: 'cat_exp_other',
    income: 'cat_inc_other',
  };

  function createDefaultCategories() {
    return [
      // Расходы
      { id: 'cat_exp_rent', name: 'Аренда', type: 'expense', icon: '🏠', color: '#6366f1', isSystem: false },
      { id: 'cat_exp_utilities', name: 'Коммуналка', type: 'expense', icon: '💡', color: '#0ea5e9', isSystem: false },
      { id: 'cat_exp_groceries', name: 'Продукты', type: 'expense', icon: '🛒', color: '#10b981', isSystem: false },
      { id: 'cat_exp_subscriptions', name: 'Подписки', type: 'expense', icon: '🔁', color: '#8b5cf6', isSystem: false },
      { id: 'cat_exp_transport', name: 'Транспорт', type: 'expense', icon: '🚇', color: '#f59e0b', isSystem: false },
      { id: 'cat_exp_dining', name: 'Кафе и рестораны', type: 'expense', icon: '☕', color: '#ec4899', isSystem: false },
      { id: 'cat_exp_health', name: 'Здоровье', type: 'expense', icon: '💊', color: '#ef4444', isSystem: false },
      { id: 'cat_exp_shopping', name: 'Покупки', type: 'expense', icon: '🛍️', color: '#14b8a6', isSystem: false },
      { id: 'cat_exp_fun', name: 'Развлечения', type: 'expense', icon: '🎬', color: '#f97316', isSystem: false },
      { id: 'cat_exp_other', name: 'Другое', type: 'expense', icon: '📦', color: '#64748b', isSystem: true },

      // Доходы
      { id: 'cat_inc_salary', name: 'Зарплата', type: 'income', icon: '💼', color: '#16a34a', isSystem: false },
      { id: 'cat_inc_bonus', name: 'Премия', type: 'income', icon: '🏆', color: '#059669', isSystem: false },
      { id: 'cat_inc_side', name: 'Подработка', type: 'income', icon: '💻', color: '#0284c7', isSystem: false },
      { id: 'cat_inc_invest', name: 'Инвестиции', type: 'income', icon: '📈', color: '#7c3aed', isSystem: false },
      { id: 'cat_inc_gift', name: 'Подарок и кэшбэк', type: 'income', icon: '🎁', color: '#db2777', isSystem: false },
      { id: 'cat_inc_other', name: 'Другое', type: 'income', icon: '💰', color: '#64748b', isSystem: true },
    ];
  }

  /* ==========================================================================
     Утилиты: даты, деньги, строки, безопасность
     ========================================================================== */

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function formatLocalISO(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function getTodayISO() {
    return formatLocalISO(new Date());
  }

  function isValidISODate(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
    const [y, m, d] = str.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function getMonthKey(isoDate) {
    return isoDate.slice(0, 7); // YYYY-MM
  }

  function formatMonthKey(year, monthIndex) {
    return `${year}-${pad2(monthIndex + 1)}`;
  }

  function addMonths(year, monthIndex, delta) {
    const dt = new Date(year, monthIndex + delta, 1);
    return { year: dt.getFullYear(), month: dt.getMonth() };
  }

  function getDaysInMonth(year, monthIndex) {
    return new Date(year, monthIndex + 1, 0).getDate();
  }

  function getDaysInYear(year) {
    return ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
  }

  function formatDateHeading(isoDate) {
    const today = new Date();
    const todayISO = formatLocalISO(today);
    if (isoDate === todayISO) return 'Сегодня';

    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (isoDate === formatLocalISO(yesterday)) return 'Вчера';

    const [y, m, d] = isoDate.split('-').map(Number);
    if (y === today.getFullYear()) {
      return `${d} ${MONTHS_GENITIVE[m - 1]}`;
    }
    return `${d} ${MONTHS_GENITIVE[m - 1]} ${y}`;
  }

  function formatShortDate(isoDate) {
    const [y, m, d] = isoDate.split('-').map(Number);
    return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
  }

  function parseAmountToCents(raw) {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
    const value = Number(cleaned);
    if (!Number.isFinite(value) || value <= 0) return null;
    const cents = Math.round(value * 100);
    if (cents <= 0 || cents > MAX_AMOUNT_CENTS) return null;
    return cents;
  }

  function formatMoney(cents, options = {}) {
    const currency = state.settings.currency in CURRENCIES ? state.settings.currency : 'RUB';
    const hasFraction = Math.abs(cents) % 100 !== 0;
    const amount = cents / 100;
    const formatted = new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency,
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(Math.abs(amount));

    if (options.signed) {
      if (cents > 0) return `+${formatted}`;
      if (cents < 0) return `−${formatted}`;
      return formatted;
    }
    return cents < 0 ? `−${formatted}` : formatted;
  }

  function formatCompactNumber(value) {
    const abs = Math.abs(value);
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace('.', ',')} млн`;
    if (abs >= 1_000) return `${(value / 1_000).toFixed(abs >= 10_000 || abs % 1_000 === 0 ? 0 : 1).replace('.', ',')} тыс`;
    return String(Math.round(value));
  }

  function pluralize(count, one, few, many) {
    const n = Math.abs(count) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId(prefix) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function isValidHexColor(color) {
    return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color);
  }

  function hexToRgba(hex, alpha) {
    if (!isValidHexColor(hex)) return `rgba(100, 116, 139, ${alpha})`;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function niceMax(value) {
    if (value <= 0) return 1000;
    const power = Math.pow(10, Math.floor(Math.log10(value)));
    const fraction = value / power;
    let nice;
    if (fraction <= 1) nice = 1;
    else if (fraction <= 2) nice = 2;
    else if (fraction <= 2.5) nice = 2.5;
    else if (fraction <= 5) nice = 5;
    else nice = 10;
    return nice * power;
  }

  /* ==========================================================================
     Состояние приложения и хранение
     ========================================================================== */

  const now = new Date();

  let state = loadState();

  const ui = {
    periodMode: 'month', // 'month' | 'year' | 'all'
    anchorYear: now.getFullYear(),
    anchorMonth: now.getMonth(),
    chartType: 'expense',
    filters: {
      type: 'all',
      categoryId: 'all',
      query: '',
      sort: 'date_desc',
    },
    editingTxId: null,
    txFormType: 'expense',
    catTab: 'expense',
    editingCatId: null,
    pendingUndo: null,
  };

  function getPreferredTheme() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch (_) {
      // ignore
    }
    return 'light';
  }

  function createEmptyState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      settings: {
        currency: 'RUB',
        theme: getPreferredTheme(),
      },
      categories: createDefaultCategories(),
      transactions: [],
    };
  }

  function ensureSystemCategories(categories) {
    const result = [...categories];
    const defaults = createDefaultCategories();
    (['expense', 'income']).forEach((type) => {
      const sysId = SYSTEM_CATEGORY_IDS[type];
      if (!result.some((c) => c.id === sysId)) {
        const def = defaults.find((d) => d.id === sysId);
        if (def) result.push({ ...def });
      }
    });
    return result;
  }

  function normalizeState(raw) {
    const base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;

    const settings = {
      currency: raw.settings && raw.settings.currency in CURRENCIES ? raw.settings.currency : 'RUB',
      theme: raw.settings && (raw.settings.theme === 'dark' || raw.settings.theme === 'light')
        ? raw.settings.theme
        : getPreferredTheme(),
    };

    const rawCats = Array.isArray(raw.categories) ? raw.categories : createDefaultCategories();
    const seenCatIds = new Set();
    const categories = [];

    for (const c of rawCats) {
      if (!c || typeof c !== 'object') continue;
      const type = c.type === 'income' ? 'income' : (c.type === 'expense' ? 'expense' : null);
      const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : null;
      const name = typeof c.name === 'string' ? c.name.trim().slice(0, 32) : '';
      if (!type || !id || !name || seenCatIds.has(id)) continue;
      seenCatIds.add(id);
      categories.push({
        id,
        name,
        type,
        icon: typeof c.icon === 'string' && c.icon.trim() ? c.icon.trim().slice(0, 4) : '🏷️',
        color: isValidHexColor(c.color) ? c.color : '#64748b',
        isSystem: id === SYSTEM_CATEGORY_IDS[type] || Boolean(c.isSystem),
      });
    }

    const ensuredCategories = ensureSystemCategories(categories);
    const catMap = new Map(ensuredCategories.map((c) => [c.id, c]));

    const rawTxs = Array.isArray(raw.transactions) ? raw.transactions : [];
    const seenTxIds = new Set();
    const transactions = [];

    for (const t of rawTxs) {
      if (!t || typeof t !== 'object') continue;
      const type = t.type === 'income' ? 'income' : (t.type === 'expense' ? 'expense' : null);
      const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : generateId('tx');
      const amountCents = Number.isInteger(t.amountCents) ? t.amountCents : Math.round(Number(t.amountCents));
      const date = isValidISODate(t.date) ? t.date : null;
      if (!type || !date || !Number.isFinite(amountCents) || amountCents <= 0 || amountCents > MAX_AMOUNT_CENTS) {
        continue;
      }
      if (seenTxIds.has(id)) continue;
      seenTxIds.add(id);

      let categoryId = typeof t.categoryId === 'string' ? t.categoryId : SYSTEM_CATEGORY_IDS[type];
      const cat = catMap.get(categoryId);
      if (!cat || cat.type !== type) {
        categoryId = SYSTEM_CATEGORY_IDS[type];
      }

      const timestamp = typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString();
      transactions.push({
        id,
        type,
        amountCents,
        categoryId,
        date,
        note: typeof t.note === 'string' ? t.note.trim().slice(0, 160) : '',
        createdAt: timestamp,
        updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : timestamp,
      });
    }

    return {
      schemaVersion: SCHEMA_VERSION,
      settings,
      categories: ensuredCategories,
      transactions,
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return createEmptyState();
      const parsed = JSON.parse(saved);
      return normalizeState(parsed);
    } catch (_) {
      return createEmptyState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      showToast('Не удалось сохранить данные в браузере (хранилище переполнено или заблокировано).', 'error');
      return false;
    }
  }

  /* ==========================================================================
     Ссылки на DOM-элементы
     ========================================================================== */

  const els = {
    html: document.documentElement,
    periodBtns: document.querySelectorAll('[data-period]'),
    periodNav: document.getElementById('period-nav'),
    periodLabel: document.getElementById('period-label'),
    btnPeriodPrev: document.getElementById('btn-period-prev'),
    btnPeriodNext: document.getElementById('btn-period-next'),
    btnPeriodToday: document.getElementById('btn-period-today'),

    kpiBalanceBadge: document.getElementById('kpi-balance-badge'),
    kpiBalanceValue: document.getElementById('kpi-balance-value'),
    kpiBalanceMeta: document.getElementById('kpi-balance-meta'),
    kpiIncomeValue: document.getElementById('kpi-income-value'),
    kpiIncomeMeta: document.getElementById('kpi-income-meta'),
    kpiExpenseValue: document.getElementById('kpi-expense-value'),
    kpiExpenseMeta: document.getElementById('kpi-expense-meta'),
    kpiSavingsValue: document.getElementById('kpi-savings-value'),
    kpiSavingsMeta: document.getElementById('kpi-savings-meta'),

    chartTypeBtns: document.querySelectorAll('[data-chart-type]'),
    donutContainer: document.getElementById('donut-container'),
    barSubtitle: document.getElementById('bar-subtitle'),
    barContainer: document.getElementById('bar-chart-container'),
    tooltip: document.getElementById('chart-tooltip'),

    historySummary: document.getElementById('history-summary'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    filterTypeBtns: document.querySelectorAll('[data-filter-type]'),
    filterCategory: document.getElementById('filter-category'),
    filterSearch: document.getElementById('filter-search'),
    filterSort: document.getElementById('filter-sort'),
    txList: document.getElementById('tx-list'),

    // Модалка операции
    txModal: document.getElementById('tx-modal'),
    txModalTitle: document.getElementById('tx-modal-title'),
    txForm: document.getElementById('tx-form'),
    txTypeBtns: document.querySelectorAll('[data-tx-type]'),
    txAmount: document.getElementById('tx-amount'),
    txCurrencySymbol: document.getElementById('tx-currency-symbol'),
    txCategory: document.getElementById('tx-category'),
    txDate: document.getElementById('tx-date'),
    txNote: document.getElementById('tx-note'),
    txFormError: document.getElementById('tx-form-error'),
    btnTxSaveMore: document.getElementById('btn-tx-save-more'),
    btnTxSubmit: document.getElementById('btn-tx-submit'),

    // Модалка категорий
    catModal: document.getElementById('categories-modal'),
    catTabBtns: document.querySelectorAll('[data-cat-tab]'),
    catList: document.getElementById('cat-list'),
    catForm: document.getElementById('cat-form'),
    catEditorTitle: document.getElementById('cat-editor-title'),
    catName: document.getElementById('cat-name'),
    catIcon: document.getElementById('cat-icon'),
    catColor: document.getElementById('cat-color'),
    emojiSwatches: document.getElementById('emoji-swatches'),
    colorSwatches: document.getElementById('color-swatches'),
    catFormError: document.getElementById('cat-form-error'),
    btnCatCancelEdit: document.getElementById('btn-cat-cancel-edit'),
    btnCatSubmit: document.getElementById('btn-cat-submit'),

    // Модалка данных
    dataModal: document.getElementById('data-modal'),
    settingsCurrency: document.getElementById('settings-currency'),
    btnExportJson: document.getElementById('btn-export-json'),
    btnExportCsv: document.getElementById('btn-export-csv'),
    inputImportJson: document.getElementById('input-import-json'),
    btnLoadDemo: document.getElementById('btn-load-demo'),
    btnClearRequest: document.getElementById('btn-clear-request'),
    clearConfirmInline: document.getElementById('clear-confirm-inline'),
    btnClearConfirm: document.getElementById('btn-clear-confirm'),
    btnClearCancel: document.getElementById('btn-clear-cancel'),

    // Верхние кнопки
    btnAddTx: document.getElementById('btn-add-tx'),
    btnOpenCategories: document.getElementById('btn-open-categories'),
    btnOpenData: document.getElementById('btn-open-data'),
    btnToggleTheme: document.getElementById('btn-toggle-theme'),
    btnQuickManageCats: document.getElementById('btn-quick-manage-cats'),

    toastContainer: document.getElementById('toast-container'),
  };

  /* ==========================================================================
     Вычисления и выборки
     ========================================================================== */

  function getCategoryById(id) {
    return state.categories.find((c) => c.id === id) || null;
  }

  function getPeriodTransactions() {
    if (ui.periodMode === 'all') return state.transactions;
    if (ui.periodMode === 'year') {
      const prefix = `${ui.anchorYear}-`;
      return state.transactions.filter((t) => t.date.startsWith(prefix));
    }
    const prefix = formatMonthKey(ui.anchorYear, ui.anchorMonth);
    return state.transactions.filter((t) => t.date.startsWith(prefix));
  }

  function getPeriodDaysCount(periodTxs) {
    const today = new Date();
    if (ui.periodMode === 'month') {
      if (ui.anchorYear === today.getFullYear() && ui.anchorMonth === today.getMonth()) {
        return Math.max(1, today.getDate());
      }
      return getDaysInMonth(ui.anchorYear, ui.anchorMonth);
    }
    if (ui.periodMode === 'year') {
      if (ui.anchorYear === today.getFullYear()) {
        const start = new Date(ui.anchorYear, 0, 1);
        return Math.max(1, Math.floor((today - start) / 86400000) + 1);
      }
      return getDaysInYear(ui.anchorYear);
    }
    if (periodTxs.length === 0) return 1;
    const dates = periodTxs.map((t) => t.date).sort();
    const first = new Date(dates[0] + 'T00:00:00');
    const last = new Date(dates[dates.length - 1] + 'T00:00:00');
    return Math.max(1, Math.round((last - first) / 86400000) + 1);
  }

  function computeTotals(txs) {
    let incomeCents = 0;
    let expenseCents = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const t of txs) {
      if (t.type === 'income') {
        incomeCents += t.amountCents;
        incomeCount += 1;
      } else {
        expenseCents += t.amountCents;
        expenseCount += 1;
      }
    }

    return {
      incomeCents,
      expenseCents,
      balanceCents: incomeCents - expenseCents,
      incomeCount,
      expenseCount,
    };
  }

  function getFilteredTransactions(periodTxs) {
    const query = ui.filters.query.trim().toLowerCase();
    const filtered = periodTxs.filter((t) => {
      if (ui.filters.type !== 'all' && t.type !== ui.filters.type) return false;
      if (ui.filters.categoryId !== 'all' && t.categoryId !== ui.filters.categoryId) return false;
      if (query) {
        const cat = getCategoryById(t.categoryId);
        const catName = cat ? cat.name.toLowerCase() : '';
        const note = (t.note || '').toLowerCase();
        if (!catName.includes(query) && !note.includes(query)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      switch (ui.filters.sort) {
        case 'date_asc':
          return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
        case 'amount_desc':
          return b.amountCents - a.amountCents || b.date.localeCompare(a.date);
        case 'amount_asc':
          return a.amountCents - b.amountCents || b.date.localeCompare(a.date);
        case 'date_desc':
        default:
          return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
      }
    });

    return filtered;
  }

  function hasActiveFilters() {
    return (
      ui.filters.type !== 'all' ||
      ui.filters.categoryId !== 'all' ||
      ui.filters.query.trim() !== '' ||
      ui.filters.sort !== 'date_desc'
    );
  }

  /* ==========================================================================
     Рендеринг
     ========================================================================== */

  function applyTheme() {
    els.html.setAttribute('data-theme', state.settings.theme);
  }

  function render() {
    applyTheme();
    renderPeriodBar();

    const periodTxs = getPeriodTransactions();
    renderKPIs(periodTxs);
    renderDonutChart(periodTxs);
    renderBarChart();
    renderFilterCategoryOptions();
    renderHistory(periodTxs);
  }

  function renderPeriodBar() {
    els.periodBtns.forEach((btn) => {
      const active = btn.dataset.period === ui.periodMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const today = new Date();
    if (ui.periodMode === 'all') {
      els.periodNav.hidden = true;
      return;
    }

    els.periodNav.hidden = false;
    if (ui.periodMode === 'month') {
      els.periodLabel.textContent = `${MONTHS_NOMINATIVE[ui.anchorMonth]} ${ui.anchorYear}`;
      const isCurrent = ui.anchorYear === today.getFullYear() && ui.anchorMonth === today.getMonth();
      els.btnPeriodToday.hidden = isCurrent;
    } else {
      els.periodLabel.textContent = `${ui.anchorYear} год`;
      els.btnPeriodToday.hidden = ui.anchorYear === today.getFullYear();
    }
  }

  function renderKPIs(periodTxs) {
    const totals = computeTotals(periodTxs);
    const allTotals = computeTotals(state.transactions);

    els.kpiBalanceValue.textContent = formatMoney(totals.balanceCents, { signed: true });
    els.kpiBalanceValue.classList.toggle('text-income', totals.balanceCents > 0);
    els.kpiBalanceValue.classList.toggle('text-expense', totals.balanceCents < 0);

    if (ui.periodMode === 'all') {
      els.kpiBalanceMeta.textContent = `Всего операций: ${state.transactions.length}`;
    } else {
      els.kpiBalanceMeta.textContent = `Общий остаток: ${formatMoney(allTotals.balanceCents, { signed: true })}`;
    }

    if (totals.incomeCents > 0) {
      const rate = Math.round((totals.balanceCents / totals.incomeCents) * 100);
      els.kpiBalanceBadge.textContent = `${rate >= 0 ? '+' : '−'}${Math.abs(rate)}%`;
      els.kpiBalanceBadge.className = `kpi-badge ${rate >= 0 ? 'is-positive' : 'is-negative'}`;
      els.kpiSavingsValue.textContent = `${rate}%`;
      els.kpiSavingsValue.classList.toggle('text-income', rate > 0);
      els.kpiSavingsValue.classList.toggle('text-expense', rate < 0);
    } else {
      els.kpiBalanceBadge.textContent = totals.expenseCents > 0 ? 'Расходы' : '0%';
      els.kpiBalanceBadge.className = `kpi-badge ${totals.expenseCents > 0 ? 'is-negative' : ''}`;
      els.kpiSavingsValue.textContent = '—';
      els.kpiSavingsValue.classList.remove('text-income', 'text-expense');
    }

    els.kpiIncomeValue.textContent = formatMoney(totals.incomeCents);
    els.kpiIncomeMeta.textContent = `${totals.incomeCount} ${pluralize(totals.incomeCount, 'операция', 'операции', 'операций')}`;

    els.kpiExpenseValue.textContent = formatMoney(totals.expenseCents);
    els.kpiExpenseMeta.textContent = `${totals.expenseCount} ${pluralize(totals.expenseCount, 'операция', 'операции', 'операций')}`;

    const days = getPeriodDaysCount(periodTxs);
    const avgDaily = Math.round(totals.expenseCents / days);
    els.kpiSavingsMeta.textContent = `Сред. расход: ${formatMoney(avgDaily)} / день`;
  }

  function renderDonutChart(periodTxs) {
    els.chartTypeBtns.forEach((btn) => {
      const active = btn.dataset.chartType === ui.chartType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const filtered = periodTxs.filter((t) => t.type === ui.chartType);
    const total = filtered.reduce((acc, t) => acc + t.amountCents, 0);

    if (filtered.length === 0 || total === 0) {
      const label = ui.chartType === 'expense' ? 'расходов' : 'доходов';
      els.donutContainer.innerHTML = `
        <div class="chart-empty">
          <div class="chart-empty-icon">🍩</div>
          <span>Нет ${label} за выбранный период</span>
        </div>
      `;
      return;
    }

    const byCat = new Map();
    for (const t of filtered) {
      byCat.set(t.categoryId, (byCat.get(t.categoryId) || 0) + t.amountCents);
    }

    const items = Array.from(byCat.entries())
      .map(([catId, cents]) => {
        const cat = getCategoryById(catId) || {
          id: catId,
          name: 'Другое',
          icon: '📦',
          color: '#64748b',
        };
        return {
          cat,
          cents,
          pct: (cents / total) * 100,
        };
      })
      .sort((a, b) => b.cents - a.cents);

    const radius = 72;
    const stroke = 26;
    const circumference = 2 * Math.PI * radius;
    const activeCatFilter = ui.filters.categoryId;

    let offset = 0;
    const segmentsHtml = items.map((item) => {
      const dash = (item.cents / total) * circumference;
      const gap = items.length > 1 ? Math.min(2, dash * 0.15) : 0;
      const visibleDash = Math.max(0.5, dash - gap);
      const isActive = activeCatFilter === item.cat.id;
      const isDimmed = activeCatFilter !== 'all' && !isActive;

      const segment = `
        <circle
          class="donut-segment ${isDimmed ? 'is-dimmed' : ''}"
          cx="98" cy="98" r="${radius}"
          fill="none"
          stroke="${escapeHtml(item.cat.color)}"
          stroke-width="${isActive ? stroke + 4 : stroke}"
          stroke-dasharray="${visibleDash.toFixed(2)} ${(circumference - visibleDash).toFixed(2)}"
          stroke-dashoffset="${(-offset).toFixed(2)}"
          transform="rotate(-90 98 98)"
          data-cat-id="${escapeHtml(item.cat.id)}"
          data-tip-title="${escapeHtml(item.cat.icon + ' ' + item.cat.name)}"
          data-tip-value="${escapeHtml(formatMoney(item.cents))}"
          data-tip-pct="${item.pct.toFixed(1)}%"
        />
      `;
      offset += dash;
      return segment;
    }).join('');

    const legendHtml = items.map((item) => {
      const isActive = activeCatFilter === item.cat.id;
      return `
        <button type="button" class="legend-item ${isActive ? 'is-active' : ''}" data-legend-cat="${escapeHtml(item.cat.id)}">
          <div class="legend-row">
            <span class="legend-name-wrap">
              <span class="legend-color" style="background:${escapeHtml(item.cat.color)}"></span>
              <span class="legend-name">${escapeHtml(item.cat.icon)} ${escapeHtml(item.cat.name)}</span>
            </span>
            <span class="legend-values">
              <span class="legend-amount">${escapeHtml(formatMoney(item.cents))}</span>
              <span class="legend-pct">${item.pct >= 1 ? Math.round(item.pct) : '<1'}%</span>
            </span>
          </div>
          <div class="legend-bar-track">
            <div class="legend-bar-fill" style="width:${Math.max(2, item.pct).toFixed(1)}%; background:${escapeHtml(item.cat.color)}"></div>
          </div>
        </button>
      `;
    }).join('');

    const centerLabel = ui.chartType === 'expense' ? 'Расходы' : 'Доходы';
    els.donutContainer.innerHTML = `
      <div class="donut-svg-wrap">
        <svg class="donut-svg" viewBox="0 0 196 196" role="img" aria-label="Структура по категориям">
          <circle cx="98" cy="98" r="${radius}" fill="none" stroke="var(--surface-hover)" stroke-width="${stroke}" />
          ${segmentsHtml}
        </svg>
        <div class="donut-center">
          <span class="donut-center-label">${centerLabel}</span>
          <span class="donut-center-value">${escapeHtml(formatMoney(total))}</span>
        </div>
      </div>
      <div class="donut-legend">${legendHtml}</div>
    `;

    els.donutContainer.querySelectorAll('[data-legend-cat]').forEach((btn) => {
      btn.addEventListener('click', () => toggleCategoryFilter(btn.dataset.legendCat, ui.chartType));
    });

    els.donutContainer.querySelectorAll('.donut-segment').forEach((circle) => {
      circle.addEventListener('click', () => toggleCategoryFilter(circle.dataset.catId, ui.chartType));
      circle.addEventListener('mouseenter', (e) => {
        showTooltip(
          e.clientX,
          e.clientY,
          circle.dataset.tipTitle,
          [
            { label: 'Сумма', value: circle.dataset.tipValue },
            { label: 'Доля', value: circle.dataset.tipPct },
          ]
        );
      });
      circle.addEventListener('mousemove', (e) => moveTooltip(e.clientX, e.clientY));
      circle.addEventListener('mouseleave', hideTooltip);
    });
  }

  function toggleCategoryFilter(catId, type) {
    if (ui.filters.categoryId === catId) {
      ui.filters.categoryId = 'all';
    } else {
      ui.filters.type = type;
      ui.filters.categoryId = catId;
    }
    render();
  }

  function getBarSeriesData() {
    const monthly = new Map();
    for (const t of state.transactions) {
      const mk = getMonthKey(t.date);
      if (!monthly.has(mk)) monthly.set(mk, { income: 0, expense: 0 });
      const entry = monthly.get(mk);
      if (t.type === 'income') entry.income += t.amountCents;
      else entry.expense += t.amountCents;
    }

    if (ui.periodMode === 'month') {
      els.barSubtitle.textContent = 'Последние 6 месяцев';
      const buckets = [];
      for (let i = -5; i <= 0; i++) {
        const { year, month } = addMonths(ui.anchorYear, ui.anchorMonth, i);
        const key = formatMonthKey(year, month);
        const entry = monthly.get(key) || { income: 0, expense: 0 };
        buckets.push({
          label: MONTHS_SHORT[month],
          fullLabel: `${MONTHS_NOMINATIVE[month]} ${year}`,
          income: entry.income,
          expense: entry.expense,
        });
      }
      return buckets;
    }

    if (ui.periodMode === 'year') {
      els.barSubtitle.textContent = `${ui.anchorYear} год по месяцам`;
      const buckets = [];
      for (let m = 0; m < 12; m++) {
        const key = formatMonthKey(ui.anchorYear, m);
        const entry = monthly.get(key) || { income: 0, expense: 0 };
        buckets.push({
          label: MONTHS_SHORT[m],
          fullLabel: `${MONTHS_NOMINATIVE[m]} ${ui.anchorYear}`,
          income: entry.income,
          expense: entry.expense,
        });
      }
      return buckets;
    }

    // Режим «Всё время»
    const keys = Array.from(monthly.keys()).sort();
    const sliced = keys.slice(-12);
    els.barSubtitle.textContent = keys.length > 12 ? 'Последние 12 мес. с операциями' : 'Все месяцы с операциями';
    return sliced.map((key) => {
      const [y, m] = key.split('-').map(Number);
      const entry = monthly.get(key);
      return {
        label: sliced.length > 8 ? MONTHS_SHORT[m - 1] : `${MONTHS_SHORT[m - 1]} ${String(y).slice(2)}`,
        fullLabel: `${MONTHS_NOMINATIVE[m - 1]} ${y}`,
        income: entry.income,
        expense: entry.expense,
      };
    });
  }

  function renderBarChart() {
    const buckets = getBarSeriesData();
    const hasValues = buckets.some((b) => b.income > 0 || b.expense > 0);

    if (buckets.length === 0 || !hasValues) {
      els.barContainer.innerHTML = `
        <div class="chart-empty">
          <div class="chart-empty-icon">📊</div>
          <span>Недостаточно данных для графика динамики</span>
        </div>
      `;
      return;
    }

    const width = 620;
    const height = 230;
    const padLeft = 58;
    const padRight = 14;
    const padTop = 14;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxCents = Math.max(...buckets.map((b) => Math.max(b.income, b.expense)), 100);
    const maxUnits = niceMax(maxCents / 100);
    const maxScaleCents = maxUnits * 100;

    const ticks = [0, 0.25, 0.5, 0.75, 1];
    const gridHtml = ticks.map((t) => {
      const y = padTop + plotH - t * plotH;
      const val = maxUnits * t;
      return `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="var(--grid-line)" stroke-dasharray="${t === 0 ? '0' : '3 3'}" />
        <text class="bar-grid-label" x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${escapeHtml(formatCompactNumber(val))}</text>
      `;
    }).join('');

    const slotW = plotW / buckets.length;
    const barGap = 4;
    const barW = Math.min(24, Math.max(7, (slotW * 0.66 - barGap) / 2));

    const barsHtml = buckets.map((b, idx) => {
      const cx = padLeft + slotW * idx + slotW / 2;
      const incH = b.income > 0 ? Math.max(2, (b.income / maxScaleCents) * plotH) : 0;
      const expH = b.expense > 0 ? Math.max(2, (b.expense / maxScaleCents) * plotH) : 0;
      const incY = padTop + plotH - incH;
      const expY = padTop + plotH - expH;
      const net = b.income - b.expense;

      return `
        <g class="bar-group" tabindex="0"
           data-tip-title="${escapeHtml(b.fullLabel)}"
           data-tip-inc="${escapeHtml(formatMoney(b.income))}"
           data-tip-exp="${escapeHtml(formatMoney(b.expense))}"
           data-tip-net="${escapeHtml(formatMoney(net, { signed: true }))}">
          <rect class="bar-group-hit" x="${(padLeft + slotW * idx + 2).toFixed(1)}" y="${padTop}" width="${Math.max(4, slotW - 4).toFixed(1)}" height="${plotH}" rx="6" />
          ${incH > 0 ? `<rect x="${(cx - barW - barGap / 2).toFixed(1)}" y="${incY.toFixed(1)}" width="${barW.toFixed(1)}" height="${incH.toFixed(1)}" rx="3" fill="var(--income)" />` : ''}
          ${expH > 0 ? `<rect x="${(cx + barGap / 2).toFixed(1)}" y="${expY.toFixed(1)}" width="${barW.toFixed(1)}" height="${expH.toFixed(1)}" rx="3" fill="var(--expense)" />` : ''}
          <text class="bar-axis-label" x="${cx.toFixed(1)}" y="${height - 8}" text-anchor="middle">${escapeHtml(b.label)}</text>
        </g>
      `;
    }).join('');

    els.barContainer.innerHTML = `
      <svg class="bar-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Динамика доходов и расходов">
        ${gridHtml}
        ${barsHtml}
      </svg>
    `;

    els.barContainer.querySelectorAll('.bar-group').forEach((g) => {
      const show = (x, y) => {
        showTooltip(x, y, g.dataset.tipTitle, [
          { label: 'Доходы', value: g.dataset.tipInc, cls: 'text-income' },
          { label: 'Расходы', value: g.dataset.tipExp, cls: 'text-expense' },
          { label: 'Баланс', value: g.dataset.tipNet },
        ]);
      };
      g.addEventListener('mouseenter', (e) => show(e.clientX, e.clientY));
      g.addEventListener('mousemove', (e) => moveTooltip(e.clientX, e.clientY));
      g.addEventListener('mouseleave', hideTooltip);
      g.addEventListener('focus', () => {
        const rect = g.getBoundingClientRect();
        show(rect.left + rect.width / 2, rect.top);
      });
      g.addEventListener('blur', hideTooltip);
    });
  }

  function showTooltip(clientX, clientY, title, rows) {
    const rowsHtml = rows.map((r) => `
      <div class="tooltip-row">
        <span class="text-muted">${escapeHtml(r.label)}</span>
        <strong class="${r.cls || ''}">${escapeHtml(r.value)}</strong>
      </div>
    `).join('');

    els.tooltip.innerHTML = `
      <div class="tooltip-title">${escapeHtml(title)}</div>
      ${rowsHtml}
    `;
    els.tooltip.hidden = false;
    moveTooltip(clientX, clientY);
  }

  function moveTooltip(clientX, clientY) {
    if (els.tooltip.hidden) return;
    const rect = els.tooltip.getBoundingClientRect();
    let left = clientX + 14;
    let top = clientY - rect.height - 12;
    if (left + rect.width > window.innerWidth - 10) {
      left = clientX - rect.width - 14;
    }
    if (top < 10) {
      top = clientY + 16;
    }
    els.tooltip.style.left = `${Math.max(8, left)}px`;
    els.tooltip.style.top = `${Math.max(8, top)}px`;
  }

  function hideTooltip() {
    els.tooltip.hidden = true;
  }

  function renderFilterCategoryOptions() {
    const typeFilter = ui.filters.type;
    const available = state.categories.filter((c) => typeFilter === 'all' || c.type === typeFilter);
    if (ui.filters.categoryId !== 'all' && !available.some((c) => c.id === ui.filters.categoryId)) {
      ui.filters.categoryId = 'all';
    }

    const opts = [`<option value="all">Все категории</option>`];
    for (const c of available) {
      const suffix = typeFilter === 'all' ? (c.type === 'income' ? ' (доход)' : ' (расход)') : '';
      opts.push(
        `<option value="${escapeHtml(c.id)}" ${ui.filters.categoryId === c.id ? 'selected' : ''}>${escapeHtml(c.icon)} ${escapeHtml(c.name)}${suffix}</option>`
      );
    }
    els.filterCategory.innerHTML = opts.join('');
    els.filterCategory.value = ui.filters.categoryId;

    els.filterTypeBtns.forEach((btn) => {
      const active = btn.dataset.filterType === ui.filters.type;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    els.filterSort.value = ui.filters.sort;
    els.btnResetFilters.hidden = !hasActiveFilters();
  }

  function renderHistory(periodTxs) {
    const list = getFilteredTransactions(periodTxs);
    const totals = computeTotals(list);

    if (list.length === 0) {
      els.historySummary.textContent = '0 операций';
    } else {
      const word = pluralize(list.length, 'операция', 'операции', 'операций');
      els.historySummary.textContent = `${list.length} ${word} · итог ${formatMoney(totals.balanceCents, { signed: true })}`;
    }

    if (state.transactions.length === 0) {
      els.txList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">👛</div>
          <h3 class="empty-state-title">Пока нет ни одной операции</h3>
          <p class="empty-state-desc">Добавьте первый доход или расход вручную — или загрузите демо-данные, чтобы сразу посмотреть, как работают графики.</p>
          <div class="empty-state-actions">
            <button type="button" class="btn btn-primary" id="empty-add-tx">+ Добавить операцию</button>
            <button type="button" class="btn btn-secondary" id="empty-load-demo">Загрузить демо-данные</button>
          </div>
        </div>
      `;
      document.getElementById('empty-add-tx').addEventListener('click', () => openTxModal(null));
      document.getElementById('empty-load-demo').addEventListener('click', loadDemoData);
      return;
    }

    if (list.length === 0) {
      els.txList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔎</div>
          <h3 class="empty-state-title">Ничего не найдено</h3>
          <p class="empty-state-desc">За выбранный период или по заданным фильтрам операций нет.</p>
          <div class="empty-state-actions">
            ${hasActiveFilters() ? '<button type="button" class="btn btn-secondary" id="empty-reset-filters">Сбросить фильтры</button>' : ''}
            <button type="button" class="btn btn-primary" id="empty-add-tx-2">+ Добавить операцию</button>
          </div>
        </div>
      `;
      const resetBtn = document.getElementById('empty-reset-filters');
      if (resetBtn) resetBtn.addEventListener('click', resetFilters);
      document.getElementById('empty-add-tx-2').addEventListener('click', () => openTxModal(null));
      return;
    }

    const groupByDate = ui.filters.sort === 'date_desc' || ui.filters.sort === 'date_asc';
    if (!groupByDate) {
      els.txList.innerHTML = list.map((t) => renderTxRow(t, true)).join('');
    } else {
      const groups = new Map();
      for (const t of list) {
        if (!groups.has(t.date)) groups.set(t.date, []);
        groups.get(t.date).push(t);
      }

      const htmlParts = [];
      for (const [date, txs] of groups.entries()) {
        const dayTotal = txs.reduce((sum, t) => sum + (t.type === 'income' ? t.amountCents : -t.amountCents), 0);
        htmlParts.push(`
          <div class="tx-group">
            <div class="tx-group-header">
              <span>${escapeHtml(formatDateHeading(date))}</span>
              <span class="tx-group-total ${dayTotal > 0 ? 'text-income' : (dayTotal < 0 ? 'text-expense' : '')}">
                ${escapeHtml(formatMoney(dayTotal, { signed: true }))}
              </span>
            </div>
            ${txs.map((t) => renderTxRow(t, false)).join('')}
          </div>
        `);
      }
      els.txList.innerHTML = htmlParts.join('');
    }

    els.txList.querySelectorAll('[data-edit-tx]').forEach((btn) => {
      btn.addEventListener('click', () => openTxModal(btn.dataset.editTx));
    });
    els.txList.querySelectorAll('[data-delete-tx]').forEach((btn) => {
      btn.addEventListener('click', () => deleteTransaction(btn.dataset.deleteTx));
    });
  }

  function renderTxRow(tx, showDate) {
    const cat = getCategoryById(tx.categoryId) || {
      name: 'Другое',
      icon: '📦',
      color: '#64748b',
    };
    const isIncome = tx.type === 'income';
    const signedCents = isIncome ? tx.amountCents : -tx.amountCents;
    const metaParts = [];
    if (showDate) metaParts.push(formatShortDate(tx.date));
    if (tx.note) metaParts.push(tx.note);
    const metaText = metaParts.join(' · ');

    return `
      <div class="tx-row">
        <div class="tx-avatar" style="background:${hexToRgba(cat.color, 0.14)}" aria-hidden="true">${escapeHtml(cat.icon)}</div>
        <div class="tx-info">
          <div class="tx-cat-name">${escapeHtml(cat.name)}</div>
          ${metaText ? `<div class="tx-note" title="${escapeHtml(metaText)}">${escapeHtml(metaText)}</div>` : ''}
        </div>
        <div class="tx-amount ${isIncome ? 'text-income' : 'text-expense'}">${escapeHtml(formatMoney(signedCents, { signed: true }))}</div>
        <div class="tx-actions">
          <button type="button" class="tx-action-btn" data-edit-tx="${escapeHtml(tx.id)}" aria-label="Редактировать операцию" title="Редактировать">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 20h9"/>
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/>
            </svg>
          </button>
          <button type="button" class="tx-action-btn is-delete" data-delete-tx="${escapeHtml(tx.id)}" aria-label="Удалить операцию" title="Удалить">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 6h18"/>
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     Модалка операции (добавление / редактирование)
     ========================================================================== */

  function openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog(dialog) {
    if (dialog.open) dialog.close();
  }

  function openTxModal(txId) {
    ui.editingTxId = txId || null;
    els.txFormError.hidden = true;
    els.txCurrencySymbol.textContent = (CURRENCIES[state.settings.currency] || CURRENCIES.RUB).symbol;

    if (txId) {
      const tx = state.transactions.find((t) => t.id === txId);
      if (!tx) return;
      ui.txFormType = tx.type;
      els.txModalTitle.textContent = 'Редактировать операцию';
      els.btnTxSaveMore.hidden = true;
      els.btnTxSubmit.textContent = 'Сохранить изменения';
      els.txAmount.value = (tx.amountCents / 100).toFixed(tx.amountCents % 100 === 0 ? 0 : 2).replace('.', ',');
      els.txDate.value = tx.date;
      els.txNote.value = tx.note || '';
      syncTxFormTypeUI(tx.categoryId);
    } else {
      ui.txFormType = ui.filters.type === 'income' ? 'income' : 'expense';
      els.txModalTitle.textContent = 'Новая операция';
      els.btnTxSaveMore.hidden = false;
      els.btnTxSubmit.textContent = 'Сохранить';
      els.txAmount.value = '';
      els.txDate.value = getTodayISO();
      els.txNote.value = '';
      syncTxFormTypeUI();
    }

    openDialog(els.txModal);
    setTimeout(() => els.txAmount.focus(), 30);
  }

  function syncTxFormTypeUI(selectedCatId) {
    els.txTypeBtns.forEach((btn) => {
      const isType = btn.dataset.txType;
      const active = isType === ui.txFormType;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-expense', active && isType === 'expense');
      btn.classList.toggle('is-income', active && isType === 'income');
      btn.setAttribute('aria-selected', String(active));
    });

    const cats = state.categories.filter((c) => c.type === ui.txFormType);
    els.txCategory.innerHTML = cats
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`)
      .join('');

    if (selectedCatId && cats.some((c) => c.id === selectedCatId)) {
      els.txCategory.value = selectedCatId;
    }

    els.txNote.placeholder = ui.txFormType === 'expense'
      ? 'Например: аренда за декабрь, продукты в супермаркете'
      : 'Например: аванс, проект для клиента, премия';
  }

  function handleSaveTransaction(keepOpen) {
    els.txFormError.hidden = true;
    const cents = parseAmountToCents(els.txAmount.value);
    if (cents === null) {
      showFormError(els.txFormError, 'Введите корректную положительную сумму (например: 1500 или 1250,50).');
      els.txAmount.focus();
      return;
    }

    const categoryId = els.txCategory.value;
    const cat = getCategoryById(categoryId);
    if (!cat || cat.type !== ui.txFormType) {
      showFormError(els.txFormError, 'Выберите категорию из списка.');
      return;
    }

    const date = els.txDate.value;
    if (!isValidISODate(date)) {
      showFormError(els.txFormError, 'Укажите корректную дату операции.');
      els.txDate.focus();
      return;
    }

    const note = els.txNote.value.trim().slice(0, 160);
    const nowIso = new Date().toISOString();

    if (ui.editingTxId) {
      const idx = state.transactions.findIndex((t) => t.id === ui.editingTxId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type: ui.txFormType,
          amountCents: cents,
          categoryId,
          date,
          note,
          updatedAt: nowIso,
        };
      }
      saveState();
      render();
      closeDialog(els.txModal);
      showToast('Операция обновлена');
      return;
    }

    const tx = {
      id: generateId('tx'),
      type: ui.txFormType,
      amountCents: cents,
      categoryId,
      date,
      note,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.transactions.push(tx);
    saveState();

    // Если операция попала в другой месяц при режиме «Месяц», подскажем пользователю
    const txMonthKey = getMonthKey(date);
    const currentKey = formatMonthKey(ui.anchorYear, ui.anchorMonth);
    if (ui.periodMode === 'month' && txMonthKey !== currentKey) {
      const [y, m] = txMonthKey.split('-').map(Number);
      ui.anchorYear = y;
      ui.anchorMonth = m - 1;
    } else if (ui.periodMode === 'year' && Number(date.slice(0, 4)) !== ui.anchorYear) {
      ui.anchorYear = Number(date.slice(0, 4));
    }

    render();

    if (keepOpen) {
      els.txAmount.value = '';
      els.txNote.value = '';
      els.txAmount.focus();
      showToast(`Добавлено: ${cat.icon} ${cat.name} (${formatMoney(cents)})`);
    } else {
      closeDialog(els.txModal);
      showToast('Операция добавлена');
    }
  }

  function deleteTransaction(txId) {
    const idx = state.transactions.findIndex((t) => t.id === txId);
    if (idx === -1) return;

    const [removed] = state.transactions.splice(idx, 1);
    saveState();
    render();

    if (ui.pendingUndo && ui.pendingUndo.timerId) {
      clearTimeout(ui.pendingUndo.timerId);
    }

    const timerId = setTimeout(() => {
      ui.pendingUndo = null;
    }, 6000);

    ui.pendingUndo = { tx: removed, timerId };

    showToast('Операция удалена', 'info', {
      duration: 6000,
      actionLabel: 'Отменить',
      onAction: () => {
        if (!ui.pendingUndo) return;
        clearTimeout(ui.pendingUndo.timerId);
        const restore = ui.pendingUndo.tx;
        ui.pendingUndo = null;
        if (!state.transactions.some((t) => t.id === restore.id)) {
          state.transactions.push(restore);
          saveState();
          render();
        }
        showToast('Операция восстановлена');
      },
    });
  }

  /* ==========================================================================
     Управление категориями
     ========================================================================== */

  function openCategoriesModal(initialType) {
    if (initialType === 'income' || initialType === 'expense') {
      ui.catTab = initialType;
    }
    resetCategoryEditor();
    renderCategoriesModal();
    openDialog(els.catModal);
  }

  function resetCategoryEditor() {
    ui.editingCatId = null;
    els.catEditorTitle.textContent = 'Добавить категорию';
    els.btnCatSubmit.textContent = 'Добавить категорию';
    els.btnCatCancelEdit.hidden = true;
    els.catName.value = '';
    els.catIcon.value = ui.catTab === 'expense' ? '🏷️' : '💰';
    els.catColor.value = ui.catTab === 'expense' ? '#6366f1' : '#16a34a';
    els.catFormError.hidden = true;
    renderSwatches();
  }

  function renderSwatches() {
    const emojis = EMOJI_SWATCHES[ui.catTab];
    els.emojiSwatches.innerHTML = emojis
      .map((e) => `<button type="button" class="emoji-swatch" data-pick-emoji="${escapeHtml(e)}" title="${escapeHtml(e)}">${escapeHtml(e)}</button>`)
      .join('');

    els.emojiSwatches.querySelectorAll('[data-pick-emoji]').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.catIcon.value = btn.dataset.pickEmoji;
      });
    });

    const activeColor = els.catColor.value.toLowerCase();
    els.colorSwatches.innerHTML = COLOR_SWATCHES
      .map((c) => `<button type="button" class="color-swatch ${c.toLowerCase() === activeColor ? 'is-selected' : ''}" style="background:${c}" data-pick-color="${c}" aria-label="Цвет ${c}"></button>`)
      .join('');

    els.colorSwatches.querySelectorAll('[data-pick-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.catColor.value = btn.dataset.pickColor;
        renderSwatches();
      });
    });
  }

  function renderCategoriesModal() {
    els.catTabBtns.forEach((btn) => {
      const active = btn.dataset.catTab === ui.catTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const cats = state.categories.filter((c) => c.type === ui.catTab);
    els.catList.innerHTML = cats.map((c) => {
      const count = state.transactions.filter((t) => t.categoryId === c.id).length;
      return `
        <div class="cat-item">
          <div class="cat-item-icon" style="background:${hexToRgba(c.color, 0.16)}">${escapeHtml(c.icon)}</div>
          <div class="cat-item-name">${escapeHtml(c.name)}${c.isSystem ? ' <span class="text-muted">(системная)</span>' : ''}</div>
          <span class="cat-item-count">${count} ${pluralize(count, 'оп.', 'оп.', 'оп.')}</span>
          <div class="tx-actions">
            <button type="button" class="tx-action-btn" data-edit-cat="${escapeHtml(c.id)}" title="Редактировать" aria-label="Редактировать категорию">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 20h9"/>
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/>
              </svg>
            </button>
            ${c.isSystem ? '' : `
              <button type="button" class="tx-action-btn is-delete" data-delete-cat="${escapeHtml(c.id)}" title="Удалить" aria-label="Удалить категорию">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 6h18"/>
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
                </svg>
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    els.catList.querySelectorAll('[data-edit-cat]').forEach((btn) => {
      btn.addEventListener('click', () => startEditCategory(btn.dataset.editCat));
    });
    els.catList.querySelectorAll('[data-delete-cat]').forEach((btn) => {
      btn.addEventListener('click', () => deleteCategory(btn.dataset.deleteCat));
    });
  }

  function startEditCategory(catId) {
    const cat = getCategoryById(catId);
    if (!cat) return;
    ui.editingCatId = cat.id;
    els.catEditorTitle.textContent = `Редактировать: ${cat.name}`;
    els.btnCatSubmit.textContent = 'Сохранить';
    els.btnCatCancelEdit.hidden = false;
    els.catName.value = cat.name;
    els.catIcon.value = cat.icon;
    els.catColor.value = cat.color;
    els.catFormError.hidden = true;
    renderSwatches();
    els.catName.focus();
  }

  function handleSaveCategory(e) {
    e.preventDefault();
    els.catFormError.hidden = true;

    const name = els.catName.value.trim().slice(0, 32);
    const icon = (els.catIcon.value.trim() || '🏷️').slice(0, 4);
    const color = isValidHexColor(els.catColor.value) ? els.catColor.value : '#64748b';

    if (name.length < 2) {
      showFormError(els.catFormError, 'Название категории должно содержать минимум 2 символа.');
      els.catName.focus();
      return;
    }

    const duplicate = state.categories.some(
      (c) => c.type === ui.catTab && c.name.toLowerCase() === name.toLowerCase() && c.id !== ui.editingCatId
    );
    if (duplicate) {
      showFormError(els.catFormError, 'Категория с таким названием уже существует.');
      return;
    }

    if (ui.editingCatId) {
      const cat = getCategoryById(ui.editingCatId);
      if (cat) {
        cat.name = name;
        cat.icon = icon;
        cat.color = color;
      }
      showToast('Категория обновлена');
    } else {
      state.categories.push({
        id: generateId('cat'),
        name,
        type: ui.catTab,
        icon,
        color,
        isSystem: false,
      });
      showToast('Категория добавлена');
    }

    saveState();
    resetCategoryEditor();
    renderCategoriesModal();
    if (els.txModal.open) syncTxFormTypeUI(els.txCategory.value);
    render();
  }

  function deleteCategory(catId) {
    const cat = getCategoryById(catId);
    if (!cat || cat.isSystem) return;

    const fallbackId = SYSTEM_CATEGORY_IDS[cat.type];
    let moved = 0;
    for (const t of state.transactions) {
      if (t.categoryId === cat.id) {
        t.categoryId = fallbackId;
        moved += 1;
      }
    }

    state.categories = state.categories.filter((c) => c.id !== cat.id);
    if (ui.filters.categoryId === cat.id) ui.filters.categoryId = 'all';
    if (ui.editingCatId === cat.id) resetCategoryEditor();

    saveState();
    renderCategoriesModal();
    if (els.txModal.open) syncTxFormTypeUI();
    render();

    showToast(
      moved > 0
        ? `Категория «${cat.name}» удалена. Перенесено операций в «Другое»: ${moved}.`
        : `Категория «${cat.name}» удалена.`
    );
  }

  /* ==========================================================================
     Экспорт, импорт, демо-данные, очистка
     ========================================================================== */

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJSON() {
    const payload = {
      ...state,
      exportedAt: new Date().toISOString(),
    };
    const stamp = getTodayISO();
    downloadFile(JSON.stringify(payload, null, 2), `mybudget-backup-${stamp}.json`, 'application/json;charset=utf-8');
    showToast('Резервная копия JSON сохранена');
  }

  function csvCell(value) {
    let str = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[;"\n\r]/.test(str)) {
      str = `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function exportCSV() {
    const header = ['Дата', 'Тип', 'Категория', 'Сумма', 'Валюта', 'Описание'];
    const sorted = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));
    const rows = sorted.map((t) => {
      const cat = getCategoryById(t.categoryId);
      const sign = t.type === 'expense' ? '-' : '';
      const amountStr = `${sign}${(t.amountCents / 100).toFixed(2).replace('.', ',')}`;
      return [
        csvCell(t.date),
        csvCell(t.type === 'income' ? 'Доход' : 'Расход'),
        csvCell(cat ? cat.name : 'Другое'),
        csvCell(amountStr),
        csvCell(state.settings.currency),
        csvCell(t.note || ''),
      ].join(';');
    });

    const csv = '\uFEFF' + [header.join(';'), ...rows].join('\r\n');
    downloadFile(csv, `mybudget-operations-${getTodayISO()}.csv`, 'text/csv;charset=utf-8');
    showToast('Таблица CSV экспортирована');
  }

  function handleImportJSON(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const modeInput = document.querySelector('input[name="import-mode"]:checked');
    const mode = modeInput ? modeInput.value : 'merge';

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
          throw new Error('Invalid format');
        }
        const incoming = normalizeState(parsed);

        if (mode === 'replace') {
          state = incoming;
          showToast(`Данные заменены. Загружено операций: ${state.transactions.length}`);
        } else {
          const existingCatIds = new Set(state.categories.map((c) => c.id));
          let addedCats = 0;
          for (const c of incoming.categories) {
            if (!existingCatIds.has(c.id)) {
              state.categories.push(c);
              existingCatIds.add(c.id);
              addedCats += 1;
            }
          }

          const existingTxIds = new Set(state.transactions.map((t) => t.id));
          let addedTxs = 0;
          for (const t of incoming.transactions) {
            if (!existingTxIds.has(t.id)) {
              state.transactions.push(t);
              existingTxIds.add(t.id);
              addedTxs += 1;
            }
          }
          showToast(`Импорт завершён: +${addedTxs} опер., +${addedCats} кат.`);
        }

        saveState();
        els.settingsCurrency.value = state.settings.currency;
        render();
      } catch (_) {
        showToast('Ошибка импорта: файл не похож на корректный JSON-бэкап МойБюджет.', 'error');
      } finally {
        els.inputImportJson.value = '';
      }
    };
    reader.onerror = () => {
      showToast('Не удалось прочитать файл.', 'error');
      els.inputImportJson.value = '';
    };
    reader.readAsText(file, 'utf-8');
  }

  function loadDemoData() {
    const today = new Date();
    const baseCats = ensureSystemCategories(state.categories);
    state.categories = baseCats;

    const makeDate = (monthOffset, day) => {
      const { year, month } = addMonths(today.getFullYear(), today.getMonth(), monthOffset);
      const maxDay = getDaysInMonth(year, month);
      const safeDay = Math.min(Math.max(1, day), maxDay);
      if (monthOffset === 0 && safeDay > today.getDate()) {
        return formatLocalISO(new Date(year, month, today.getDate()));
      }
      return formatLocalISO(new Date(year, month, safeDay));
    };

    const template = [
      // Доходы
      { off: 0, day: 5, type: 'income', cat: 'cat_inc_salary', rub: 95000, note: 'Зарплата за месяц' },
      { off: 0, day: 12, type: 'income', cat: 'cat_inc_side', rub: 18500, note: 'Подработка: настройка сайта' },
      { off: -1, day: 5, type: 'income', cat: 'cat_inc_salary', rub: 95000, note: 'Зарплата' },
      { off: -1, day: 20, type: 'income', cat: 'cat_inc_bonus', rub: 22000, note: 'Квартальная премия' },
      { off: -2, day: 5, type: 'income', cat: 'cat_inc_salary', rub: 92000, note: 'Зарплата' },
      { off: -2, day: 17, type: 'income', cat: 'cat_inc_gift', rub: 3400, note: 'Кэшбэк по карте' },

      // Расходы — текущий месяц
      { off: 0, day: 1, type: 'expense', cat: 'cat_exp_rent', rub: 38000, note: 'Аренда квартиры' },
      { off: 0, day: 3, type: 'expense', cat: 'cat_exp_utilities', rub: 6450, note: 'ЖКХ и интернет' },
      { off: 0, day: 4, type: 'expense', cat: 'cat_exp_subscriptions', rub: 1290, note: 'Кино, музыка, облако' },
      { off: 0, day: 6, type: 'expense', cat: 'cat_exp_groceries', rub: 5820, note: 'Продукты на неделю' },
      { off: 0, day: 8, type: 'expense', cat: 'cat_exp_transport', rub: 2700, note: 'Проездной на месяц' },
      { off: 0, day: 10, type: 'expense', cat: 'cat_exp_dining', rub: 1950, note: 'Обед и кофе с друзьями' },
      { off: 0, day: 13, type: 'expense', cat: 'cat_exp_groceries', rub: 4910.5, note: 'Супермаркет' },
      { off: 0, day: 14, type: 'expense', cat: 'cat_exp_health', rub: 2300, note: 'Аптека и витамины' },

      // Расходы — прошлый месяц
      { off: -1, day: 1, type: 'expense', cat: 'cat_exp_rent', rub: 38000, note: 'Аренда квартиры' },
      { off: -1, day: 4, type: 'expense', cat: 'cat_exp_utilities', rub: 6180, note: 'ЖКХ, свет, вода' },
      { off: -1, day: 4, type: 'expense', cat: 'cat_exp_subscriptions', rub: 1290, note: 'Ежемесячные подписки' },
      { off: -1, day: 9, type: 'expense', cat: 'cat_exp_groceries', rub: 11200, note: 'Продукты' },
      { off: -1, day: 15, type: 'expense', cat: 'cat_exp_shopping', rub: 7600, note: 'Зимняя одежда' },
      { off: -1, day: 21, type: 'expense', cat: 'cat_exp_dining', rub: 4400, note: 'Кафе и доставка' },
      { off: -1, day: 24, type: 'expense', cat: 'cat_exp_fun', rub: 3200, note: 'Кино и выставка' },
      { off: -1, day: 27, type: 'expense', cat: 'cat_exp_groceries', rub: 8450, note: 'Продукты к концу месяца' },

      // Расходы — 2 месяца назад
      { off: -2, day: 1, type: 'expense', cat: 'cat_exp_rent', rub: 38000, note: 'Аренда квартиры' },
      { off: -2, day: 5, type: 'expense', cat: 'cat_exp_utilities', rub: 5890, note: 'Коммунальные услуги' },
      { off: -2, day: 5, type: 'expense', cat: 'cat_exp_subscriptions', rub: 1290, note: 'Подписки' },
      { off: -2, day: 11, type: 'expense', cat: 'cat_exp_groceries', rub: 16400, note: 'Продукты за месяц' },
      { off: -2, day: 14, type: 'expense', cat: 'cat_exp_transport', rub: 3500, note: 'Транспорт и такси' },
      { off: -2, day: 19, type: 'expense', cat: 'cat_exp_fun', rub: 4100, note: 'Концерт' },
    ];

    const nowIso = new Date().toISOString();
    const validCatIds = new Set(state.categories.map((c) => c.id));

    for (const item of template) {
      const categoryId = validCatIds.has(item.cat) ? item.cat : SYSTEM_CATEGORY_IDS[item.type];
      state.transactions.push({
        id: generateId('tx_demo'),
        type: item.type,
        amountCents: Math.round(item.rub * 100),
        categoryId,
        date: makeDate(item.off, item.day),
        note: item.note,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    saveState();
    ui.periodMode = 'month';
    ui.anchorYear = today.getFullYear();
    ui.anchorMonth = today.getMonth();
    closeDialog(els.dataModal);
    render();
    showToast(`Загружено демо-операций: ${template.length}`);
  }

  function clearAllData() {
    state = {
      schemaVersion: SCHEMA_VERSION,
      settings: { ...state.settings },
      categories: createDefaultCategories(),
      transactions: [],
    };
    resetFilters();
    saveState();
    els.btnClearRequest.hidden = false;
    els.clearConfirmInline.hidden = true;
    closeDialog(els.dataModal);
    render();
    showToast('Все данные очищены');
  }

  function resetFilters() {
    ui.filters = {
      type: 'all',
      categoryId: 'all',
      query: '',
      sort: 'date_desc',
    };
    els.filterSearch.value = '';
    render();
  }

  /* ==========================================================================
     Вспомогательные UI-функции
     ========================================================================== */

  function showFormError(el, message) {
    el.textContent = message;
    el.hidden = false;
  }

  function showToast(message, kind = 'info', options = {}) {
    const toast = document.createElement('div');
    toast.className = `toast ${kind === 'error' ? 'is-error' : ''}`;

    const text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);

    if (options.actionLabel && typeof options.onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-undo';
      btn.textContent = options.actionLabel;
      btn.addEventListener('click', () => {
        options.onAction();
        toast.remove();
      });
      toast.appendChild(btn);
    }

    els.toastContainer.appendChild(toast);
    const duration = options.duration || 3500;
    setTimeout(() => toast.remove(), duration);
  }

  /* ==========================================================================
     Привязка событий
     ========================================================================== */

  function bindEvents() {
    // Верхняя панель
    els.btnAddTx.addEventListener('click', () => openTxModal(null));
    els.btnOpenCategories.addEventListener('click', () => openCategoriesModal('expense'));
    els.btnOpenData.addEventListener('click', () => {
      els.settingsCurrency.value = state.settings.currency;
      els.btnClearRequest.hidden = false;
      els.clearConfirmInline.hidden = true;
      openDialog(els.dataModal);
    });
    els.btnToggleTheme.addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
    });

    // Закрытие диалогов по кнопкам и клику по фону
    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dialog = document.getElementById(btn.dataset.closeDialog);
        if (dialog) closeDialog(dialog);
      });
    });

    [els.txModal, els.catModal, els.dataModal].forEach((dialog) => {
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) closeDialog(dialog);
      });
    });

    // Переключение периода
    els.periodBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.periodMode = btn.dataset.period;
        render();
      });
    });

    els.btnPeriodPrev.addEventListener('click', () => {
      if (ui.periodMode === 'month') {
        const prev = addMonths(ui.anchorYear, ui.anchorMonth, -1);
        ui.anchorYear = prev.year;
        ui.anchorMonth = prev.month;
      } else {
        ui.anchorYear -= 1;
      }
      render();
    });

    els.btnPeriodNext.addEventListener('click', () => {
      if (ui.periodMode === 'month') {
        const next = addMonths(ui.anchorYear, ui.anchorMonth, 1);
        ui.anchorYear = next.year;
        ui.anchorMonth = next.month;
      } else {
        ui.anchorYear += 1;
      }
      render();
    });

    els.btnPeriodToday.addEventListener('click', () => {
      const today = new Date();
      ui.anchorYear = today.getFullYear();
      ui.anchorMonth = today.getMonth();
      render();
    });

    // Переключение типа кольцевой диаграммы
    els.chartTypeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.chartType = btn.dataset.chartType;
        renderDonutChart(getPeriodTransactions());
      });
    });

    // Фильтры истории
    els.filterTypeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filters.type = btn.dataset.filterType;
        ui.filters.categoryId = 'all';
        render();
      });
    });

    els.filterCategory.addEventListener('change', () => {
      ui.filters.categoryId = els.filterCategory.value;
      render();
    });

    els.filterSearch.addEventListener('input', () => {
      ui.filters.query = els.filterSearch.value;
      renderHistory(getPeriodTransactions());
      els.btnResetFilters.hidden = !hasActiveFilters();
    });

    els.filterSort.addEventListener('change', () => {
      ui.filters.sort = els.filterSort.value;
      renderHistory(getPeriodTransactions());
      els.btnResetFilters.hidden = !hasActiveFilters();
    });

    els.btnResetFilters.addEventListener('click', resetFilters);

    // Модалка операции
    els.txTypeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.txFormType = btn.dataset.txType;
        syncTxFormTypeUI();
      });
    });

    els.btnQuickManageCats.addEventListener('click', () => openCategoriesModal(ui.txFormType));

    els.txForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSaveTransaction(false);
    });

    els.btnTxSaveMore.addEventListener('click', () => handleSaveTransaction(true));

    // Модалка категорий
    els.catTabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.catTab = btn.dataset.catTab;
        resetCategoryEditor();
        renderCategoriesModal();
      });
    });

    els.catColor.addEventListener('input', renderSwatches);
    els.catForm.addEventListener('submit', handleSaveCategory);
    els.btnCatCancelEdit.addEventListener('click', resetCategoryEditor);

    // Настройки и данные
    els.settingsCurrency.addEventListener('change', () => {
      if (els.settingsCurrency.value in CURRENCIES) {
        state.settings.currency = els.settingsCurrency.value;
        saveState();
        render();
        showToast('Валюта обновлена');
      }
    });

    els.btnExportJson.addEventListener('click', exportJSON);
    els.btnExportCsv.addEventListener('click', exportCSV);
    els.inputImportJson.addEventListener('change', handleImportJSON);
    els.btnLoadDemo.addEventListener('click', loadDemoData);

    els.btnClearRequest.addEventListener('click', () => {
      els.btnClearRequest.hidden = true;
      els.clearConfirmInline.hidden = false;
    });
    els.btnClearCancel.addEventListener('click', () => {
      els.clearConfirmInline.hidden = true;
      els.btnClearRequest.hidden = false;
    });
    els.btnClearConfirm.addEventListener('click', clearAllData);

    // Горячие клавиши
    document.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      const anyModalOpen = els.txModal.open || els.catModal.open || els.dataModal.open;

      if (anyModalOpen || isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'KeyN') {
        e.preventDefault();
        openTxModal(null);
      } else if (e.key === '/') {
        e.preventDefault();
        els.filterSearch.focus();
      }
    });
  }

  /* ==========================================================================
     Инициализация
     ========================================================================== */

  bindEvents();
  render();
})();

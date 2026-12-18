(() => {
  "use strict";

  // =========================================================================
  // 1. CONSTANTS & DEFAULT DATA
  // =========================================================================
  const STORAGE_KEY = "finance_tracker_v1";
  const ALLOWED_CURRENCIES = ["₽", "$", "€", "₸"];
  const ALLOWED_THEMES = ["light", "dark"];
  const SVG_NS = "http://www.w3.org/2000/svg";

  const DEFAULT_CATEGORIES = [
    // Expense categories
    { id: "exp_utilities", name: "Коммуналка", type: "expense", color: "#3b82f6", icon: "💡", isDefault: true },
    { id: "exp_rent", name: "Аренда", type: "expense", color: "#8b5cf6", icon: "🏠", isDefault: true },
    { id: "exp_groceries", name: "Продукты", type: "expense", color: "#10b981", icon: "🛒", isDefault: true },
    { id: "exp_subscriptions", name: "Подписки", type: "expense", color: "#ec4899", icon: "🔁", isDefault: true },
    { id: "exp_transport", name: "Транспорт", type: "expense", color: "#f59e0b", icon: "🚌", isDefault: true },
    { id: "exp_dining", name: "Кафе и рестораны", type: "expense", color: "#f97316", icon: "☕", isDefault: true },
    { id: "exp_health", name: "Здоровье", type: "expense", color: "#ef4444", icon: "💊", isDefault: true },
    { id: "exp_shopping", name: "Одежда и покупки", type: "expense", color: "#06b6d4", icon: "🛍️", isDefault: true },
    { id: "exp_entertainment", name: "Развлечения", type: "expense", color: "#6366f1", icon: "🎬", isDefault: true },
    { id: "exp_other", name: "Прочие расходы", type: "expense", color: "#64748b", icon: "📦", isDefault: true },

    // Income categories
    { id: "inc_salary", name: "Зарплата", type: "income", color: "#16a34a", icon: "💼", isDefault: true },
    { id: "inc_bonus", name: "Премия", type: "income", color: "#22c55e", icon: "🏆", isDefault: true },
    { id: "inc_freelance", name: "Подработка", type: "income", color: "#14b8a6", icon: "💻", isDefault: true },
    { id: "inc_gifts", name: "Подарки и переводы", type: "income", color: "#84cc16", icon: "🎁", isDefault: true },
    { id: "inc_cashback", name: "Кэшбэк и проценты", type: "income", color: "#0ea5e9", icon: "💳", isDefault: true },
    { id: "inc_other", name: "Прочие доходы", type: "income", color: "#64748b", icon: "💰", isDefault: true }
  ];

  // =========================================================================
  // 2. STATE MANAGEMENT
  // =========================================================================
  function cloneDefaultCategories() {
    return DEFAULT_CATEGORIES.map((cat) => ({ ...cat }));
  }

  function getDefaultState() {
    return {
      version: 1,
      currency: "₽",
      theme: "light",
      categories: cloneDefaultCategories(),
      transactions: []
    };
  }

  let state = getDefaultState();

  const uiState = {
    period: "current_month",
    customMonth: "",
    formType: "expense",
    editingTxId: null,
    pendingDeleteTxId: null,
    analyticsType: "expense",
    filterType: "all",
    filterCategory: "all",
    searchQuery: "",
    sortBy: "date_desc",
    pendingImportData: null
  };

  function isValidHexColor(color) {
    return typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color);
  }

  function isValidDateISO(dateStr) {
    if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return false;
    }
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function sanitizeCategory(cat) {
    if (!cat || typeof cat !== "object") return null;
    if (typeof cat.id !== "string" || !cat.id.trim()) return null;
    if (typeof cat.name !== "string" || !cat.name.trim()) return null;
    if (cat.type !== "expense" && cat.type !== "income") return null;

    return {
      id: cat.id.trim(),
      name: cat.name.trim().slice(0, 50),
      type: cat.type,
      color: isValidHexColor(cat.color) ? cat.color : "#64748b",
      icon: typeof cat.icon === "string" && cat.icon.trim() ? cat.icon.trim().slice(0, 4) : "🏷️",
      isDefault: Boolean(cat.isDefault)
    };
  }

  function sanitizeTransaction(tx) {
    if (!tx || typeof tx !== "object") return null;
    if (typeof tx.id !== "string" || !tx.id.trim()) return null;
    if (tx.type !== "expense" && tx.type !== "income") return null;
    if (typeof tx.amount !== "number" || !Number.isFinite(tx.amount) || tx.amount <= 0) return null;
    if (!isValidDateISO(tx.date)) return null;
    if (typeof tx.categoryId !== "string" || !tx.categoryId.trim()) return null;

    const cleanAmount = fromMinorUnits(toMinorUnits(tx.amount));
    if (cleanAmount <= 0) return null;

    return {
      id: tx.id.trim(),
      type: tx.type,
      amount: cleanAmount,
      categoryId: tx.categoryId.trim(),
      date: tx.date,
      note: typeof tx.note === "string" ? tx.note.trim().slice(0, 120) : "",
      isRecurring: Boolean(tx.isRecurring),
      createdAt: typeof tx.createdAt === "string" ? tx.createdAt : new Date().toISOString()
    };
  }

  function ensureFallbackCategories(categories) {
    const existingIds = new Set(categories.map((c) => c.id));
    for (const def of DEFAULT_CATEGORIES) {
      if ((def.id === "exp_other" || def.id === "inc_other") && !existingIds.has(def.id)) {
        categories.push({ ...def });
        existingIds.add(def.id);
      }
    }
    return categories;
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return getDefaultState();
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") {
        return getDefaultState();
      }

      const categories = Array.isArray(parsed.categories)
        ? parsed.categories.map(sanitizeCategory).filter(Boolean)
        : cloneDefaultCategories();

      const validCategories = ensureFallbackCategories(
        categories.length > 0 ? categories : cloneDefaultCategories()
      );
      const categoryIds = new Set(validCategories.map((c) => c.id));

      const transactions = Array.isArray(parsed.transactions)
        ? parsed.transactions
            .map(sanitizeTransaction)
            .filter(Boolean)
            .map((tx) => {
              if (!categoryIds.has(tx.categoryId)) {
                return {
                  ...tx,
                  categoryId: tx.type === "income" ? "inc_other" : "exp_other"
                };
              }
              return tx;
            })
        : [];

      return {
        version: 1,
        currency: ALLOWED_CURRENCIES.includes(parsed.currency) ? parsed.currency : "₽",
        theme: ALLOWED_THEMES.includes(parsed.theme) ? parsed.theme : "light",
        categories: validCategories,
        transactions
      };
    } catch (err) {
      showToast("Не удалось прочитать локальные данные. Используются настройки по умолчанию.", "warning");
      return getDefaultState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      showToast("Ошибка сохранения в localStorage. Возможно, переполнено хранилище браузера.", "error");
      return false;
    }
  }

  // =========================================================================
  // 3. UTILITIES
  // =========================================================================
  function toMinorUnits(amount) {
    return Math.round(Number(amount) * 100);
  }

  function fromMinorUnits(minor) {
    return Math.round(minor) / 100;
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 6);
    return `${prefix}_${Date.now()}_${rand}`;
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getCurrentMonthISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  function getPrevMonthISO() {
    const now = new Date();
    let y = now.getFullYear();
    let m = now.getMonth(); // 0..11, so this is already previous month 1-based when > 0
    if (m === 0) {
      y -= 1;
      m = 12;
    }
    return `${y}-${String(m).padStart(2, "0")}`;
  }

  const ruWholeFormatter = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });

  const ruDecimalFormatter = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  function formatCurrency(minorUnits, currency, options = {}) {
    const { showSign = false, signType = null } = options;
    const absMinor = Math.abs(minorUnits);
    const absMajor = fromMinorUnits(absMinor);
    const formatted =
      absMinor % 100 === 0
        ? ruWholeFormatter.format(absMajor)
        : ruDecimalFormatter.format(absMajor);

    let prefix = "";
    if (showSign) {
      if (signType === "income" || (!signType && minorUnits > 0)) {
        prefix = "+";
      } else if (signType === "expense" || (!signType && minorUnits < 0)) {
        prefix = "−";
      }
    } else if (minorUnits < 0) {
      prefix = "−";
    }

    return `${prefix}${formatted} ${currency}`;
  }

  function formatDateDisplay(isoDate) {
    if (!isValidDateISO(isoDate)) return isoDate;
    const [y, m, d] = isoDate.split("-");
    return `${d}.${m}.${y}`;
  }

  function formatMonthLabel(monthISO) {
    if (!/^\d{4}-\d{2}$/.test(monthISO)) return monthISO;
    const [y, m] = monthISO.split("-").map(Number);
    const dt = new Date(y, m - 1, 1);
    return new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(dt);
  }

  function escapeCSVCell(value) {
    let str = value === null || value === undefined ? "" : String(value);
    // Prevent CSV formula injection in spreadsheet tools
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[;"\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function createEl(tag, className = "", text = "") {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== "") node.textContent = text;
    return node;
  }

  function showToast(message, variant = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = createEl("div", `toast toast-${variant}`, message);
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 4000);
  }

  // =========================================================================
  // 4. SELECTORS & CALCULATIONS
  // =========================================================================
  function getCategoryMap() {
    const map = new Map();
    for (const cat of state.categories) {
      map.set(cat.id, cat);
    }
    return map;
  }

  function getActiveMonthPrefix() {
    if (uiState.period === "current_month") return getCurrentMonthISO();
    if (uiState.period === "prev_month") return getPrevMonthISO();
    if (uiState.period === "custom_month") {
      return /^\d{4}-\d{2}$/.test(uiState.customMonth)
        ? uiState.customMonth
        : getCurrentMonthISO();
    }
    return null; // "all"
  }

  function getPeriodLabel() {
    if (uiState.period === "current_month") return "Текущий месяц";
    if (uiState.period === "prev_month") return "Прошлый месяц";
    if (uiState.period === "custom_month") {
      return formatMonthLabel(getActiveMonthPrefix());
    }
    return "Всё время";
  }

  function getPeriodTransactions() {
    const prefix = getActiveMonthPrefix();
    if (!prefix) return state.transactions;
    return state.transactions.filter((tx) => tx.date.startsWith(prefix));
  }

  function getFilteredTransactions() {
    const categoryMap = getCategoryMap();
    const query = uiState.searchQuery.trim().toLowerCase();

    const filtered = getPeriodTransactions().filter((tx) => {
      if (uiState.filterType !== "all" && tx.type !== uiState.filterType) {
        return false;
      }
      if (uiState.filterCategory !== "all" && tx.categoryId !== uiState.filterCategory) {
        return false;
      }
      if (query) {
        const cat = categoryMap.get(tx.categoryId);
        const catName = cat ? cat.name.toLowerCase() : "";
        const note = tx.note ? tx.note.toLowerCase() : "";
        if (!catName.includes(query) && !note.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (uiState.sortBy === "date_desc") {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      }
      if (uiState.sortBy === "date_asc") {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.createdAt.localeCompare(b.createdAt);
      }
      if (uiState.sortBy === "amount_desc") {
        return toMinorUnits(b.amount) - toMinorUnits(a.amount);
      }
      if (uiState.sortBy === "amount_asc") {
        return toMinorUnits(a.amount) - toMinorUnits(b.amount);
      }
      return 0;
    });

    return sorted;
  }

  function computeSummary(transactions) {
    let incomeMinor = 0;
    let expenseMinor = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const tx of transactions) {
      const minor = toMinorUnits(tx.amount);
      if (tx.type === "income") {
        incomeMinor += minor;
        incomeCount += 1;
      } else {
        expenseMinor += minor;
        expenseCount += 1;
      }
    }

    return {
      incomeMinor,
      expenseMinor,
      balanceMinor: incomeMinor - expenseMinor,
      incomeCount,
      expenseCount
    };
  }

  function computeCategoryBreakdown(transactions, type) {
    const categoryMap = getCategoryMap();
    const totalsByCat = new Map();
    let totalMinor = 0;

    for (const tx of transactions) {
      if (tx.type !== type) continue;
      const minor = toMinorUnits(tx.amount);
      totalMinor += minor;
      totalsByCat.set(tx.categoryId, (totalsByCat.get(tx.categoryId) || 0) + minor);
    }

    const items = [];
    for (const [categoryId, minor] of totalsByCat.entries()) {
      const cat = categoryMap.get(categoryId) || {
        id: categoryId,
        name: "Удалённая категория",
        color: "#64748b",
        icon: "📦"
      };
      const percentage = totalMinor > 0 ? (minor / totalMinor) * 100 : 0;
      items.push({
        categoryId,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        minor,
        percentage
      });
    }

    items.sort((a, b) => b.minor - a.minor);
    return { totalMinor, items };
  }

  // =========================================================================
  // 5. DOM REFERENCES
  // =========================================================================
  const dom = {
    periodSelect: document.getElementById("periodSelect"),
    customMonthInput: document.getElementById("customMonthInput"),
    currencySelect: document.getElementById("currencySelect"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    themeIcon: document.getElementById("themeIcon"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),
    importJsonBtn: document.getElementById("importJsonBtn"),
    importFileInput: document.getElementById("importFileInput"),
    clearAllBtn: document.getElementById("clearAllBtn"),

    periodLabelBadge: document.getElementById("periodLabelBadge"),
    kpiBalanceValue: document.getElementById("kpiBalanceValue"),
    kpiBalanceMeta: document.getElementById("kpiBalanceMeta"),
    kpiIncomeValue: document.getElementById("kpiIncomeValue"),
    kpiIncomeCount: document.getElementById("kpiIncomeCount"),
    kpiExpenseValue: document.getElementById("kpiExpenseValue"),
    kpiExpenseCount: document.getElementById("kpiExpenseCount"),
    kpiRatioPercent: document.getElementById("kpiRatioPercent"),
    kpiRatioTrack: document.getElementById("kpiRatioTrack"),
    kpiRatioFill: document.getElementById("kpiRatioFill"),
    kpiRatioMeta: document.getElementById("kpiRatioMeta"),

    transactionFormCard: document.getElementById("transactionFormCard"),
    formHeading: document.getElementById("formHeading"),
    transactionForm: document.getElementById("transactionForm"),
    editingTxId: document.getElementById("editingTxId"),
    typeExpenseBtn: document.getElementById("typeExpenseBtn"),
    typeIncomeBtn: document.getElementById("typeIncomeBtn"),
    amountInput: document.getElementById("amountInput"),
    formCurrencyUnit: document.getElementById("formCurrencyUnit"),
    dateInput: document.getElementById("dateInput"),
    categorySelect: document.getElementById("categorySelect"),
    noteInput: document.getElementById("noteInput"),
    recurringInput: document.getElementById("recurringInput"),
    submitTxBtn: document.getElementById("submitTxBtn"),
    cancelEditBtn: document.getElementById("cancelEditBtn"),
    amountError: document.getElementById("amountError"),
    dateError: document.getElementById("dateError"),
    categoryError: document.getElementById("categoryError"),

    analyticsExpenseBtn: document.getElementById("analyticsExpenseBtn"),
    analyticsIncomeBtn: document.getElementById("analyticsIncomeBtn"),
    donutChartContainer: document.getElementById("donutChartContainer"),
    categoryBreakdownList: document.getElementById("categoryBreakdownList"),

    historyCountInfo: document.getElementById("historyCountInfo"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    searchInput: document.getElementById("searchInput"),
    filterTypeSelect: document.getElementById("filterTypeSelect"),
    filterCategorySelect: document.getElementById("filterCategorySelect"),
    sortSelect: document.getElementById("sortSelect"),
    transactionList: document.getElementById("transactionList"),

    openCategoriesBtn: document.getElementById("openCategoriesBtn"),
    categoriesModal: document.getElementById("categoriesModal"),
    addCategoryForm: document.getElementById("addCategoryForm"),
    newCatName: document.getElementById("newCatName"),
    newCatNameError: document.getElementById("newCatNameError"),
    newCatType: document.getElementById("newCatType"),
    newCatColor: document.getElementById("newCatColor"),
    newCatIcon: document.getElementById("newCatIcon"),
    expenseCategoriesList: document.getElementById("expenseCategoriesList"),
    incomeCategoriesList: document.getElementById("incomeCategoriesList"),

    importModal: document.getElementById("importModal"),
    importSummaryText: document.getElementById("importSummaryText"),
    importMergeBtn: document.getElementById("importMergeBtn"),
    importReplaceBtn: document.getElementById("importReplaceBtn"),

    clearConfirmModal: document.getElementById("clearConfirmModal"),
    confirmClearAllBtn: document.getElementById("confirmClearAllBtn")
  };

  // =========================================================================
  // 6. RENDERERS
  // =========================================================================
  function renderThemeAndControls() {
    document.documentElement.setAttribute("data-theme", state.theme);
    dom.themeIcon.textContent = state.theme === "dark" ? "☀️" : "🌙";
    dom.currencySelect.value = state.currency;
    dom.formCurrencyUnit.textContent = state.currency;
    dom.periodSelect.value = uiState.period;
    dom.customMonthInput.classList.toggle("hidden", uiState.period !== "custom_month");
  }

  function renderSummary() {
    const periodTxs = getPeriodTransactions();
    const summary = computeSummary(periodTxs);
    const cur = state.currency;

    dom.periodLabelBadge.textContent = getPeriodLabel();

    // Balance
    dom.kpiBalanceValue.textContent = formatCurrency(summary.balanceMinor, cur, {
      showSign: summary.balanceMinor !== 0
    });
    dom.kpiBalanceValue.classList.remove("text-income", "text-expense");
    if (summary.balanceMinor > 0) {
      dom.kpiBalanceValue.classList.add("text-income");
      dom.kpiBalanceMeta.textContent = "Профицит за период";
    } else if (summary.balanceMinor < 0) {
      dom.kpiBalanceValue.classList.add("text-expense");
      dom.kpiBalanceMeta.textContent = "Дефицит за период";
    } else {
      dom.kpiBalanceMeta.textContent = "Доходы − Расходы";
    }

    // Income & Expense
    dom.kpiIncomeValue.textContent = formatCurrency(summary.incomeMinor, cur, {
      showSign: true,
      signType: "income"
    });
    dom.kpiIncomeCount.textContent = `Операций: ${summary.incomeCount}`;

    dom.kpiExpenseValue.textContent = formatCurrency(summary.expenseMinor, cur, {
      showSign: true,
      signType: "expense"
    });
    dom.kpiExpenseCount.textContent = `Операций: ${summary.expenseCount}`;

    // Ratio indicator
    if (summary.incomeMinor === 0) {
      dom.kpiRatioPercent.textContent = summary.expenseMinor > 0 ? "—" : "0%";
      dom.kpiRatioFill.style.width = summary.expenseMinor > 0 ? "100%" : "0%";
      dom.kpiRatioFill.style.backgroundColor =
        summary.expenseMinor > 0 ? "var(--color-expense)" : "var(--color-income)";
      dom.kpiRatioTrack.setAttribute("aria-valuenow", summary.expenseMinor > 0 ? "100" : "0");
      dom.kpiRatioMeta.textContent =
        summary.expenseMinor > 0 ? "Нет доходов за выбранный период" : "Операций пока нет";
    } else {
      const pct = (summary.expenseMinor / summary.incomeMinor) * 100;
      const clampedPct = Math.min(100, Math.max(0, pct));
      dom.kpiRatioPercent.textContent = `${pct.toFixed(1)}%`;
      dom.kpiRatioFill.style.width = `${clampedPct}%`;
      dom.kpiRatioTrack.setAttribute("aria-valuenow", String(Math.round(clampedPct)));

      if (pct <= 70) {
        dom.kpiRatioFill.style.backgroundColor = "var(--color-income)";
        dom.kpiRatioMeta.textContent = "Комфортный уровень расходов";
      } else if (pct <= 100) {
        dom.kpiRatioFill.style.backgroundColor = "var(--color-warning)";
        dom.kpiRatioMeta.textContent = "Высокая доля расходов";
      } else {
        dom.kpiRatioFill.style.backgroundColor = "var(--color-expense)";
        dom.kpiRatioMeta.textContent = "Расходы превышают доходы";
      }
    }
  }

  function renderCategorySelect() {
    const previousValue = dom.categorySelect.value;
    const matching = state.categories.filter((c) => c.type === uiState.formType);

    dom.categorySelect.replaceChildren();

    for (const cat of matching) {
      const opt = createEl("option", "", `${cat.icon} ${cat.name}`);
      opt.value = cat.id;
      dom.categorySelect.appendChild(opt);
    }

    if (matching.some((c) => c.id === previousValue)) {
      dom.categorySelect.value = previousValue;
    } else if (matching.length > 0) {
      dom.categorySelect.value = matching[0].id;
    }
  }

  function renderFilterCategorySelect() {
    const prev = uiState.filterCategory;
    dom.filterCategorySelect.replaceChildren();

    const allOpt = createEl("option", "", "Все категории");
    allOpt.value = "all";
    dom.filterCategorySelect.appendChild(allOpt);

    const expGroup = createEl("optgroup");
    expGroup.label = "Расходы";
    const incGroup = createEl("optgroup");
    incGroup.label = "Доходы";

    for (const cat of state.categories) {
      const opt = createEl("option", "", `${cat.icon} ${cat.name}`);
      opt.value = cat.id;
      if (cat.type === "expense") {
        expGroup.appendChild(opt);
      } else {
        incGroup.appendChild(opt);
      }
    }

    if (expGroup.children.length > 0) dom.filterCategorySelect.appendChild(expGroup);
    if (incGroup.children.length > 0) dom.filterCategorySelect.appendChild(incGroup);

    if (prev === "all" || state.categories.some((c) => c.id === prev)) {
      dom.filterCategorySelect.value = prev;
    } else {
      uiState.filterCategory = "all";
      dom.filterCategorySelect.value = "all";
    }
  }

  function renderDonutChart(breakdown, type) {
    const container = dom.donutChartContainer;
    container.replaceChildren();

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 160 160");
    svg.setAttribute("role", "img");
    svg.setAttribute(
      "aria-label",
      type === "expense" ? "Диаграмма расходов по категориям" : "Диаграмма доходов по категориям"
    );

    const cx = 80;
    const cy = 80;
    const r = 56;
    const circumference = 2 * Math.PI * r;

    // Background track ring
    const bgCircle = document.createElementNS(SVG_NS, "circle");
    bgCircle.setAttribute("cx", String(cx));
    bgCircle.setAttribute("cy", String(cy));
    bgCircle.setAttribute("r", String(r));
    bgCircle.setAttribute("fill", "none");
    bgCircle.setAttribute("stroke", "var(--border-color)");
    bgCircle.setAttribute("stroke-width", "20");
    svg.appendChild(bgCircle);

    if (breakdown.totalMinor > 0) {
      let accumulatedLen = 0;
      for (const item of breakdown.items) {
        const segLen = (item.minor / breakdown.totalMinor) * circumference;
        if (segLen <= 0) continue;

        const seg = document.createElementNS(SVG_NS, "circle");
        seg.setAttribute("cx", String(cx));
        seg.setAttribute("cy", String(cy));
        seg.setAttribute("r", String(r));
        seg.setAttribute("fill", "none");
        seg.setAttribute("stroke", item.color);
        seg.setAttribute("stroke-width", "20");
        seg.setAttribute("stroke-dasharray", `${segLen} ${circumference}`);
        seg.setAttribute("stroke-dashoffset", String(-accumulatedLen));
        seg.setAttribute("transform", `rotate(-90 ${cx} ${cy})`);

        const titleEl = document.createElementNS(SVG_NS, "title");
        titleEl.textContent = `${item.name}: ${formatCurrency(item.minor, state.currency)} (${item.percentage.toFixed(1)}%)`;
        seg.appendChild(titleEl);

        svg.appendChild(seg);
        accumulatedLen += segLen;
      }
    }

    // Center text
    const labelText = document.createElementNS(SVG_NS, "text");
    labelText.setAttribute("x", String(cx));
    labelText.setAttribute("y", "73");
    labelText.setAttribute("text-anchor", "middle");
    labelText.setAttribute("class", "donut-center-label");
    labelText.textContent = type === "expense" ? "Расходы" : "Доходы";
    svg.appendChild(labelText);

    const valueText = document.createElementNS(SVG_NS, "text");
    valueText.setAttribute("x", String(cx));
    valueText.setAttribute("y", "93");
    valueText.setAttribute("text-anchor", "middle");
    valueText.setAttribute("class", "donut-center-value");
    valueText.textContent = formatCurrency(breakdown.totalMinor, state.currency);
    svg.appendChild(valueText);

    container.appendChild(svg);
  }

  function renderAnalytics() {
    dom.analyticsExpenseBtn.classList.toggle("active", uiState.analyticsType === "expense");
    dom.analyticsIncomeBtn.classList.toggle("active", uiState.analyticsType === "income");

    const periodTxs = getPeriodTransactions();
    const breakdown = computeCategoryBreakdown(periodTxs, uiState.analyticsType);

    renderDonutChart(breakdown, uiState.analyticsType);

    const listEl = dom.categoryBreakdownList;
    listEl.replaceChildren();

    if (breakdown.items.length === 0) {
      const empty = createEl("div", "empty-state");
      const title = createEl(
        "p",
        "empty-state-title",
        uiState.analyticsType === "expense" ? "Расходов за период нет" : "Доходов за период нет"
      );
      const desc = createEl("p", "empty-state-desc", "Добавьте операции, чтобы увидеть разбивку по категориям.");
      empty.appendChild(title);
      empty.appendChild(desc);
      listEl.appendChild(empty);
      return;
    }

    for (const item of breakdown.items) {
      const row = createEl("div", "breakdown-item");

      const top = createEl("div", "breakdown-top");
      const nameWrap = createEl("div", "breakdown-name");
      const dot = createEl("span", "color-dot");
      dot.style.backgroundColor = item.color;
      const iconSpan = createEl("span", "", item.icon);
      const nameText = createEl("span", "breakdown-name-text", item.name);

      nameWrap.appendChild(dot);
      nameWrap.appendChild(iconSpan);
      nameWrap.appendChild(nameText);

      const valsWrap = createEl("div", "breakdown-values");
      const pct = createEl("span", "breakdown-pct", `${item.percentage.toFixed(1)}%`);
      const amt = createEl("span", "breakdown-amount", formatCurrency(item.minor, state.currency));
      valsWrap.appendChild(pct);
      valsWrap.appendChild(amt);

      top.appendChild(nameWrap);
      top.appendChild(valsWrap);

      const track = createEl("div", "breakdown-track");
      const fill = createEl("div", "breakdown-fill");
      fill.style.width = `${Math.max(2, item.percentage)}%`;
      fill.style.backgroundColor = item.color;
      track.appendChild(fill);

      row.appendChild(top);
      row.appendChild(track);
      listEl.appendChild(row);
    }
  }

  function renderTransactions() {
    const filtered = getFilteredTransactions();
    const categoryMap = getCategoryMap();

    const hasFilters =
      uiState.filterType !== "all" ||
      uiState.filterCategory !== "all" ||
      uiState.searchQuery.trim() !== "" ||
      uiState.sortBy !== "date_desc";

    dom.resetFiltersBtn.classList.toggle("hidden", !hasFilters);
    dom.historyCountInfo.textContent = `Показано: ${filtered.length} (всего в базе: ${state.transactions.length})`;

    const listEl = dom.transactionList;
    listEl.replaceChildren();

    if (state.transactions.length === 0) {
      const empty = createEl("div", "empty-state");
      empty.appendChild(createEl("p", "empty-state-title", "Операций пока нет"));
      empty.appendChild(
        createEl("p", "empty-state-desc", "Заполните форму слева, чтобы добавить первый доход или расход.")
      );
      listEl.appendChild(empty);
      return;
    }

    if (filtered.length === 0) {
      const empty = createEl("div", "empty-state");
      empty.appendChild(createEl("p", "empty-state-title", "Ничего не найдено"));
      empty.appendChild(
        createEl("p", "empty-state-desc", "Попробуйте изменить период, категорию или поисковый запрос.")
      );
      listEl.appendChild(empty);
      return;
    }

    for (const tx of filtered) {
      const cat = categoryMap.get(tx.categoryId) || {
        name: "Прочее",
        color: "#64748b",
        icon: "📦"
      };

      const row = createEl("article", "tx-row");
      row.setAttribute("role", "listitem");

      // Left side
      const left = createEl("div", "tx-left");
      const iconBadge = createEl("div", "tx-icon-badge", cat.icon);
      iconBadge.style.borderColor = cat.color;

      const info = createEl("div", "tx-info");
      const titleRow = createEl("div", "tx-title-row");
      titleRow.appendChild(createEl("span", "tx-category", cat.name));
      if (tx.isRecurring) {
        titleRow.appendChild(createEl("span", "tx-recurring-pill", "Регулярный"));
      }

      const meta = createEl("div", "tx-meta");
      meta.appendChild(createEl("span", "tx-date", formatDateDisplay(tx.date)));
      if (tx.note) {
        meta.appendChild(createEl("span", "tx-note", `• ${tx.note}`));
      }

      info.appendChild(titleRow);
      info.appendChild(meta);

      left.appendChild(iconBadge);
      left.appendChild(info);

      // Right side
      const right = createEl("div", "tx-right");
      const amountClass = tx.type === "income" ? "tx-amount text-income" : "tx-amount text-expense";
      const amountText = formatCurrency(toMinorUnits(tx.amount), state.currency, {
        showSign: true,
        signType: tx.type
      });
      right.appendChild(createEl("div", amountClass, amountText));

      const actions = createEl("div", "tx-actions");
      if (uiState.pendingDeleteTxId === tx.id) {
        const confirmBtn = createEl("button", "btn btn-danger tx-action-btn", "Удалить?");
        confirmBtn.type = "button";
        confirmBtn.addEventListener("click", () => deleteTransaction(tx.id));

        const cancelBtn = createEl("button", "btn btn-secondary tx-action-btn", "Нет");
        cancelBtn.type = "button";
        cancelBtn.addEventListener("click", () => {
          uiState.pendingDeleteTxId = null;
          renderTransactions();
        });

        actions.appendChild(confirmBtn);
        actions.appendChild(cancelBtn);
      } else {
        const editBtn = createEl("button", "btn btn-secondary tx-action-btn", "Ред.");
        editBtn.type = "button";
        editBtn.title = "Редактировать операцию";
        editBtn.addEventListener("click", () => startEditTransaction(tx.id));

        const delBtn = createEl("button", "btn btn-danger-ghost tx-action-btn", "Удалить");
        delBtn.type = "button";
        delBtn.title = "Удалить операцию";
        delBtn.addEventListener("click", () => {
          uiState.pendingDeleteTxId = tx.id;
          renderTransactions();
        });

        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
      }

      right.appendChild(actions);

      row.appendChild(left);
      row.appendChild(right);
      listEl.appendChild(row);
    }
  }

  function renderCategoriesModalLists() {
    dom.expenseCategoriesList.replaceChildren();
    dom.incomeCategoriesList.replaceChildren();

    for (const cat of state.categories) {
      const li = createEl("li", "cat-manage-item");
      const left = createEl("div", "cat-manage-left");
      const dot = createEl("span", "color-dot");
      dot.style.backgroundColor = cat.color;
      left.appendChild(dot);
      left.appendChild(createEl("span", "", cat.icon));
      left.appendChild(createEl("span", "cat-manage-name", cat.name));
      li.appendChild(left);

      if (cat.isDefault) {
        li.appendChild(createEl("span", "cat-default-tag", "Базовая"));
      } else {
        const delBtn = createEl("button", "btn btn-danger-ghost btn-sm", "Удалить");
        delBtn.type = "button";
        delBtn.addEventListener("click", () => deleteCustomCategory(cat.id));
        li.appendChild(delBtn);
      }

      if (cat.type === "expense") {
        dom.expenseCategoriesList.appendChild(li);
      } else {
        dom.incomeCategoriesList.appendChild(li);
      }
    }
  }

  function renderAll() {
    renderThemeAndControls();
    renderSummary();
    renderCategorySelect();
    renderFilterCategorySelect();
    renderAnalytics();
    renderTransactions();
  }

  // =========================================================================
  // 7. FORM HELPERS & ACTIONS
  // =========================================================================
  function clearFormErrors() {
    dom.amountError.textContent = "";
    dom.dateError.textContent = "";
    dom.categoryError.textContent = "";
    dom.amountInput.classList.remove("is-invalid");
    dom.dateInput.classList.remove("is-invalid");
    dom.categorySelect.classList.remove("is-invalid");
  }

  function setFormType(type) {
    uiState.formType = type;
    dom.typeExpenseBtn.classList.toggle("active", type === "expense");
    dom.typeIncomeBtn.classList.toggle("active", type === "income");
    renderCategorySelect();
  }

  function resetTransactionForm() {
    uiState.editingTxId = null;
    dom.editingTxId.value = "";
    dom.formHeading.textContent = "Новая операция";
    dom.submitTxBtn.textContent = "Добавить операцию";
    dom.cancelEditBtn.classList.add("hidden");

    dom.amountInput.value = "";
    dom.dateInput.value = getTodayISO();
    dom.noteInput.value = "";
    dom.recurringInput.checked = false;
    setFormType("expense");
    clearFormErrors();
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    clearFormErrors();

    const rawAmount = dom.amountInput.value.trim().replace(",", ".");
    const parsedAmount = Number(rawAmount);
    const dateVal = dom.dateInput.value;
    const categoryId = dom.categorySelect.value;
    const note = dom.noteInput.value.trim();
    const isRecurring = dom.recurringInput.checked;

    let hasError = false;

    if (!rawAmount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      dom.amountError.textContent = "Введите корректную сумму больше 0.";
      dom.amountInput.classList.add("is-invalid");
      hasError = true;
    }

    if (!isValidDateISO(dateVal)) {
      dom.dateError.textContent = "Выберите корректную дату.";
      dom.dateInput.classList.add("is-invalid");
      hasError = true;
    }

    if (!categoryId || !state.categories.some((c) => c.id === categoryId && c.type === uiState.formType)) {
      dom.categoryError.textContent = "Выберите категорию.";
      dom.categorySelect.classList.add("is-invalid");
      hasError = true;
    }

    if (hasError) return;

    const cleanAmount = fromMinorUnits(toMinorUnits(parsedAmount));
    if (cleanAmount <= 0) {
      dom.amountError.textContent = "Минимальная сумма: 0.01.";
      dom.amountInput.classList.add("is-invalid");
      return;
    }

    if (uiState.editingTxId) {
      const idx = state.transactions.findIndex((tx) => tx.id === uiState.editingTxId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type: uiState.formType,
          amount: cleanAmount,
          categoryId,
          date: dateVal,
          note,
          isRecurring
        };
        saveState();
        showToast("Операция обновлена.", "success");
      }
      resetTransactionForm();
    } else {
      const newTx = {
        id: generateId("tx"),
        type: uiState.formType,
        amount: cleanAmount,
        categoryId,
        date: dateVal,
        note,
        isRecurring,
        createdAt: new Date().toISOString()
      };
      state.transactions.push(newTx);
      saveState();
      showToast("Операция добавлена.", "success");

      // Keep selected type for fast consecutive entries, clear amount and note
      dom.amountInput.value = "";
      dom.noteInput.value = "";
      dom.recurringInput.checked = false;
      dom.amountInput.focus();
    }

    renderAll();
  }

  function startEditTransaction(txId) {
    const tx = state.transactions.find((item) => item.id === txId);
    if (!tx) return;

    uiState.editingTxId = tx.id;
    uiState.pendingDeleteTxId = null;

    dom.editingTxId.value = tx.id;
    dom.formHeading.textContent = "Редактирование операции";
    dom.submitTxBtn.textContent = "Сохранить изменения";
    dom.cancelEditBtn.classList.remove("hidden");

    setFormType(tx.type);
    dom.amountInput.value = String(tx.amount);
    dom.dateInput.value = tx.date;
    dom.categorySelect.value = tx.categoryId;
    dom.noteInput.value = tx.note || "";
    dom.recurringInput.checked = Boolean(tx.isRecurring);
    clearFormErrors();

    dom.transactionFormCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    dom.amountInput.focus();
  }

  function deleteTransaction(txId) {
    state.transactions = state.transactions.filter((tx) => tx.id !== txId);
    if (uiState.editingTxId === txId) {
      resetTransactionForm();
    }
    uiState.pendingDeleteTxId = null;
    saveState();
    renderAll();
    showToast("Операция удалена.", "info");
  }

  // =========================================================================
  // 8. CUSTOM CATEGORIES
  // =========================================================================
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove("hidden");
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add("hidden");
  }

  function handleAddCategory(event) {
    event.preventDefault();
    dom.newCatNameError.textContent = "";
    dom.newCatName.classList.remove("is-invalid");

    const name = dom.newCatName.value.trim();
    const type = dom.newCatType.value === "income" ? "income" : "expense";
    const color = isValidHexColor(dom.newCatColor.value) ? dom.newCatColor.value : "#0ea5e9";
    const icon = dom.newCatIcon.value.trim() || "🏷️";

    if (!name) {
      dom.newCatNameError.textContent = "Введите название категории.";
      dom.newCatName.classList.add("is-invalid");
      return;
    }

    const duplicate = state.categories.some(
      (c) => c.type === type && c.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      dom.newCatNameError.textContent = "Категория с таким названием уже существует.";
      dom.newCatName.classList.add("is-invalid");
      return;
    }

    const newCategory = {
      id: generateId(type === "income" ? "inc_custom" : "exp_custom"),
      name,
      type,
      color,
      icon,
      isDefault: false
    };

    state.categories.push(newCategory);
    saveState();

    dom.newCatName.value = "";
    renderCategoriesModalLists();
    renderAll();
    showToast(`Категория «${name}» добавлена.`, "success");
  }

  function deleteCustomCategory(categoryId) {
    const target = state.categories.find((c) => c.id === categoryId);
    if (!target || target.isDefault) return;

    const fallbackId = target.type === "income" ? "inc_other" : "exp_other";
    let reassignedCount = 0;

    state.transactions = state.transactions.map((tx) => {
      if (tx.categoryId === categoryId) {
        reassignedCount += 1;
        return { ...tx, categoryId: fallbackId };
      }
      return tx;
    });

    state.categories = state.categories.filter((c) => c.id !== categoryId);
    saveState();
    renderCategoriesModalLists();
    renderAll();

    if (reassignedCount > 0) {
      showToast(
        `Категория удалена. Операций перенесено в «Прочие»: ${reassignedCount}.`,
        "info"
      );
    } else {
      showToast("Категория удалена.", "info");
    }
  }

  // =========================================================================
  // 9. IMPORT / EXPORT / RESET
  // =========================================================================
  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function exportJSON() {
    const payload = JSON.stringify(state, null, 2);
    const filename = `finance-tracker-backup-${getTodayISO()}.json`;
    downloadBlob(payload, filename, "application/json;charset=utf-8");
    showToast("Резервная копия JSON скачана.", "success");
  }

  function exportCSV() {
    const transactions = getFilteredTransactions();
    const categoryMap = getCategoryMap();

    const headers = ["Дата", "Тип", "Категория", "Сумма", "Валюта", "Регулярный", "Комментарий"];
    const lines = [headers.map(escapeCSVCell).join(";")];

    for (const tx of transactions) {
      const cat = categoryMap.get(tx.categoryId);
      const catName = cat ? cat.name : "Прочее";
      const typeLabel = tx.type === "income" ? "Доход" : "Расход";
      const recurringLabel = tx.isRecurring ? "Да" : "Нет";
      const amountStr = String(tx.amount).replace(".", ",");

      const row = [
        tx.date,
        typeLabel,
        catName,
        amountStr,
        state.currency,
        recurringLabel,
        tx.note || ""
      ];
      lines.push(row.map(escapeCSVCell).join(";"));
    }

    const csvContent = `\uFEFF${lines.join("\r\n")}`;
    const filename = `finance-export-${getTodayISO()}.csv`;
    downloadBlob(csvContent, filename, "text/csv;charset=utf-8");
    showToast(`Экспортировано операций в CSV: ${transactions.length}.`, "success");
  }

  function validateImportedPayload(rawData) {
    if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) {
      return { ok: false, error: "Файл должен содержать JSON-объект." };
    }
    if (!Array.isArray(rawData.categories) || !Array.isArray(rawData.transactions)) {
      return { ok: false, error: "Отсутствуют обязательные массивы categories или transactions." };
    }

    const cleanCategories = [];
    const seenCatIds = new Set();

    for (const rawCat of rawData.categories) {
      const cat = sanitizeCategory(rawCat);
      if (!cat) {
        return { ok: false, error: "Обнаружена некорректная запись в списке категорий." };
      }
      if (!seenCatIds.has(cat.id)) {
        seenCatIds.add(cat.id);
        cleanCategories.push(cat);
      }
    }

    const validCatIds = new Set([
      ...cleanCategories.map((c) => c.id),
      ...state.categories.map((c) => c.id)
    ]);

    const cleanTransactions = [];
    for (const rawTx of rawData.transactions) {
      const tx = sanitizeTransaction(rawTx);
      if (!tx || !validCatIds.has(tx.categoryId)) {
        return {
          ok: false,
          error: "Обнаружена некорректная операция (сумма, дата, тип или категория)."
        };
      }
      cleanTransactions.push(tx);
    }

    return {
      ok: true,
      data: {
        currency: ALLOWED_CURRENCIES.includes(rawData.currency) ? rawData.currency : state.currency,
        theme: ALLOWED_THEMES.includes(rawData.theme) ? rawData.theme : state.theme,
        categories: cleanCategories,
        transactions: cleanTransactions
      }
    };
  }

  function handleImportFileChange(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const validation = validateImportedPayload(parsed);
        if (!validation.ok) {
          showToast(validation.error, "error");
          return;
        }
        uiState.pendingImportData = validation.data;
        dom.importSummaryText.textContent =
          `Найдено операций: ${validation.data.transactions.length}, ` +
          `категорий: ${validation.data.categories.length}. Выберите способ импорта:`;
        openModal("importModal");
      } catch (err) {
        showToast("Не удалось прочитать JSON-файл. Проверьте формат файла.", "error");
      }
    };
    reader.onerror = () => {
      showToast("Ошибка чтения файла.", "error");
    };
    reader.readAsText(file, "UTF-8");
  }

  function applyImport(mode) {
    const imported = uiState.pendingImportData;
    if (!imported) return;

    if (mode === "replace") {
      state = {
        version: 1,
        currency: imported.currency,
        theme: imported.theme,
        categories: ensureFallbackCategories(
          imported.categories.length > 0 ? imported.categories : cloneDefaultCategories()
        ),
        transactions: imported.transactions
      };
      showToast(`Данные заменены. Загружено операций: ${state.transactions.length}.`, "success");
    } else {
      const existingCatIds = new Set(state.categories.map((c) => c.id));
      let addedCats = 0;
      for (const cat of imported.categories) {
        if (!existingCatIds.has(cat.id)) {
          state.categories.push(cat);
          existingCatIds.add(cat.id);
          addedCats += 1;
        }
      }

      const existingTxIds = new Set(state.transactions.map((t) => t.id));
      let addedTxs = 0;
      for (const tx of imported.transactions) {
        if (!existingTxIds.has(tx.id)) {
          state.transactions.push(tx);
          existingTxIds.add(tx.id);
          addedTxs += 1;
        }
      }
      showToast(`Объединено: +${addedTxs} операций, +${addedCats} категорий.`, "success");
    }

    uiState.pendingImportData = null;
    closeModal("importModal");
    saveState();
    resetTransactionForm();
    renderAll();
  }

  function clearAllData() {
    const currentTheme = state.theme;
    const currentCurrency = state.currency;
    state = {
      ...getDefaultState(),
      theme: currentTheme,
      currency: currentCurrency
    };
    saveState();
    closeModal("clearConfirmModal");
    resetTransactionForm();
    renderAll();
    showToast("Все данные очищены.", "info");
  }

  // =========================================================================
  // 10. EVENT LISTENERS & INITIALIZATION
  // =========================================================================
  function bindEvents() {
    // Header controls
    dom.periodSelect.addEventListener("change", () => {
      uiState.period = dom.periodSelect.value;
      if (uiState.period === "custom_month" && !uiState.customMonth) {
        uiState.customMonth = getCurrentMonthISO();
        dom.customMonthInput.value = uiState.customMonth;
      }
      renderThemeAndControls();
      renderSummary();
      renderAnalytics();
      renderTransactions();
    });

    dom.customMonthInput.addEventListener("change", () => {
      uiState.customMonth = dom.customMonthInput.value;
      renderSummary();
      renderAnalytics();
      renderTransactions();
    });

    dom.currencySelect.addEventListener("change", () => {
      if (ALLOWED_CURRENCIES.includes(dom.currencySelect.value)) {
        state.currency = dom.currencySelect.value;
        saveState();
        renderAll();
      }
    });

    dom.themeToggleBtn.addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      saveState();
      renderThemeAndControls();
    });

    dom.exportJsonBtn.addEventListener("click", exportJSON);
    dom.exportCsvBtn.addEventListener("click", exportCSV);
    dom.importJsonBtn.addEventListener("click", () => dom.importFileInput.click());
    dom.importFileInput.addEventListener("change", handleImportFileChange);
    dom.clearAllBtn.addEventListener("click", () => openModal("clearConfirmModal"));

    // Transaction form
    dom.typeExpenseBtn.addEventListener("click", () => setFormType("expense"));
    dom.typeIncomeBtn.addEventListener("click", () => setFormType("income"));
    dom.transactionForm.addEventListener("submit", handleFormSubmit);
    dom.cancelEditBtn.addEventListener("click", resetTransactionForm);

    // Analytics toggle
    dom.analyticsExpenseBtn.addEventListener("click", () => {
      uiState.analyticsType = "expense";
      renderAnalytics();
    });
    dom.analyticsIncomeBtn.addEventListener("click", () => {
      uiState.analyticsType = "income";
      renderAnalytics();
    });

    // Filters
    dom.searchInput.addEventListener("input", () => {
      uiState.searchQuery = dom.searchInput.value;
      renderTransactions();
    });
    dom.filterTypeSelect.addEventListener("change", () => {
      uiState.filterType = dom.filterTypeSelect.value;
      renderTransactions();
    });
    dom.filterCategorySelect.addEventListener("change", () => {
      uiState.filterCategory = dom.filterCategorySelect.value;
      renderTransactions();
    });
    dom.sortSelect.addEventListener("change", () => {
      uiState.sortBy = dom.sortSelect.value;
      renderTransactions();
    });
    dom.resetFiltersBtn.addEventListener("click", () => {
      uiState.filterType = "all";
      uiState.filterCategory = "all";
      uiState.searchQuery = "";
      uiState.sortBy = "date_desc";

      dom.filterTypeSelect.value = "all";
      dom.filterCategorySelect.value = "all";
      dom.searchInput.value = "";
      dom.sortSelect.value = "date_desc";
      renderTransactions();
    });

    // Categories modal
    dom.openCategoriesBtn.addEventListener("click", () => {
      dom.newCatNameError.textContent = "";
      dom.newCatName.classList.remove("is-invalid");
      renderCategoriesModalLists();
      openModal("categoriesModal");
    });
    dom.addCategoryForm.addEventListener("submit", handleAddCategory);

    document.querySelectorAll(".emoji-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        dom.newCatIcon.value = chip.getAttribute("data-emoji") || "🏷️";
      });
    });

    // Import & Clear modals
    dom.importMergeBtn.addEventListener("click", () => applyImport("merge"));
    dom.importReplaceBtn.addEventListener("click", () => applyImport("replace"));
    dom.confirmClearAllBtn.addEventListener("click", clearAllData);

    // Generic modal close triggers
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-close-modal");
        if (targetId) closeModal(targetId);
      });
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) {
          backdrop.classList.add("hidden");
        }
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach((m) => {
          m.classList.add("hidden");
        });
      }
    });
  }

  function init() {
    state = loadState();
    uiState.customMonth = getCurrentMonthISO();
    dom.customMonthInput.value = uiState.customMonth;
    dom.dateInput.value = getTodayISO();

    bindEvents();
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();

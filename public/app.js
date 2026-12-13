const CURRENCY_KEY = "spendwise.currency";
const THEME_KEY = "spendwise.theme";
const CURRENCY_SYMBOLS = { EUR: "€", GBP: "£", INR: "₹", NPR: "रू", USD: "$" };
const DEFAULT_CATEGORIES = ["Food", "Transport", "Housing", "Utilities", "Health", "Shopping", "Entertainment", "Other"];
const SUPPORTED_CURRENCIES = Object.keys(CURRENCY_SYMBOLS);
const form = document.querySelector("#expense-form");
const amountInput = document.querySelector("#amount-input");
const categoryInput = document.querySelector("#category-input");
const dateInput = document.querySelector("#date-input");
const expenseTypeInput = document.querySelector("#expense-type-input");
const descriptionInput = document.querySelector("#description-input");
const notesInput = document.querySelector("#notes-input");
const list = document.querySelector("#expense-list");
const ledgerTableWrap = document.querySelector(".table-wrap");
const ledgerScrollLeftButton = document.querySelector("#ledger-scroll-left");
const ledgerScrollRightButton = document.querySelector("#ledger-scroll-right");
const emptyState = document.querySelector("#empty-state");
const formMessage = document.querySelector("#form-message");
const submitButton = document.querySelector("#submit-button");
const cancelButton = document.querySelector("#cancel-edit");
const currencySelect = document.querySelector("#currency-select");
const themeToggle = document.querySelector("#theme-toggle");
const authLoginLink = document.querySelector("#auth-login-link");
const authAccountEmail = document.querySelector("#auth-account-email");
const authSignoutButton = document.querySelector("#auth-signout");
const authStatusMessage = document.querySelector("#auth-status-message");
const budgetMonthInput = document.querySelector("#budget-month");
const calendarMonthInput = document.querySelector("#calendar-month");
const budgetForm = document.querySelector("#budget-form");
const budgetCategoryInput = document.querySelector("#budget-category");
const budgetAmountInput = document.querySelector("#budget-amount");
const budgetSubmitButton = document.querySelector("#budget-submit");
const budgetCancelButton = document.querySelector("#budget-cancel");
const budgetMessage = document.querySelector("#budget-message");
const savingsGoalForm = document.querySelector("#savings-goal-form");
const savingsGoalNameInput = document.querySelector("#savings-goal-name");
const savingsGoalTargetInput = document.querySelector("#savings-goal-target");
const savingsGoalSavedInput = document.querySelector("#savings-goal-saved");
const savingsGoalDeadlineInput = document.querySelector("#savings-goal-deadline");
const savingsGoalSubmitButton = document.querySelector("#savings-goal-submit");
const savingsGoalCancelButton = document.querySelector("#savings-goal-cancel");
const assistantForm = document.querySelector("#assistant-form");
const assistantQuestionInput = document.querySelector("#assistant-question");
const assistantSubmitButton = document.querySelector("#assistant-submit");
const assistantConversation = document.querySelector("#assistant-conversation");
const assistantStatus = document.querySelector("#assistant-status");
const assistantUseGemini = document.querySelector("#assistant-use-gemini");
const assistantPrivacy = document.querySelector("#assistant-privacy");
const recurringExpenseForm = document.querySelector("#recurring-expense-form");
const recurringExpenseDescriptionInput = document.querySelector("#recurring-expense-description");
const recurringExpenseCategoryInput = document.querySelector("#recurring-expense-category");
const recurringExpenseAmountInput = document.querySelector("#recurring-expense-amount");
const recurringExpenseFrequencyInput = document.querySelector("#recurring-expense-frequency");
const recurringExpenseTypeInput = document.querySelector("#recurring-expense-type");
const recurringExpenseStartInput = document.querySelector("#recurring-expense-start");
const recurringExpenseEndInput = document.querySelector("#recurring-expense-end");
const debtForm = document.querySelector("#debt-form");
const debtPersonNameInput = document.querySelector("#debt-person-name");
const debtDirectionInput = document.querySelector("#debt-direction");
const debtAmountInput = document.querySelector("#debt-amount");
const debtDateInput = document.querySelector("#debt-date");
const debtDescriptionInput = document.querySelector("#debt-description");
const debtSubmitButton = document.querySelector("#debt-submit");
const recurringExpenseSubmitButton = document.querySelector("#recurring-expense-submit");
const recurringExpenseCancelButton = document.querySelector("#recurring-expense-cancel");

const page = window.location.hash === "#transactions"
  ? "transactions"
  : document.documentElement.dataset.page || "home";
const pageLabels = {
  home: "Overview",
  transactions: "Transactions",
  comparison: "Spending comparison",
  forecasting: "Expense forecasting",
  assistant: "AI Financial Assistance",
  budgets: "Budgets",
  "savings-goals": "Savings goals",
  calendar: "Expense calendar",
  "recurring-expenses": "Recurring expenses",
  debts: "People & debts",
};
document.querySelector("#breadcrumb-current").textContent = pageLabels[page] || pageLabels.home;
for (const link of document.querySelectorAll(".nav-link")) {
  const active = link.dataset.page === page;
  link.classList.toggle("active", active);
  if (active) link.setAttribute("aria-current", "page");
  else link.removeAttribute("aria-current");
}

let expenses = [];
let budgets = [];
let savingsGoals = [];
let recurringExpenses = [];
let debts = [];
let editingRecurringExpenseId = null;
let spendingComparison = null;
let expenseForecast = null;
let expenseForecastError = "";
let expenseCalendar = null;
let selectedCalendarDate = localDateValue();
let editingId = null;
let editingBudgetCategory = null;
let editingSavingsGoalId = null;
let payingDebtId = null;
let authUser = null;
let authStatePromise = null;
let currency = localStorage.getItem(CURRENCY_KEY) || "INR";
let exchangeRates = { base: "INR", rates: { INR: 1 }, stale: true };

function formatAmount(amount) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatInCurrency(amount, currencyCode) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
  }).format(amount);
}

function convertFromInr(amount) {
  return amount * (exchangeRates.rates[currency] || 1);
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
}

function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function showMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.classList.toggle("error", isError);
}

function applyTheme(theme, persist = true) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  themeToggle.textContent = isDark ? "☀ Light" : "◐ Dark";
  if (persist) localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  renderExpenseValueSummary();
}

function updateAuthControls() {
  const isSignedIn = Boolean(authUser);
  authLoginLink.hidden = isSignedIn;
  authAccountEmail.hidden = !isSignedIn;
  authSignoutButton.hidden = !isSignedIn;
  authAccountEmail.textContent = authUser?.email || "";
  document.querySelector("#account-storage-status").textContent = isSignedIn
    ? "Your data is private to your account"
    : "Guest mode · Sign in to save";
}

async function loadAuthUser() {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (response.status === 401) {
      authUser = null;
    } else {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not check account status.");
      authUser = result.user;
    }
  } catch (error) {
    authUser = null;
    authStatusMessage.textContent = "Account status unavailable.";
    console.error("Could not check account status:", error);
  }
  updateAuthControls();
  return authUser;
}

function showAuthRequiredDialog() {
  const authDialog = document.querySelector("#auth-required-dialog");
  if (authDialog && !authDialog.open) authDialog.showModal();
}

async function request(path, options = {}) {
  const method = options.method?.toUpperCase();
  const isDataMutation = method && method !== "GET" && method !== "HEAD" &&
    /^\/api\/(?:expenses|budgets|savings-goals|recurring-expenses|debts)(?:\/|\?|$)/.test(path);
  if (isDataMutation) {
    await authStatePromise;
    if (!authUser) {
      showAuthRequiredDialog();
      throw new Error("Sign in to save your data.");
    }
  }
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    if (response.status === 401) {
      authUser = null;
      updateAuthControls();
      showAuthRequiredDialog();
    }
    throw new Error(result?.error || "The request could not be completed.");
  }
  return result;
}

authSignoutButton.addEventListener("click", async () => {
  authSignoutButton.disabled = true;
  authStatusMessage.textContent = "";
  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || "Could not sign out.");
    }
    window.location.reload();
  } catch (error) {
    authStatusMessage.textContent = error.message || "Could not sign out.";
  } finally {
    authSignoutButton.disabled = false;
  }
});

function createCell(className, text) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function currentFilters() {
  const search = document.querySelector("#search-input").value.trim().toLocaleLowerCase();
  const category = document.querySelector("#category-filter").value;
  const month = document.querySelector("#month-filter").value;
  const expenseType = document.querySelector("#expense-value-filter").value;
  return expenses
    .filter((expense) => !category || expense.category === category)
    .filter((expense) => !month || expense.date.startsWith(month))
    .filter((expense) => !expenseType || (expense.expenseType || "unclassified") === expenseType)
    .filter((expense) => {
      const searchable = `${expense.description} ${expense.category} ${expense.date} ${expense.notes || ""}`.toLocaleLowerCase();
      return !search || searchable.includes(search);
    })
    .sort((first, second) => second.date.localeCompare(first.date) || second.createdAt.localeCompare(first.createdAt));
}

function renderSummary() {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const totalInr = expenses.reduce((sum, expense) => sum + Math.round(expense.amount * 100), 0) / 100;
  const monthlyTotal = expenses
    .filter((expense) => expense.date.startsWith(month))
    .reduce((sum, expense) => sum + Math.round(expense.amount * 100), 0) / 100;
  document.querySelector("#total-spent").textContent = formatAmount(convertFromInr(totalInr));
  document.querySelector("#month-spent").textContent = formatAmount(convertFromInr(monthlyTotal));
  document.querySelector("#expense-count").textContent = new Intl.NumberFormat().format(expenses.length);
  document.querySelector("#month-caption").textContent = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(now);
  document.querySelector("#visible-count").textContent = new Intl.NumberFormat().format(currentFilters().length);
  renderExpenseValueSummary();
}

function renderExpenseValueSummary() {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthlyExpenses = expenses.filter((expense) => expense.date.startsWith(currentMonth));
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(now);
  document.querySelector("#expense-value-month-label").textContent = monthLabel;
  renderExpenseValueChart(expenses, "", "all history");
  renderExpenseValueChart(monthlyExpenses, "monthly-", "this month");

  const unclassifiedCount = expenses.filter(
    (expense) => expense.expenseType !== "valuable" && expense.expenseType !== "poor",
  ).length;
  document.querySelector("#expense-value-unclassified").textContent =
    `${unclassifiedCount} ${unclassifiedCount === 1 ? "transaction is" : "transactions are"} unclassified.`;
  document.querySelector("#review-unclassified-expenses").hidden = unclassifiedCount === 0;
}

function renderExpenseValueChart(sourceExpenses, prefix, periodLabel) {
  const getElement = (id) => document.querySelector(`#${prefix}${id}`);
  const valuable = sourceExpenses.filter((expense) => expense.expenseType === "valuable");
  const poor = sourceExpenses.filter((expense) => expense.expenseType === "poor");
  const valuableCents = valuable.reduce((sum, expense) => sum + Math.round(expense.amount * 100), 0);
  const poorCents = poor.reduce((sum, expense) => sum + Math.round(expense.amount * 100), 0);
  const classifiedCents = valuableCents + poorCents;
  const valuableAngle = classifiedCents ? (valuableCents / classifiedCents) * 360 : 0;
  const valuablePercent = classifiedCents ? Math.round((valuableCents / classifiedCents) * 100) : 0;
  const poorPercent = classifiedCents ? 100 - valuablePercent : 0;
  const poorAngle = 360 - valuableAngle;
  const pie = getElement("expense-value-pie");
  pie.style.background = classifiedCents
    ? `conic-gradient(from 0deg, #4f9563 0deg ${valuableAngle}deg, #d95d5d ${valuableAngle}deg 360deg)`
    : (document.documentElement.dataset.theme === "dark" ? "#39433b" : "#e8ece7");
  pie.setAttribute("aria-label", classifiedCents
    ? `${periodLabel} classified spending: Valuable ${formatDisplayCents(valuableCents)} across ${valuable.length} transactions; Poor ${formatDisplayCents(poorCents)} across ${poor.length} transactions.`
    : `No classified expenses yet for ${periodLabel}.`);
  getElement("expense-value-total").textContent = formatDisplayCents(classifiedCents);
  getElement("valuable-expense-count").textContent =
    `Valuable · ${valuable.length} ${valuable.length === 1 ? "transaction" : "transactions"}`;
  getElement("poor-expense-count").textContent =
    `Poor · ${poor.length} ${poor.length === 1 ? "transaction" : "transactions"}`;
  getElement("valuable-expense-amount").textContent = formatDisplayCents(valuableCents);
  getElement("poor-expense-amount").textContent = formatDisplayCents(poorCents);
  getElement("valuable-expense-share").textContent = `${valuablePercent}% of classified spend`;
  getElement("poor-expense-share").textContent = `${poorPercent}% of classified spend`;
  positionExpensePieLabel(
    `${prefix}valuable-expense-pie-label`,
    -90 + valuableAngle / 2,
    valuablePercent,
    valuableCents > 0,
  );
  positionExpensePieLabel(
    `${prefix}poor-expense-pie-label`,
    -90 + valuableAngle + poorAngle / 2,
    poorPercent,
    poorCents > 0,
  );
}

function positionExpensePieLabel(id, angle, percent, visible) {
  const label = document.querySelector(`#${id}`);
  const radians = (angle * Math.PI) / 180;
  label.hidden = !visible;
  label.textContent = `${percent}%`;
  label.style.left = `${50 + Math.cos(radians) * 39.5}%`;
  label.style.top = `${50 + Math.sin(radians) * 39.5}%`;
}

function renderExpenses() {
  const categoryFilter = document.querySelector("#category-filter");
  const selectedCategory = categoryFilter.value;
  const categories = [...new Set([...DEFAULT_CATEGORIES, ...expenses.map((expense) => expense.category)])].sort();
  categoryFilter.replaceChildren(new Option("All categories", ""));
  for (const category of categories) {
    categoryFilter.add(new Option(category, category));
  }
  categoryFilter.value = selectedCategory;

  const visibleExpenses = currentFilters();
  list.replaceChildren();
  document.querySelector("#visible-count").textContent = new Intl.NumberFormat().format(visibleExpenses.length);
  emptyState.hidden = visibleExpenses.length > 0;
  document.querySelector("#empty-title").textContent = expenses.length ? "No matching expenses" : "Your ledger is ready";
  document.querySelector("#empty-message").textContent = expenses.length
    ? "Try changing your search or filters."
    : "Add your first expense to see it here.";
  document.querySelector("#empty-action").hidden = expenses.length > 0;

  for (const expense of visibleExpenses) {
    const row = document.createElement("tr");
    const descriptionCell = document.createElement("td");
    descriptionCell.className = "description-cell";
    descriptionCell.textContent = expense.description || expense.category;
    if (expense.description) {
      const categoryDescription = document.createElement("small");
      categoryDescription.textContent = expense.category;
      descriptionCell.append(categoryDescription);
    }
    if (expense.notes) {
      const note = document.createElement("small");
      note.className = "expense-note-preview";
      note.textContent = expense.notes;
      note.title = expense.notes;
      descriptionCell.append(note);
    }
    row.append(descriptionCell);

    const categoryCell = document.createElement("td");
    const categoryTag = document.createElement("span");
    categoryTag.className = "category-tag";
    categoryTag.textContent = expense.category;
    categoryCell.append(categoryTag);
    const valueTag = document.createElement("small");
    valueTag.className = `expense-value-tag ${expense.expenseType || "unclassified"}`;
    valueTag.textContent = expense.expenseType
      ? expense.expenseType === "valuable" ? "Valuable" : "Poor"
      : "Unclassified";
    categoryCell.append(valueTag);
    row.append(categoryCell);

    row.append(createCell("", formatDate(expense.date)));
    row.append(createCell("amount-cell", formatAmount(convertFromInr(expense.amount))));
    const actions = document.createElement("td");
    actions.className = "actions-cell";
    const receipt = document.createElement("button");
    receipt.className = "row-action";
    receipt.type = "button";
    receipt.textContent = "Slip";
    receipt.setAttribute("aria-label", `Download bill slip for ${expense.description || expense.category}`);
    receipt.addEventListener("click", () => downloadBillSlip(expense));
    const edit = document.createElement("button");
    edit.className = "row-action";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit ${expense.description || expense.category}`);
    edit.addEventListener("click", () => startEditing(expense));
    const remove = document.createElement("button");
    remove.className = "row-action delete";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${expense.description || expense.category}`);
    remove.addEventListener("click", () => deleteExpense(expense));
    actions.append(receipt, edit, remove);
    row.append(actions);
    list.append(row);
  }
  updateLedgerScrollButtons();
}

function updateLedgerScrollButtons() {
  const maxScroll = ledgerTableWrap.scrollWidth - ledgerTableWrap.clientWidth;
  ledgerScrollLeftButton.disabled = ledgerTableWrap.scrollLeft <= 0;
  ledgerScrollRightButton.disabled = ledgerTableWrap.scrollLeft >= maxScroll - 1;
}

function scrollLedger(direction) {
  ledgerTableWrap.scrollBy({
    left: direction * Math.max(180, ledgerTableWrap.clientWidth * 0.8),
    behavior: "smooth",
  });
}

function render() {
  renderSummary();
  renderExpenses();
  renderComparison();
  renderExpenseForecast();
  renderBudgets();
  renderSavingsGoals();
  renderExpenseCalendar();
}

function resetForm() {
  editingId = null;
  form.reset();
  dateInput.value = localDateValue();
  notesInput.value = "";
  recurringExpenseStartInput.value = localDateValue();
  document.querySelector("#form-title").textContent = "Add expense";
  submitButton.innerHTML = 'Save expense <span aria-hidden="true">→</span>';
  cancelButton.hidden = true;
  showMessage("");
  updateConversionPreview();
}

function startEditing(expense) {
  editingId = expense.id;
  amountInput.value = convertFromInr(expense.amount).toFixed(2);
  categoryInput.value = expense.category;
  dateInput.value = expense.date;
  expenseTypeInput.value = expense.expenseType || "";
  descriptionInput.value = expense.description;
  notesInput.value = expense.notes || "";
  document.querySelector("#form-title").textContent = "Edit expense";
  submitButton.textContent = "Save changes";
  cancelButton.hidden = false;
  showMessage("");
  updateConversionPreview();
  document.querySelector("#add-expense").scrollIntoView({ behavior: "smooth", block: "start" });
  amountInput.focus({ preventScroll: true });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function downloadBillSlip(expense) {
  const amountInr = Number(expense.amount);
  const amountDisplay = convertFromInr(amountInr);
  const loggedAt = expense.createdAt
    ? new Date(expense.createdAt)
    : "Not available";
  const loggedAtText = loggedAt instanceof Date && !Number.isNaN(loggedAt.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(loggedAt)
    : "Not available";
  const transactionLabel = escapeHtml(expense.description || expense.category);
  const noteMarkup = expense.notes
    ? `<section class="note"><h2>Notes</h2><p>${escapeHtml(expense.notes).replace(/\n/g, "<br>")}</p></section>`
    : "";
  const slip = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SpendWise expense slip · ${escapeHtml(expense.date)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px 16px; background: #f1f4ef; color: #29332c; font: 15px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .slip { width: min(100%, 440px); margin: 0 auto; padding: 28px; border: 1px solid #e0e7df; border-radius: 12px; background: white; box-shadow: 0 8px 30px #1f38201a; }
    header { padding-bottom: 20px; border-bottom: 1px dashed #cbd5ca; text-align: center; }
    .brand { color: #46694a; font-size: 13px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
    h1 { margin: 8px 0 0; font-size: 22px; }
    .subtitle, .meta { color: #778178; font-size: 12px; }
    .meta { display: flex; justify-content: space-between; gap: 12px; margin: 18px 0; }
    dl { margin: 0; }
    .line { display: flex; justify-content: space-between; gap: 14px; padding: 11px 0; border-bottom: 1px solid #edf0ec; }
    dt { color: #778178; }
    dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
    .total { margin-top: 8px; padding: 16px 0; border-bottom: 1px dashed #cbd5ca; font-size: 18px; font-weight: 700; }
    .note { margin-top: 20px; padding: 13px; border-radius: 8px; background: #f6f8f5; }
    .note h2 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; }
    .note p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .disclaimer { margin: 20px 0 0; color: #778178; font-size: 11px; text-align: center; }
    .print { display: block; margin: 20px auto 0; padding: 10px 18px; border: 0; border-radius: 7px; background: #46694a; color: white; cursor: pointer; font: inherit; }
    @media print { body { padding: 0; background: white; } .slip { width: 100%; border: 0; box-shadow: none; } .print { display: none; } }
  </style>
</head>
<body>
  <main class="slip">
    <header><div class="brand">SpendWise</div><h1>Expense slip</h1><div class="subtitle">Personal transaction record</div></header>
    <div class="meta"><span>Transaction date</span><strong>${escapeHtml(formatDate(expense.date))}</strong></div>
    <dl>
      <div class="line"><dt>Item / description</dt><dd>${transactionLabel}</dd></div>
      <div class="line"><dt>Category</dt><dd>${escapeHtml(expense.category)}</dd></div>
      <div class="line"><dt>Expense value</dt><dd>${escapeHtml(expense.expenseType ? expense.expenseType[0].toLocaleUpperCase() + expense.expenseType.slice(1) : "Unclassified")}</dd></div>
      <div class="line"><dt>Recorded on</dt><dd>${escapeHtml(loggedAtText)}</dd></div>
      <div class="line total"><dt>Amount</dt><dd>${escapeHtml(formatAmount(amountDisplay))}</dd></div>
      <div class="line"><dt>Recorded amount</dt><dd>${escapeHtml(formatInCurrency(amountInr, "INR"))}</dd></div>
      <div class="line"><dt>Entry ID</dt><dd>${escapeHtml(expense.id)}</dd></div>
    </dl>
    ${noteMarkup}
    <p class="disclaimer">Generated by SpendWise for personal tracking. This is not a merchant-issued receipt or proof of payment.</p>
    <button class="print" type="button" onclick="window.print()">Print / Save as PDF</button>
  </main>
</body>
</html>`;
  const safeLabel = (expense.description || expense.category)
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const filename = `spendwise-slip-${expense.date}-${safeLabel || "expense"}.html`;
  const url = URL.createObjectURL(new Blob([slip], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateConversionPreview() {
  const amount = Number(amountInput.value);
  const preview = document.querySelector("#conversion-preview");
  if (!Number.isFinite(amount) || amount <= 0) {
    preview.textContent = "";
    return;
  }
  const rate = exchangeRates.rates[currency];
  if (!rate) {
    preview.textContent = "Exchange rate unavailable.";
    return;
  }
  const amountInr = Math.round((amount / rate) * 100) / 100;
  preview.textContent = `≈ ${formatInCurrency(amountInr, "INR")} stored in INR`;
}

function updateRateStatus() {
  const status = document.querySelector("#rate-status");
  const updatedAt = new Date(exchangeRates.updatedAt || exchangeRates.fetchedAt);
  const date = Number.isNaN(updatedAt.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(updatedAt);
  status.classList.toggle("stale", exchangeRates.stale);
  status.classList.remove("error");
  status.textContent = exchangeRates.stale
    ? `Saved rates${date ? ` · ${date}` : ""}`
    : `Rates updated${date ? ` · ${date}` : ""}`;
}

function selectedBudgetMonth() {
  return budgetMonthInput.value || localDateValue().slice(0, 7);
}

function monthExpenses(month) {
  return expenses.filter((expense) => expense.date.startsWith(month));
}

function categoryMonthSpendCents(category, month) {
  const normalizedCategory = category.toLocaleLowerCase();
  return monthExpenses(month)
    .filter((expense) => expense.category.toLocaleLowerCase() === normalizedCategory)
    .reduce((sum, expense) => sum + Math.round(expense.amount * 100), 0);
}

function formatDisplayCents(amountCents) {
  return formatAmount(convertFromInr(amountCents / 100));
}

function showBudgetMessage(message, isError = false) {
  budgetMessage.textContent = message;
  budgetMessage.classList.toggle("error", isError);
}

function comparisonMonthLabel(month) {
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" })
    .format(new Date(`${month}-01T00:00:00`));
}

function percentageLabel(changePercent, isNew) {
  if (isNew) return "New";
  if (changePercent === null || changePercent === 0) return "0%";
  return `${changePercent > 0 ? "+" : ""}${changePercent}%`;
}

function renderComparison() {
  const categoryList = document.querySelector("#comparison-category-list");
  const unusualList = document.querySelector("#unusual-expense-list");
  categoryList.replaceChildren();
  unusualList.replaceChildren();
  document.querySelector("#comparison-category-empty").hidden = true;
  document.querySelector("#unusual-expense-empty").hidden = true;
  document.querySelector("#comparison-message").textContent = "";
  if (!spendingComparison) {
    document.querySelector("#comparison-current-total").textContent = "—";
    document.querySelector("#comparison-previous-total").textContent = "—";
    const change = document.querySelector("#comparison-change");
    change.textContent = "—";
    change.classList.remove("increased", "decreased");
    document.querySelector("#comparison-change-caption").textContent = "Compared with last month";
    return;
  }

  const comparison = spendingComparison;
  const currentLabel = comparisonMonthLabel(comparison.month);
  const previousLabel = comparisonMonthLabel(comparison.lastMonth);
  document.querySelector("#comparison-current-label").textContent = currentLabel;
  document.querySelector("#comparison-previous-label").textContent = previousLabel;
  document.querySelector("#comparison-period").textContent = `${previousLabel} → ${currentLabel}`;
  document.querySelector("#comparison-range").textContent = `${currentLabel} compared with ${previousLabel}`;
  document.querySelector("#comparison-current-total").textContent =
    formatDisplayCents(comparison.currentTotalCents);
  document.querySelector("#comparison-previous-total").textContent =
    formatDisplayCents(comparison.previousTotalCents);

  const change = document.querySelector("#comparison-change");
  change.textContent = percentageLabel(comparison.changePercent, comparison.isNew);
  change.classList.toggle("increased", comparison.changeCents > 0);
  change.classList.toggle("decreased", comparison.changeCents < 0);
  document.querySelector("#comparison-change-caption").textContent = comparison.isNew
    ? `New spending: ${formatDisplayCents(comparison.changeCents)}`
    : `${comparison.changeCents > 0 ? "More" : comparison.changeCents < 0 ? "Less" : "No change"} by ${formatDisplayCents(Math.abs(comparison.changeCents))}`;

  const categories = comparison.categories;
  document.querySelector("#comparison-category-empty").hidden = categories.length > 0;
  for (const item of categories) {
    const row = document.createElement("article");
    row.className = `comparison-category ${item.trend}`;

    const description = document.createElement("div");
    description.className = "comparison-category-name";
    const name = document.createElement("strong");
    name.textContent = item.category;
    const amounts = document.createElement("small");
    amounts.textContent = `${formatDisplayCents(item.previousCents)} → ${formatDisplayCents(item.currentCents)}`;
    description.append(name, amounts);

    const changeLabel = document.createElement("span");
    changeLabel.className = `comparison-change-label ${item.trend}`;
    const changeValue = item.isNew ? "New" : `${Math.abs(item.changePercent)}%`;
    changeLabel.textContent = `${item.changeCents > 0 ? "↑" : "↓"} ${changeValue}`;
    row.append(description, changeLabel);
    categoryList.append(row);
  }

  const unusualExpenses = comparison.unusualExpenses;
  document.querySelector("#unusual-expense-empty").hidden = unusualExpenses.length > 0;
  for (const expense of unusualExpenses) {
    const item = document.createElement("article");
    item.className = "unusual-expense";

    const description = document.createElement("div");
    description.className = "unusual-expense-description";
    const title = document.createElement("strong");
    title.textContent = expense.description || expense.category;
    const detail = document.createElement("small");
    detail.textContent = `${expense.category} · ${formatDate(expense.date)} · ${expense.multiple}× category median`;
    description.append(title, detail);

    const amount = document.createElement("span");
    amount.className = "unusual-expense-amount";
    amount.textContent = formatDisplayCents(expense.amountCents);
    item.append(description, amount);
    unusualList.append(item);
  }
}

async function loadSpendingComparison() {
  const month = localDateValue().slice(0, 7);
  try {
    spendingComparison = await request(`/api/spending-comparison?month=${encodeURIComponent(month)}`);
    renderComparison();
  } catch (error) {
    spendingComparison = null;
    renderComparison();
    document.querySelector("#comparison-message").textContent =
      `Could not load spending comparison: ${error.message}`;
  }
}

function renderExpenseForecast() {
  const forecast = expenseForecast;
  const categoryList = document.querySelector("#forecast-category-list");
  categoryList.replaceChildren();
  document.querySelector("#forecast-message").textContent = expenseForecastError;
  document.querySelector("#forecast-period").textContent = comparisonMonthLabel(
    forecast?.month || localDateValue().slice(0, 7),
  );

  if (!forecast) {
    document.querySelector("#forecast-total").textContent = "—";
    document.querySelector("#forecast-actual").textContent = "—";
    document.querySelector("#forecast-savings").textContent = "—";
    document.querySelector("#forecast-method").textContent = expenseForecastError
      ? ""
      : "Loading your spending history…";
    document.querySelector("#forecast-empty").hidden = true;
    return;
  }

  const hasEstimate = forecast.method !== "insufficient-data";
  document.querySelector("#forecast-total").textContent = hasEstimate
    ? formatDisplayCents(forecast.projectedCents)
    : "—";
  document.querySelector("#forecast-actual").textContent = hasEstimate
    ? formatDisplayCents(forecast.actualCents)
    : "—";
  document.querySelector("#forecast-savings").textContent =
    forecast.potentialSavingsCents === null
      ? "—"
      : formatDisplayCents(forecast.potentialSavingsCents);
  document.querySelector("#forecast-total-caption").textContent =
    `${forecast.remainingDays} days remaining in ${comparisonMonthLabel(forecast.month)}`;
  document.querySelector("#forecast-days-caption").textContent =
    `Recorded through day ${forecast.elapsedDays} of ${forecast.daysInMonth}`;
  document.querySelector("#forecast-savings-caption").textContent = forecast.totalBudgetCents === null
    ? "Set monthly category budgets to estimate budget headroom."
    : forecast.method === "insufficient-data"
      ? "More spending history is needed for a savings estimate."
      : forecast.budgetOverageCents > 0
        ? `Forecast is ${formatDisplayCents(forecast.budgetOverageCents)} above your combined budgets.`
        : "Estimated budget remaining after projected spending.";

  document.querySelector("#forecast-method").textContent = forecast.method === "historical-average"
    ? `Estimate uses average daily spending from ${forecast.historicalMonths.length} recent tracked month${forecast.historicalMonths.length === 1 ? "" : "s"}, plus actual spending so far.`
    : forecast.method === "current-pace"
      ? "Limited history: the current month's daily spending pace is extended across the remaining days."
      : "There is not enough recorded spending to estimate this month's total yet.";
  document.querySelector("#forecast-note").textContent = forecast.method === "historical-average"
    ? `The estimate adds actual spending through day ${forecast.elapsedDays} to projected spending for the remaining ${forecast.remainingDays} days, using recent tracked history.`
    : forecast.method === "current-pace"
      ? `There are no recent tracked months to use as a baseline, so the estimate extends this month's daily pace across ${forecast.remainingDays} remaining days.`
      : "Record expenses to create a forecast. When history is available, the estimate uses recent daily spending rates.";
  document.querySelector("#forecast-empty").hidden = hasEstimate;
  if (!hasEstimate) return;

  for (const category of forecast.categories) {
    const item = document.createElement("article");
    item.className = "forecast-category";
    const heading = document.createElement("div");
    heading.className = "forecast-category-heading";
    const name = document.createElement("strong");
    name.textContent = category.category;
    const projected = document.createElement("span");
    projected.textContent = formatDisplayCents(category.projectedCents);
    heading.append(name, projected);

    const details = document.createElement("div");
    details.className = "forecast-category-details";
    const actual = document.createElement("span");
    actual.textContent = `Actual so far: ${formatDisplayCents(category.actualCents)}`;
    const budget = document.createElement("span");
    budget.textContent = category.budgetCents === null
      ? "No budget"
      : `Budget: ${formatDisplayCents(category.budgetCents)}`;
    details.append(actual, budget);

    const track = document.createElement("div");
    track.className = "forecast-category-track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.style.width = forecast.projectedCents > 0
      ? `${Math.min(100, (category.projectedCents / forecast.projectedCents) * 100)}%`
      : "0%";
    track.append(fill);
    item.append(heading, details, track);
    categoryList.append(item);
  }
}

async function loadExpenseForecast() {
  try {
    expenseForecast = await request("/api/expense-forecast");
    expenseForecastError = "";
  } catch (error) {
    expenseForecast = null;
    expenseForecastError = `Could not load expense forecast: ${error.message}`;
  }
  renderExpenseForecast();
}

function formatFinancialAssistantAnswer(result) {
  if (result.intent === "monthly-highest") {
    if (result.categories.length === 0) {
      return `There are no expenses recorded for ${comparisonMonthLabel(result.month)} yet.`;
    }
    const [topCategory, ...otherCategories] = result.categories;
    const share = Math.round((topCategory.amountCents / result.totalCents) * 100);
    const otherSpending = otherCategories.slice(0, 2)
      .map((category) => `${category.category}: ${formatDisplayCents(category.amountCents)}`)
      .join("; ");
    return `Most of your recorded ${comparisonMonthLabel(result.month)} spending went to ${topCategory.category}: ${formatDisplayCents(topCategory.amountCents)} (${share}% of ${formatDisplayCents(result.totalCents)} total).${otherSpending ? ` Next highest: ${otherSpending}.` : ""}`;
  }

  if (result.intent === "weekly-category") {
    const dateRange = `${formatDate(result.fromDate)}–${formatDate(result.toDate)}`;
    return result.expenseCount === 0
      ? `I found no recorded ${result.category} expenses for last week (${dateRange}).`
      : `You spent ${formatDisplayCents(result.amountCents)} on ${result.category} last week (${dateRange}), across ${result.expenseCount} expense${result.expenseCount === 1 ? "" : "s"}.`;
  }

  if (result.intent === "weekly-category-required") {
    return "Which category should I check? For example: “How much did I spend on food last week?”";
  }

  if (result.intent === "expense-reduction") {
    if (result.categories.length === 0) {
      return `There are no expenses recorded for ${comparisonMonthLabel(result.month)} yet. Add expenses and I can highlight the largest areas to review.`;
    }
    const categorySummary = result.categories
      .map((category) => `${category.category}: ${formatDisplayCents(category.amountCents)}`)
      .join("; ");
    const tips = result.categories.slice(0, 2)
      .map((category) => `${category.category}: ${financialAssistantTip(category.category)}`)
      .join(" ");
    return `Your largest recorded categories for ${comparisonMonthLabel(result.month)} are ${categorySummary}. To look for reductions, start by reviewing optional or recurring purchases. ${tips} Avoid cutting essential care, housing, or safety costs.`;
  }

  return "I can answer questions about your largest spending category this month, a category's spending last week, or areas to review for possible reductions. Try one of the suggested questions.";
}

function financialAssistantTip(category) {
  const tips = {
    entertainment: "review subscriptions and consider a limit for discretionary activities.",
    food: "plan meals and review repeated takeout, delivery, or coffee purchases.",
    health: "check for duplicate or optional purchases, but do not skip necessary care.",
    housing: "review optional home services or recurring fees while protecting essential housing.",
    other: "review and recategorize transactions to make repeat costs easier to spot.",
    shopping: "use a planned list and consider delaying non-urgent purchases.",
    transport: "combine errands and compare lower-cost travel options that fit your routine.",
    utilities: "check usage and recurring service plans for options you no longer need.",
  };
  return tips[category.toLocaleLowerCase()] ||
    "review repeat and non-essential purchases in this category.";
}

function appendAssistantTurn(question) {
  const userTurn = document.createElement("article");
  userTurn.className = "assistant-turn user";
  const questionText = document.createElement("p");
  questionText.textContent = question;
  userTurn.append(questionText);

  const answerTurn = document.createElement("article");
  answerTurn.className = "assistant-turn assistant-reply";
  const answerText = document.createElement("p");
  answerText.textContent = "Checking your local spending data…";
  answerTurn.append(answerText);
  assistantConversation.append(userTurn, answerTurn);
  assistantConversation.scrollTop = assistantConversation.scrollHeight;
  return { answerTurn, answerText };
}

async function loadFinancialAssistantStatus() {
  try {
    const status = await request("/api/financial-assistant/status");
    assistantUseGemini.disabled = !status.geminiAvailable;
    document.querySelector("#assistant-provider-badge").textContent = status.geminiAvailable
      ? "✦ Gemini, optional"
      : "✦ Local assistant";
    if (!status.geminiAvailable) {
      assistantPrivacy.textContent =
        "Gemini is not configured. Local answers remain available; configure GEMINI_API_KEY on the server to enable opt-in Gemini responses.";
    }
  } catch (error) {
    assistantUseGemini.disabled = true;
    assistantPrivacy.textContent =
      `Could not check Gemini availability: ${error.message} Local answers remain available.`;
  }
}

async function askFinancialAssistant(question) {
  const trimmedQuestion = question.trim();
  if (!trimmedQuestion || assistantSubmitButton.disabled) return;
  const useGemini = assistantUseGemini.checked;

  const { answerTurn, answerText } = appendAssistantTurn(trimmedQuestion);
  assistantQuestionInput.value = "";
  assistantSubmitButton.disabled = true;
  for (const prompt of document.querySelectorAll(".assistant-prompt")) prompt.disabled = true;
  assistantStatus.textContent = useGemini
    ? "Sending your summarized data to Gemini…"
    : "Checking your local spending data…";

  try {
    const result = await request("/api/financial-assistant", {
      method: "POST",
      body: JSON.stringify({ question: trimmedQuestion, useGemini }),
    });
    answerText.textContent = result.provider === "gemini"
      ? result.answer
      : formatFinancialAssistantAnswer(result);
  } catch (error) {
    answerTurn.classList.add("error");
    answerText.textContent = `I couldn't answer that: ${error.message}`;
  } finally {
    assistantSubmitButton.disabled = false;
    for (const prompt of document.querySelectorAll(".assistant-prompt")) prompt.disabled = false;
    assistantStatus.textContent = "";
    assistantConversation.scrollTop = assistantConversation.scrollHeight;
    assistantQuestionInput.focus();
  }
}

function selectedCalendarMonth() {
  return calendarMonthInput.value || localDateValue().slice(0, 7);
}

function renderExpenseCalendar() {
  const calendarGrid = document.querySelector("#calendar-grid");
  const dayExpenseList = document.querySelector("#calendar-day-expenses");
  const patternList = document.querySelector("#recurring-pattern-list");
  calendarGrid.replaceChildren();
  dayExpenseList.replaceChildren();
  patternList.replaceChildren();
  document.querySelector("#calendar-day-empty").hidden = true;
  document.querySelector("#recurring-pattern-empty").hidden = true;
  document.querySelector("#calendar-message").textContent = "";

  if (!expenseCalendar) {
    document.querySelector("#calendar-total").textContent = "—";
    document.querySelector("#calendar-high-count").textContent = "—";
    document.querySelector("#calendar-average").textContent = "—";
    document.querySelector("#calendar-selected-date").textContent = "Choose a day";
    document.querySelector("#calendar-selected-total").textContent = "—";
    document.querySelector("#calendar-selected-count").textContent = "";
    return;
  }

  const calendar = expenseCalendar;
  const monthLabel = comparisonMonthLabel(calendar.month);
  document.querySelector("#calendar-total").textContent = formatDisplayCents(calendar.totalCents);
  document.querySelector("#calendar-expense-count").textContent =
    `${calendar.expenseCount} ${calendar.expenseCount === 1 ? "expense" : "expenses"} in ${monthLabel}`;
  document.querySelector("#calendar-high-count").textContent = String(calendar.highSpendingDayCount);
  document.querySelector("#calendar-high-threshold").textContent = calendar.totalCents > 0
    ? `At least ${formatDisplayCents(calendar.highSpendingThresholdCents)} (1.5× daily average)`
    : "No recorded spending this month";
  document.querySelector("#calendar-average").textContent = formatDisplayCents(calendar.dailyAverageCents);

  const [year, month] = calendar.month.split("-").map(Number);
  const firstDayOffset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  for (let index = 0; index < firstDayOffset; index += 1) {
    const spacer = document.createElement("span");
    spacer.className = "calendar-day-spacer";
    spacer.setAttribute("aria-hidden", "true");
    calendarGrid.append(spacer);
  }

  for (const day of calendar.days) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    if (day.expenseCount > 0) button.classList.add("has-expenses");
    if (day.highSpending) button.classList.add("high-spending");
    if (day.date === selectedCalendarDate) button.classList.add("selected");
    button.setAttribute("aria-pressed", String(day.date === selectedCalendarDate));
    button.setAttribute(
      "aria-label",
      `${formatDate(day.date)}: ${formatDisplayCents(day.totalCents)}${day.highSpending ? ", high-spending day" : ""}`,
    );

    const number = document.createElement("strong");
    number.className = "calendar-day-number";
    number.textContent = String(Number(day.date.slice(-2)));
    const amount = document.createElement("span");
    amount.className = "calendar-day-total";
    amount.textContent = formatDisplayCents(day.totalCents);
    const activity = document.createElement("small");
    activity.className = "calendar-day-activity";
    activity.textContent = day.highSpending
      ? "High spend"
      : day.expenseCount
        ? `${day.expenseCount} ${day.expenseCount === 1 ? "entry" : "entries"}`
        : "";
    button.append(number, amount, activity);
    button.addEventListener("click", () => {
      selectedCalendarDate = day.date;
      renderExpenseCalendar();
      const selectedDayCard = document.querySelector(".calendar-day-card");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        selectedDayCard.animate(
          [
            { opacity: 0, transform: "translateY(8px) scale(0.985)" },
            { opacity: 1, transform: "translateY(0) scale(1)" },
          ],
          { duration: 250, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
        );
      }
    });
    calendarGrid.append(button);
  }

  const selectedDay = calendar.days.find((day) => day.date === selectedCalendarDate) || calendar.days[0];
  if (selectedDay) {
    selectedCalendarDate = selectedDay.date;
    document.querySelector("#calendar-selected-date").textContent = formatDate(selectedDay.date);
    document.querySelector("#calendar-selected-total").textContent = formatDisplayCents(selectedDay.totalCents);
    document.querySelector("#calendar-selected-count").textContent =
      `${selectedDay.expenseCount} ${selectedDay.expenseCount === 1 ? "expense" : "expenses"} recorded`;
    const selectedExpenses = expenses
      .filter((expense) => expense.date === selectedDay.date)
      .sort((first, second) => second.amount - first.amount);
    document.querySelector("#calendar-day-empty").hidden = selectedExpenses.length > 0;
    for (const expense of selectedExpenses) {
      const item = document.createElement("article");
      item.className = "calendar-expense";
      const description = document.createElement("div");
      description.className = "calendar-expense-description";
      const title = document.createElement("strong");
      title.textContent = expense.description || expense.category;
      const category = document.createElement("small");
      category.textContent = expense.category;
      description.append(title, category);
      const amount = document.createElement("span");
      amount.textContent = formatDisplayCents(Math.round(expense.amount * 100));
      item.append(description, amount);
      dayExpenseList.append(item);
    }
  }

  const patterns = calendar.recurringPatterns;
  document.querySelector("#recurring-pattern-empty").hidden = patterns.length > 0;
  for (const pattern of patterns) {
    const item = document.createElement("article");
    item.className = "recurring-pattern";
    const description = document.createElement("div");
    description.className = "recurring-pattern-description";
    const title = document.createElement("strong");
    title.textContent = pattern.description;
    const detail = document.createElement("small");
    detail.textContent = `${pattern.category} · ${pattern.cadence} · ${pattern.occurrenceCount} occurrences`;
    description.append(title, detail);
    const amount = document.createElement("span");
    amount.className = "recurring-pattern-amount";
    amount.textContent = `~${formatDisplayCents(pattern.averageAmountCents)} each`;
    const dates = document.createElement("small");
    dates.className = "recurring-pattern-dates";
    dates.textContent = `${formatDate(pattern.firstDate)} – ${formatDate(pattern.lastDate)}`;
    item.append(description, amount, dates);
    patternList.append(item);
  }
}

async function loadExpenseCalendar() {
  const month = selectedCalendarMonth();
  try {
    const result = await request(`/api/expense-calendar?month=${encodeURIComponent(month)}`);
    if (month !== selectedCalendarMonth()) return;
    expenseCalendar = result;
    renderExpenseCalendar();
  } catch (error) {
    if (month !== selectedCalendarMonth()) return;
    expenseCalendar = null;
    renderExpenseCalendar();
    document.querySelector("#calendar-message").textContent =
      `Could not load expense calendar: ${error.message}`;
  }
}

function updateBudgetConversionPreview() {
  const amount = Number(budgetAmountInput.value);
  const preview = document.querySelector("#budget-conversion-preview");
  if (!Number.isFinite(amount) || amount <= 0) {
    preview.textContent = "";
    return;
  }
  const rate = exchangeRates.rates[currency];
  if (!rate) {
    preview.textContent = "Exchange rate unavailable.";
    return;
  }
  const amountInr = Math.round((amount / rate) * 100) / 100;
  preview.textContent = `≈ ${formatInCurrency(amountInr, "INR")} budget stored in INR`;
}

function renderBudgetCategories() {
  const categories = [...new Set([
    ...DEFAULT_CATEGORIES,
    ...expenses.map((expense) => expense.category),
    ...budgets.map((budget) => budget.category),
  ])].sort((first, second) => first.localeCompare(second));
  const options = document.querySelector("#budget-category-options");
  options.replaceChildren(...categories.map((category) => new Option(category, category)));
}

function renderBudgetAlerts() {
  const alerts = document.querySelector("#budget-alerts");
  const month = selectedBudgetMonth();
  const activeAlerts = budgets.flatMap((budget) => {
    const budgetCents = Math.round(budget.amount * 100);
    const spentCents = categoryMonthSpendCents(budget.category, month);
    const utilization = spentCents / budgetCents;
    if (utilization < 0.75) return [];

    if (utilization >= 1) {
      return [{
        level: "critical",
        message: utilization > 1
          ? `${budget.category} has passed 100% and is over budget by ${formatDisplayCents(spentCents - budgetCents)}.`
          : `${budget.category} has reached 100% of its monthly budget.`,
      }];
    }
    if (utilization >= 0.9) {
      return [{ level: "high", message: `${budget.category} has used ${Math.floor(utilization * 100)}% of its monthly budget.` }];
    }
    return [{ level: "caution", message: `${budget.category} has used ${Math.floor(utilization * 100)}% of its monthly budget.` }];
  });

  alerts.replaceChildren(...activeAlerts.map((alert) => {
    const item = document.createElement("p");
    item.className = `budget-alert ${alert.level}`;
    item.textContent = alert.message;
    return item;
  }));
  alerts.hidden = activeAlerts.length === 0;
}

function renderBudgets() {
  const month = selectedBudgetMonth();
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" })
    .format(new Date(`${month}-01T00:00:00`));
  renderBudgetCategories();

  const totalBudgetCents = budgets.reduce((sum, budget) => sum + Math.round(budget.amount * 100), 0);
  const totalSpendCents = monthExpenses(month)
    .reduce((sum, expense) => sum + Math.round(expense.amount * 100), 0);
  const remainingCents = totalBudgetCents - totalSpendCents;
  document.querySelector("#budget-total").textContent = formatDisplayCents(totalBudgetCents);
  document.querySelector("#budget-spent").textContent = formatDisplayCents(totalSpendCents);
  document.querySelector("#budget-spent-caption").textContent = `All recorded expenses in ${monthLabel}`;
  document.querySelector("#budget-remaining").textContent = formatDisplayCents(remainingCents);
  document.querySelector("#budget-remaining").classList.toggle("over-budget", remainingCents < 0);
  document.querySelector("#budget-remaining-caption").textContent = remainingCents < 0
    ? `Spending is above your combined budgets for ${monthLabel}`
    : `Combined budgets minus all spending for ${monthLabel}`;

  renderBudgetAlerts();
  const budgetList = document.querySelector("#budget-list");
  budgetList.replaceChildren();
  budgetList.hidden = budgets.length === 0;
  document.querySelector("#budget-empty").hidden = budgets.length > 0;

  for (const budget of budgets) {
    const spentCents = categoryMonthSpendCents(budget.category, month);
    const budgetCents = Math.round(budget.amount * 100);
    const utilization = spentCents / budgetCents;
    const percent = Math.floor(utilization * 100);
    const level = utilization >= 1 ? "critical" : utilization >= 0.9 ? "high" : utilization >= 0.75 ? "caution" : "steady";
    const row = document.createElement("article");
    row.className = "budget-item";

    const heading = document.createElement("div");
    heading.className = "budget-item-heading";
    const category = document.createElement("strong");
    category.textContent = budget.category;
    const utilizationLabel = document.createElement("span");
    utilizationLabel.className = `budget-utilization ${level}`;
    utilizationLabel.textContent = `${percent}%`;
    heading.append(category, utilizationLabel);

    const progress = document.createElement("div");
    progress.className = "budget-progress";
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", `${budget.category} budget utilization`);
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", "100");
    progress.setAttribute("aria-valuenow", String(Math.min(100, Math.max(0, Math.round(utilization * 100)))));
    const fill = document.createElement("span");
    fill.className = `budget-progress-fill ${level}`;
    fill.style.width = `${Math.min(100, Math.max(0, utilization * 100))}%`;
    progress.append(fill);

    const details = document.createElement("div");
    details.className = "budget-item-details";
    const spendLabel = document.createElement("span");
    spendLabel.textContent = `${formatDisplayCents(spentCents)} spent of ${formatDisplayCents(budgetCents)}`;
    const remaining = document.createElement("span");
    remaining.textContent = `${formatDisplayCents(budgetCents - spentCents)} left`;
    details.append(spendLabel, remaining);

    const actions = document.createElement("div");
    actions.className = "budget-item-actions";
    const edit = document.createElement("button");
    edit.className = "row-action";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit ${budget.category} budget`);
    edit.addEventListener("click", () => startBudgetEditing(budget));
    const remove = document.createElement("button");
    remove.className = "row-action delete";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${budget.category} budget`);
    remove.addEventListener("click", () => deleteBudget(budget));
    actions.append(edit, remove);

    row.append(heading, progress, details, actions);
    budgetList.append(row);
  }
}

function showSavingsGoalMessage(message, isError = false) {
  const messageElement = document.querySelector("#savings-goals-message");
  messageElement.textContent = message;
  messageElement.classList.toggle("error", isError);
}

function renderSavingsGoals() {
  const goalList = document.querySelector("#savings-goal-list");
  goalList.replaceChildren();
  goalList.hidden = savingsGoals.length === 0;
  document.querySelector("#savings-goals-empty").hidden = savingsGoals.length > 0;

  for (const goal of savingsGoals) {
    const targetCents = Math.round(goal.targetAmount * 100);
    const savedCents = Math.round(goal.savedAmount * 100);
    const percent = Math.floor((savedCents / targetCents) * 100);
    const schedule = goal.plan;
    const card = document.createElement("article");
    card.className = `savings-goal-card ${schedule.status}`;

    const heading = document.createElement("div");
    heading.className = "savings-goal-card-heading";
    const name = document.createElement("strong");
    name.textContent = goal.name;
    const status = document.createElement("span");
    status.className = `savings-goal-status ${schedule.status}`;
    status.textContent = schedule.status === "reached"
      ? "Goal reached"
      : schedule.status === "overdue"
        ? "Past deadline"
        : `${percent}% saved`;
    heading.append(name, status);

    const progress = document.createElement("div");
    progress.className = "savings-goal-progress";
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", `${goal.name} savings progress`);
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", "100");
    progress.setAttribute("aria-valuenow", String(Math.min(100, percent)));
    const fill = document.createElement("span");
    fill.className = "savings-goal-progress-fill";
    fill.style.width = `${Math.min(100, (savedCents / targetCents) * 100)}%`;
    progress.append(fill);

    const amountDetails = document.createElement("div");
    amountDetails.className = "savings-goal-amount-details";
    const savedLabel = document.createElement("span");
    savedLabel.textContent = `${formatDisplayCents(savedCents)} saved of ${formatDisplayCents(targetCents)}`;
    const remainingLabel = document.createElement("span");
    remainingLabel.textContent = `${formatDisplayCents(targetCents - savedCents)} to go`;
    amountDetails.append(savedLabel, remainingLabel);

    const plan = document.createElement("div");
    plan.className = "savings-goal-plan";
    const deadline = document.createElement("span");
    deadline.textContent = `Deadline: ${formatDate(goal.deadline)}`;
    const monthly = document.createElement("strong");
    monthly.textContent = schedule.status === "reached"
      ? `Monthly saving needed: ${formatDisplayCents(0)}`
      : schedule.status === "overdue"
        ? "Deadline has passed"
        : `Save ${formatDisplayCents(schedule.monthlyCents)} / month · ${schedule.monthsRemaining} ${schedule.monthsRemaining === 1 ? "month" : "months"} left`;
    plan.append(deadline, monthly);

    const actions = document.createElement("div");
    actions.className = "savings-goal-actions";
    const edit = document.createElement("button");
    edit.className = "row-action";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit ${goal.name} savings goal`);
    edit.addEventListener("click", () => startSavingsGoalEditing(goal));
    const remove = document.createElement("button");
    remove.className = "row-action delete";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${goal.name} savings goal`);
    remove.addEventListener("click", () => deleteSavingsGoal(goal));
    actions.append(edit, remove);

    card.append(heading, progress, amountDetails, plan, actions);
    goalList.append(card);
  }
}

function showSavingsGoalFormMessage(message, isError = false) {
  const messageElement = document.querySelector("#savings-goal-form-message");
  messageElement.textContent = message;
  messageElement.classList.toggle("error", isError);
}

async function loadSavingsGoals() {
  try {
    savingsGoals = await request("/api/savings-goals");
    renderSavingsGoals();
    showSavingsGoalMessage("");
  } catch (error) {
    savingsGoals = [];
    renderSavingsGoals();
    showSavingsGoalMessage(`Could not load savings goals: ${error.message}`, true);
  }
}

function resetSavingsGoalForm() {
  editingSavingsGoalId = null;
  savingsGoalForm.reset();
  document.querySelector("#savings-goal-form-title").textContent = "Create a savings goal";
  savingsGoalSubmitButton.innerHTML = 'Save goal <span aria-hidden="true">→</span>';
  savingsGoalCancelButton.hidden = true;
  showSavingsGoalFormMessage("");
}

function startSavingsGoalEditing(goal) {
  editingSavingsGoalId = goal.id;
  savingsGoalNameInput.value = goal.name;
  savingsGoalTargetInput.value = convertFromInr(goal.targetAmount).toFixed(2);
  savingsGoalSavedInput.value = convertFromInr(goal.savedAmount).toFixed(2);
  savingsGoalDeadlineInput.value = goal.deadline;
  document.querySelector("#savings-goal-form-title").textContent = `Update ${goal.name}`;
  savingsGoalSubmitButton.textContent = "Save progress";
  savingsGoalCancelButton.hidden = false;
  showSavingsGoalFormMessage("");
  savingsGoalForm.scrollIntoView({ behavior: "smooth", block: "center" });
  savingsGoalSavedInput.focus({ preventScroll: true });
}

async function deleteSavingsGoal(goal) {
  if (!window.confirm(`Delete the "${goal.name}" savings goal? This cannot be undone.`)) return;
  try {
    await request(`/api/savings-goals/${encodeURIComponent(goal.id)}`, { method: "DELETE" });
    savingsGoals = savingsGoals.filter((item) => item.id !== goal.id);
    if (editingSavingsGoalId === goal.id) resetSavingsGoalForm();
    renderSavingsGoals();
    showSavingsGoalMessage("Savings goal deleted.");
  } catch (error) {
    showSavingsGoalMessage(error.message, true);
  }
}

function showRecurringExpenseMessage(message, isError = false) {
  const element = document.querySelector("#recurring-expenses-message");
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function showRecurringExpenseFormMessage(message, isError = false) {
  const element = document.querySelector("#recurring-expense-form-message");
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function renderRecurringExpenses() {
  const list = document.querySelector("#recurring-expense-list");
  list.replaceChildren();
  list.hidden = recurringExpenses.length === 0;
  document.querySelector("#recurring-expenses-empty").hidden = recurringExpenses.length > 0;

  for (const schedule of recurringExpenses) {
    const card = document.createElement("article");
    card.className = `recurring-expense-card ${schedule.active ? "" : "paused"}`;
    const heading = document.createElement("div");
    heading.className = "recurring-expense-card-heading";
    const title = document.createElement("strong");
    title.textContent = schedule.description || schedule.category;
    const status = document.createElement("span");
    status.className = `recurring-expense-status ${schedule.active ? "active" : "paused"}`;
    status.textContent = schedule.active ? "Active" : "Paused";
    heading.append(title, status);

    const details = document.createElement("div");
    details.className = "recurring-expense-details";
    const amount = document.createElement("strong");
    amount.textContent = formatAmount(convertFromInr(schedule.amount));
    const cadence = document.createElement("span");
    cadence.textContent = `${schedule.category} · ${schedule.frequency === "weekly" ? "Weekly" : "Monthly"}`;
    const next = document.createElement("span");
    next.textContent = `Next: ${formatDate(schedule.nextDate)}${schedule.endDate ? ` · Until ${formatDate(schedule.endDate)}` : ""}`;
    details.append(amount, cadence, next);

    const actions = document.createElement("div");
    actions.className = "recurring-expense-actions";
    const toggle = document.createElement("button");
    toggle.className = "row-action";
    toggle.type = "button";
    toggle.textContent = schedule.active ? "Pause" : "Resume";
    toggle.addEventListener("click", () => toggleRecurringExpense(schedule));
    const edit = document.createElement("button");
    edit.className = "row-action";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => startRecurringExpenseEditing(schedule));
    const remove = document.createElement("button");
    remove.className = "row-action delete";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteRecurringExpense(schedule));
    actions.append(toggle, edit, remove);
    card.append(heading, details, actions);
    list.append(card);
  }
}

async function loadRecurringExpenses() {
  try {
    recurringExpenses = await request("/api/recurring-expenses");
    renderRecurringExpenses();
    showRecurringExpenseMessage("");
  } catch (error) {
    recurringExpenses = [];
    renderRecurringExpenses();
    showRecurringExpenseMessage(`Could not load recurring expenses: ${error.message}`, true);
  }
}

function showDebtMessage(message, isError = false) {
  const element = document.querySelector("#debts-message");
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function showDebtFormMessage(message, isError = false) {
  const element = document.querySelector("#debt-form-message");
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function renderDebts() {
  const owedToMe = debts.filter((debt) => debt.direction === "they-owe-me" && debt.status !== "settled");
  const iOwe = debts.filter((debt) => debt.direction === "i-owe-them" && debt.status !== "settled");
  const settled = debts.filter((debt) => debt.status === "settled");
  const totalRemaining = (records) => records
    .reduce((sum, debt) => sum + Math.round(debt.remainingAmount * 100), 0);
  const peopleCount = (records) => new Set(records.map((debt) => debt.personName.toLocaleLowerCase())).size;
  const countLabel = (records) =>
    `${peopleCount(records)} ${peopleCount(records) === 1 ? "person" : "people"} · ${records.length} ${records.length === 1 ? "record" : "records"}`;

  document.querySelector("#debt-owed-total").textContent =
    formatDisplayCents(totalRemaining(owedToMe));
  document.querySelector("#debt-i-owe-total").textContent =
    formatDisplayCents(totalRemaining(iOwe));
  document.querySelector("#debt-owed-count").textContent = countLabel(owedToMe);
  document.querySelector("#debt-i-owe-count").textContent = countLabel(iOwe);
  document.querySelector("#debt-settled-count").textContent = String(settled.length);

  renderDebtList("debts-owed", owedToMe);
  renderDebtList("debts-you-owe", iOwe);
  renderDebtList("debts-settled", settled);
}

function renderDebtList(idPrefix, records) {
  const list = document.querySelector(`#${idPrefix}-list`);
  list.replaceChildren();
  document.querySelector(`#${idPrefix}-empty`).hidden = records.length > 0;
  for (const debt of records) {
    list.append(createDebtCard(debt));
  }
}

function createDebtCard(debt) {
  const card = document.createElement("article");
  card.className = "debt-card";

  const heading = document.createElement("div");
  heading.className = "debt-card-heading";
  const person = document.createElement("strong");
  person.textContent = debt.personName;
  const status = document.createElement("span");
  status.className = `debt-status ${debt.status}`;
  status.textContent = debt.status === "settled"
    ? "Fully paid"
    : debt.status === "partially-paid" ? "Partially paid" : "Unpaid";
  heading.append(person, status);

  const reason = document.createElement("p");
  reason.className = "debt-card-reason";
  reason.textContent = debt.description || "Personal debt";
  const date = document.createElement("small");
  date.className = "debt-card-date";
  date.textContent = `Recorded ${formatDate(debt.date)}`;

  const balance = document.createElement("div");
  balance.className = "debt-balance";
  for (const [label, value, className] of [
    ["Original", debt.amount, ""],
    ["Paid", debt.paidAmount, ""],
    ["Remaining", debt.remainingAmount, "remaining"],
  ]) {
    const item = document.createElement("div");
    const itemLabel = document.createElement("span");
    itemLabel.textContent = label;
    const itemAmount = document.createElement("strong");
    itemAmount.className = className;
    itemAmount.textContent = formatAmount(convertFromInr(value));
    item.append(itemLabel, itemAmount);
    balance.append(item);
  }

  card.append(heading, reason, date, balance);
  if (debt.payments.length) {
    const history = document.createElement("details");
    history.className = "debt-payment-history";
    const summary = document.createElement("summary");
    summary.textContent = `Payment history · ${debt.payments.length}`;
    const payments = document.createElement("ul");
    for (const payment of debt.payments) {
      const item = document.createElement("li");
      item.textContent = `${formatDate(payment.date)} · ${formatAmount(convertFromInr(payment.amount))}`;
      payments.append(item);
    }
    history.append(summary, payments);
    card.append(history);
  }

  const actions = document.createElement("div");
  actions.className = "debt-card-actions";
  if (debt.status !== "settled") {
    const addPayment = document.createElement("button");
    addPayment.className = "row-action";
    addPayment.type = "button";
    addPayment.textContent = payingDebtId === debt.id ? "Cancel payment" : "Record payment";
    addPayment.addEventListener("click", () => {
      payingDebtId = payingDebtId === debt.id ? null : debt.id;
      renderDebts();
    });
    actions.append(addPayment);
  }
  const remove = document.createElement("button");
  remove.className = "row-action delete";
  remove.type = "button";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => deleteDebt(debt));
  actions.append(remove);
  card.append(actions);

  if (payingDebtId === debt.id) {
    card.append(createDebtPaymentForm(debt));
  }
  return card;
}

function createDebtPaymentForm(debt) {
  const form = document.createElement("form");
  form.className = "debt-payment-form";
  const amountId = `debt-payment-amount-${debt.id}`;
  const amountLabel = document.createElement("label");
  amountLabel.className = "field-label";
  amountLabel.htmlFor = amountId;
  amountLabel.textContent = "Payment amount";
  const amountWrap = document.createElement("div");
  amountWrap.className = "amount-input-wrap";
  const currencySymbol = document.createElement("span");
  currencySymbol.className = "debt-payment-currency-symbol";
  currencySymbol.textContent = CURRENCY_SYMBOLS[currency];
  const amount = document.createElement("input");
  amount.id = amountId;
  amount.className = "debt-payment-amount";
  amount.type = "number";
  amount.min = "0.01";
  amount.max = convertFromInr(debt.remainingAmount).toFixed(2);
  amount.step = "0.01";
  amount.placeholder = "0.00";
  amount.required = true;
  amountWrap.append(currencySymbol, amount);

  const dateId = `debt-payment-date-${debt.id}`;
  const dateLabel = document.createElement("label");
  dateLabel.className = "field-label";
  dateLabel.htmlFor = dateId;
  dateLabel.textContent = "Payment date";
  const date = document.createElement("input");
  date.id = dateId;
  date.type = "date";
  date.min = debt.date;
  date.value = localDateValue() < debt.date ? debt.date : localDateValue();
  date.required = true;

  const message = document.createElement("p");
  message.className = "form-message";
  message.setAttribute("role", "status");
  const actions = document.createElement("div");
  actions.className = "form-actions";
  const submit = document.createElement("button");
  submit.className = "primary-button";
  submit.type = "submit";
  submit.textContent = "Save payment";
  actions.append(submit);
  form.append(amountLabel, amountWrap, dateLabel, date, actions, message);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const saved = await request(`/api/debts/${encodeURIComponent(debt.id)}/payments`, {
        method: "POST",
        body: JSON.stringify({ amount: Number(amount.value), currency, date: date.value }),
      });
      debts = debts.map((item) => item.id === saved.id ? saved : item);
      payingDebtId = null;
      renderDebts();
      showDebtMessage(
        saved.status === "settled"
          ? `${saved.personName}'s record is fully paid.`
          : `Payment recorded for ${saved.personName}.`,
      );
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error");
    } finally {
      submit.disabled = false;
    }
  });
  return form;
}

async function loadDebts() {
  try {
    debts = await request("/api/debts");
    renderDebts();
    showDebtMessage("");
  } catch (error) {
    debts = [];
    renderDebts();
    showDebtMessage(`Could not load debt records: ${error.message}`, true);
  }
}

async function deleteDebt(debt) {
  if (!window.confirm(`Delete ${debt.personName}'s debt record and all its payment history?`)) return;
  try {
    await request(`/api/debts/${encodeURIComponent(debt.id)}`, { method: "DELETE" });
    debts = debts.filter((item) => item.id !== debt.id);
    if (payingDebtId === debt.id) payingDebtId = null;
    renderDebts();
    showDebtMessage(`${debt.personName}'s debt record was deleted.`);
  } catch (error) {
    showDebtMessage(error.message, true);
  }
}

function resetDebtForm() {
  debtForm.reset();
  debtDateInput.value = localDateValue();
  showDebtFormMessage("");
}

function resetRecurringExpenseForm() {
  editingRecurringExpenseId = null;
  recurringExpenseForm.reset();
  recurringExpenseStartInput.value = localDateValue();
  document.querySelector("#recurring-expense-form-title").textContent = "Add a recurring expense";
  recurringExpenseSubmitButton.innerHTML = 'Save schedule <span aria-hidden="true">→</span>';
  recurringExpenseCancelButton.hidden = true;
  showRecurringExpenseFormMessage("");
}

function startRecurringExpenseEditing(schedule) {
  editingRecurringExpenseId = schedule.id;
  recurringExpenseDescriptionInput.value = schedule.description;
  recurringExpenseCategoryInput.value = schedule.category;
  recurringExpenseAmountInput.value = convertFromInr(schedule.amount).toFixed(2);
  recurringExpenseFrequencyInput.value = schedule.frequency;
  recurringExpenseTypeInput.value = schedule.expenseType || "";
  recurringExpenseStartInput.value = schedule.startDate;
  recurringExpenseEndInput.value = schedule.endDate || "";
  document.querySelector("#recurring-expense-form-title").textContent = `Edit ${schedule.description || schedule.category}`;
  recurringExpenseSubmitButton.textContent = "Save changes";
  recurringExpenseCancelButton.hidden = false;
  showRecurringExpenseFormMessage("");
  recurringExpenseForm.scrollIntoView({ behavior: "smooth", block: "center" });
  recurringExpenseDescriptionInput.focus({ preventScroll: true });
}

async function toggleRecurringExpense(schedule) {
  try {
    const saved = await request(`/api/recurring-expenses/${encodeURIComponent(schedule.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ active: !schedule.active }),
    });
    recurringExpenses = recurringExpenses.map((item) => item.id === saved.id ? saved : item);
    renderRecurringExpenses();
    showRecurringExpenseMessage(saved.active ? "Recurring expense resumed." : "Recurring expense paused.");
  } catch (error) {
    showRecurringExpenseMessage(error.message, true);
  }
}

async function deleteRecurringExpense(schedule) {
  if (!window.confirm(`Delete the "${schedule.description || schedule.category}" recurring expense?`)) return;
  try {
    await request(`/api/recurring-expenses/${encodeURIComponent(schedule.id)}`, { method: "DELETE" });
    recurringExpenses = recurringExpenses.filter((item) => item.id !== schedule.id);
    if (editingRecurringExpenseId === schedule.id) resetRecurringExpenseForm();
    renderRecurringExpenses();
    showRecurringExpenseMessage("Recurring expense deleted.");
  } catch (error) {
    showRecurringExpenseMessage(error.message, true);
  }
}

async function loadBudgets() {
  const month = selectedBudgetMonth();
  try {
    const result = await request(`/api/budgets?month=${encodeURIComponent(month)}`);
    if (month !== selectedBudgetMonth()) return;
    budgets = result;
    showBudgetMessage("");
    renderBudgets();
  } catch (error) {
    if (month === selectedBudgetMonth()) {
      budgets = [];
      renderBudgets();
      showBudgetMessage(`Could not load budgets: ${error.message}`, true);
    }
  }
}

function resetBudgetForm() {
  editingBudgetCategory = null;
  budgetForm.reset();
  budgetCategoryInput.disabled = false;
  document.querySelector("#budget-form-title").textContent = "Set a category budget";
  budgetSubmitButton.innerHTML = 'Save budget <span aria-hidden="true">→</span>';
  budgetCancelButton.hidden = true;
  showBudgetMessage("");
  updateBudgetConversionPreview();
}

function startBudgetEditing(budget) {
  editingBudgetCategory = budget.category;
  budgetCategoryInput.value = budget.category;
  budgetCategoryInput.disabled = true;
  budgetAmountInput.value = convertFromInr(budget.amount).toFixed(2);
  document.querySelector("#budget-form-title").textContent = `Edit ${budget.category} budget`;
  budgetSubmitButton.textContent = "Save changes";
  budgetCancelButton.hidden = false;
  showBudgetMessage("");
  updateBudgetConversionPreview();
  budgetForm.scrollIntoView({ behavior: "smooth", block: "center" });
  budgetAmountInput.focus({ preventScroll: true });
}

async function deleteBudget(budget) {
  const month = selectedBudgetMonth();
  if (!window.confirm(`Delete the ${budget.category} budget for ${month}?`)) return;
  try {
    await request(
      `/api/budgets?month=${encodeURIComponent(month)}&category=${encodeURIComponent(budget.category)}`,
      { method: "DELETE" },
    );
    budgets = budgets.filter((item) => item.category.toLocaleLowerCase() !== budget.category.toLocaleLowerCase());
    if (editingBudgetCategory?.toLocaleLowerCase() === budget.category.toLocaleLowerCase()) {
      resetBudgetForm();
    }
    renderBudgets();
    showBudgetMessage("Budget deleted.");
    await loadExpenseForecast();
  } catch (error) {
    showBudgetMessage(error.message, true);
  }
}

async function deleteExpense(expense) {
  const label = expense.description || expense.category;
  if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
  try {
    await request(`/api/expenses/${encodeURIComponent(expense.id)}`, { method: "DELETE" });
    expenses = expenses.filter((item) => item.id !== expense.id);
    if (editingId === expense.id) resetForm();
    render();
    await loadSpendingComparison();
    await loadExpenseCalendar();
    await loadExpenseForecast();
  } catch (error) {
    showMessage(error.message, true);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("");
  submitButton.disabled = true;
  const payload = {
    amount: Number(amountInput.value),
    currency,
    category: categoryInput.value,
    date: dateInput.value,
    description: descriptionInput.value,
    notes: notesInput.value,
    expenseType: expenseTypeInput.value || null,
  };
  try {
    const saved = await request(
      editingId ? `/api/expenses/${encodeURIComponent(editingId)}` : "/api/expenses",
      {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      },
    );
    const expenseTypeSaved = saved.expenseType === payload.expenseType;
    if (editingId) {
      expenses = expenses.map((expense) => expense.id === editingId ? saved : expense);
    } else {
      expenses.push(saved);
    }
    resetForm();
    render();
    await loadSpendingComparison();
    await loadExpenseCalendar();
    await loadExpenseForecast();
    showMessage(expenseTypeSaved
      ? "Expense saved."
      : "Expense saved, but this server did not save its Valuable/Poor label. Restart Node.js, then edit this transaction to label it.",
    !expenseTypeSaved);
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
});

cancelButton.addEventListener("click", resetForm);
applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light", false);
themeToggle.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});
budgetMonthInput.value = localDateValue().slice(0, 7);
budgetMonthInput.addEventListener("change", () => {
  if (!budgetMonthInput.value) budgetMonthInput.value = localDateValue().slice(0, 7);
  resetBudgetForm();
  budgets = [];
  renderBudgets();
  loadBudgets();
  loadSavingsGoals();
});
calendarMonthInput.value = localDateValue().slice(0, 7);
calendarMonthInput.addEventListener("change", () => {
  if (!calendarMonthInput.value) calendarMonthInput.value = localDateValue().slice(0, 7);
  selectedCalendarDate = `${selectedCalendarMonth()}-01`;
  loadExpenseCalendar();
});
budgetCancelButton.addEventListener("click", resetBudgetForm);
budgetAmountInput.addEventListener("input", updateBudgetConversionPreview);
budgetForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showBudgetMessage("");
  budgetSubmitButton.disabled = true;
  try {
    const saved = await request("/api/budgets", {
      method: "PUT",
      body: JSON.stringify({
        month: selectedBudgetMonth(),
        category: budgetCategoryInput.value,
        amount: Number(budgetAmountInput.value),
        currency,
      }),
    });
    const normalizedCategory = saved.category.toLocaleLowerCase();
    budgets = budgets.filter((budget) => budget.category.toLocaleLowerCase() !== normalizedCategory);
    budgets.push(saved);
    resetBudgetForm();
    renderBudgets();
    showBudgetMessage("Budget saved.");
    await loadExpenseForecast();
  } catch (error) {
    showBudgetMessage(error.message, true);
  } finally {
    budgetSubmitButton.disabled = false;
  }
});

savingsGoalCancelButton.addEventListener("click", resetSavingsGoalForm);
recurringExpenseCancelButton.addEventListener("click", resetRecurringExpenseForm);
document.querySelector("#process-recurring").addEventListener("click", async () => {
  const button = document.querySelector("#process-recurring");
  button.disabled = true;
  try {
    const result = await request("/api/recurring-expenses/process", { method: "POST", body: "{}" });
    recurringExpenses = result.schedules;
    renderRecurringExpenses();
    await request("/api/expenses").then((resultExpenses) => {
      expenses = resultExpenses;
      render();
    });
    showRecurringExpenseMessage(
      result.generated
        ? `${result.generated} due expense${result.generated === 1 ? " was" : "s were"} generated.`
        : "No recurring expenses are currently due.",
    );
  } catch (error) {
    showRecurringExpenseMessage(error.message, true);
  } finally {
    button.disabled = false;
  }
});
recurringExpenseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showRecurringExpenseFormMessage("");
  recurringExpenseSubmitButton.disabled = true;
  const payload = {
    description: recurringExpenseDescriptionInput.value,
    category: recurringExpenseCategoryInput.value,
    amount: Number(recurringExpenseAmountInput.value),
    frequency: recurringExpenseFrequencyInput.value,
    expenseType: recurringExpenseTypeInput.value || null,
    startDate: recurringExpenseStartInput.value,
    endDate: recurringExpenseEndInput.value || null,
    currency,
  };
  try {
    const saved = await request(
      editingRecurringExpenseId
        ? `/api/recurring-expenses/${encodeURIComponent(editingRecurringExpenseId)}`
        : "/api/recurring-expenses",
      {
        method: editingRecurringExpenseId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      },
    );
    if (editingRecurringExpenseId) {
      recurringExpenses = recurringExpenses.map((item) => item.id === saved.id ? saved : item);
    } else {
      recurringExpenses.push(saved);
    }
    resetRecurringExpenseForm();
    recurringExpenses.sort((a, b) => a.nextDate.localeCompare(b.nextDate));
    renderRecurringExpenses();
    showRecurringExpenseMessage("Recurring expense saved.");
  } catch (error) {
    showRecurringExpenseFormMessage(error.message, true);
  } finally {
    recurringExpenseSubmitButton.disabled = false;
  }
});
debtForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showDebtFormMessage("");
  debtSubmitButton.disabled = true;
  try {
    const saved = await request("/api/debts", {
      method: "POST",
      body: JSON.stringify({
        personName: debtPersonNameInput.value,
        direction: debtDirectionInput.value,
        amount: Number(debtAmountInput.value),
        currency,
        date: debtDateInput.value,
        description: debtDescriptionInput.value,
      }),
    });
    debts.unshift(saved);
    resetDebtForm();
    renderDebts();
    showDebtMessage(`Debt record for ${saved.personName} saved.`);
  } catch (error) {
    showDebtFormMessage(error.message, true);
  } finally {
    debtSubmitButton.disabled = false;
  }
});
savingsGoalForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showSavingsGoalFormMessage("");
  savingsGoalSubmitButton.disabled = true;
  const payload = {
    name: savingsGoalNameInput.value,
    targetAmount: Number(savingsGoalTargetInput.value),
    savedAmount: Number(savingsGoalSavedInput.value || 0),
    deadline: savingsGoalDeadlineInput.value,
    currency,
  };
  try {
    const saved = await request(
      editingSavingsGoalId
        ? `/api/savings-goals/${encodeURIComponent(editingSavingsGoalId)}`
        : "/api/savings-goals",
      {
        method: editingSavingsGoalId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      },
    );
    if (editingSavingsGoalId) {
      savingsGoals = savingsGoals.map((goal) => goal.id === editingSavingsGoalId ? saved : goal);
    } else {
      savingsGoals.push(saved);
    }
    resetSavingsGoalForm();
    renderSavingsGoals();
    showSavingsGoalMessage("Savings goal saved.");
  } catch (error) {
    showSavingsGoalFormMessage(error.message, true);
  } finally {
    savingsGoalSubmitButton.disabled = false;
  }
});

for (const selector of ["#search-input", "#category-filter", "#month-filter"]) {
  document.querySelector(selector).addEventListener("input", renderExpenses);
}
document.querySelector("#clear-filters").addEventListener("click", () => {
  document.querySelector("#search-input").value = "";
  document.querySelector("#category-filter").value = "";
  document.querySelector("#expense-value-filter").value = "";
  document.querySelector("#month-filter").value = "";
  renderExpenses();
});
document.querySelector("#expense-value-filter").addEventListener("change", renderExpenses);
document.querySelector("#review-unclassified-expenses").addEventListener("click", () => {
  document.querySelector("#expense-value-filter").value = "unclassified";
  renderExpenses();
});
assistantForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void askFinancialAssistant(assistantQuestionInput.value);
});
for (const prompt of document.querySelectorAll(".assistant-prompt")) {
  prompt.addEventListener("click", () => {
    void askFinancialAssistant(prompt.dataset.assistantQuestion || "");
  });
}
ledgerTableWrap.addEventListener("scroll", updateLedgerScrollButtons, { passive: true });
ledgerScrollLeftButton.addEventListener("click", () => scrollLedger(-1));
ledgerScrollRightButton.addEventListener("click", () => scrollLedger(1));
window.addEventListener("resize", updateLedgerScrollButtons);
if (!SUPPORTED_CURRENCIES.includes(currency)) currency = "INR";
currencySelect.value = currency;
currency = currencySelect.value;
document.querySelector("#budget-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
document.querySelector("#savings-goal-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
document.querySelector("#savings-goal-saved-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
document.querySelector("#recurring-expense-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
document.querySelector("#debt-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
currencySelect.addEventListener("change", () => {
  const previousCurrency = currency;
  const nextCurrency = currencySelect.value;
  const inputAmount = Number(amountInput.value);
  const budgetInputAmount = Number(budgetAmountInput.value);
  if (Number.isFinite(inputAmount) && inputAmount > 0) {
    amountInput.value = ((inputAmount / exchangeRates.rates[previousCurrency]) * exchangeRates.rates[nextCurrency]).toFixed(2);
  }
  if (Number.isFinite(budgetInputAmount) && budgetInputAmount > 0) {
    budgetAmountInput.value = ((budgetInputAmount / exchangeRates.rates[previousCurrency]) * exchangeRates.rates[nextCurrency]).toFixed(2);
  }
  for (const input of [
    savingsGoalTargetInput,
    savingsGoalSavedInput,
    recurringExpenseAmountInput,
    debtAmountInput,
    ...document.querySelectorAll(".debt-payment-amount"),
  ]) {
    const value = Number(input.value);
    if (input.value !== "" && Number.isFinite(value) && value >= 0) {
      input.value = ((value / exchangeRates.rates[previousCurrency]) * exchangeRates.rates[nextCurrency]).toFixed(2);
    }
  }
  const paymentDraft = document.querySelector(".debt-payment-form")
    ? {
      amount: document.querySelector(".debt-payment-amount").value,
      date: document.querySelector(".debt-payment-form input[type='date']").value,
    }
    : null;
  currency = nextCurrency;
  localStorage.setItem(CURRENCY_KEY, currency);
  document.querySelector("#currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
  document.querySelector("#budget-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
  document.querySelector("#recurring-expense-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
  document.querySelector("#savings-goal-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
  document.querySelector("#savings-goal-saved-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
  document.querySelector("#debt-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
  updateConversionPreview();
  updateBudgetConversionPreview();
  render();
  renderDebts();
  if (paymentDraft) {
    document.querySelector(".debt-payment-amount").value = paymentDraft.amount;
    document.querySelector(".debt-payment-form input[type='date']").value = paymentDraft.date;
  }
});
amountInput.addEventListener("input", updateConversionPreview);
authStatePromise = loadAuthUser();
loadBudgets();
loadExpenseCalendar();
loadExpenseForecast();
loadRecurringExpenses();
loadDebts();
loadSavingsGoals();
loadFinancialAssistantStatus();
document.querySelector("#currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
document.querySelector("#today-label").textContent = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date());
dateInput.value = localDateValue();
debtDateInput.value = localDateValue();

request("/api/expenses")
  .then((result) => {
    expenses = result;
    render();
  })
  .catch((error) => {
    render();
    showMessage(`Could not load expenses: ${error.message}`, true);
  });

loadSpendingComparison();

request("/api/exchange-rates")
  .then((result) => {
    exchangeRates = result;
    if (!SUPPORTED_CURRENCIES.every((code) => Number.isFinite(exchangeRates.rates[code]))) {
      throw new Error("The server returned incomplete exchange rates.");
    }
    currencySelect.disabled = false;
    currencySelect.value = SUPPORTED_CURRENCIES.includes(currency) ? currency : "INR";
    currency = currencySelect.value;
    document.querySelector("#currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
    document.querySelector("#budget-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
    document.querySelector("#debt-currency-symbol").textContent = CURRENCY_SYMBOLS[currency];
    renderDebts();
    updateRateStatus();
    updateConversionPreview();
    updateBudgetConversionPreview();
    render();
  })
  .catch((error) => {
    exchangeRates = { base: "INR", rates: { INR: 1 }, stale: true };
    currency = "INR";
    currencySelect.value = "INR";
    for (const option of currencySelect.options) option.disabled = option.value !== "INR";
    localStorage.setItem(CURRENCY_KEY, "INR");
    const status = document.querySelector("#rate-status");
    status.classList.add("error");
    status.textContent = "Exchange rates unavailable · INR only";
    document.querySelector("#currency-symbol").textContent = CURRENCY_SYMBOLS.INR;
    document.querySelector("#budget-currency-symbol").textContent = CURRENCY_SYMBOLS.INR;
    document.querySelector("#recurring-expense-currency-symbol").textContent = CURRENCY_SYMBOLS.INR;
    document.querySelector("#debt-currency-symbol").textContent = CURRENCY_SYMBOLS.INR;
    renderDebts();
    updateConversionPreview();
    updateBudgetConversionPreview();
    render();
    console.error("Could not load exchange rates:", error);
  });
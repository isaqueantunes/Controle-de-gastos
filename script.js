/* ==================== DOM ==================== */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const el = {
  netMonth: $('#netMonth'),
  incomeMonth: $('#incomeMonth'),
  expenseMonth: $('#expenseMonth'),
  totalBalance: $('#totalBalance'),
  categoriesList: $('#categoriesList'),
  categoriesEmpty: $('#categoriesEmpty'),
  btnOverview: $('#btnOverview'),
  btnAdd: $('#btnAddTransaction'),
  overviewPanel: $('#overviewPanel'),
  categoryFilter: $('#categoryFilter'),
  transactionsList: $('#transactionsList'),
  emptyState: $('#emptyState'),
  modalOverlay: $('#modalOverlay'),
  modalTitle: $('#modalTitle'),
  modalClose: $('#modalClose'),
  transForm: $('#transactionForm'),
  transName: $('#transName'),
  transValue: $('#transValue'),
  transCategory: $('#transCategory'),
  transDate: $('#transDate'),
  typeIncome: $('#typeIncome'),
  typeExpense: $('#typeExpense'),
  submitBtn: $('#submitBtn'),
  cancelBtn: $('#cancelBtn'),
  deleteModal: $('#deleteModal'),
  confirmDelete: $('#confirmDelete'),
  cancelDelete: $('#cancelDelete'),
  chartCanvas: $('#expenseChart'),
};

/* ==================== STATE ==================== */
const state = {
  transactions: [],
  editingId: null,
  deleteTargetId: null,
  transType: 'income',
};

/* ==================== CATEGORIES ==================== */
const incomeCategories = ['Salário', 'Freelance', 'Investimentos', 'Outros'];
const expenseCategories = ['Alimentação', 'Transporte', 'Moradia', 'Lazer', 'Saúde', 'Educação', 'Outros'];
const allCategories = [...new Set([...incomeCategories, ...expenseCategories])];

/* ==================== STORAGE ==================== */
function loadTransactions() {
  try {
    const raw = localStorage.getItem('expenses_v1');
    state.transactions = raw ? JSON.parse(raw) : [];
    state.transactions.forEach((t) => {
      if (!t.type) t.type = 'expense';
    });
  } catch {
    state.transactions = [];
  }
  saveTransactions();
}

function saveTransactions() {
  localStorage.setItem('expenses_v1', JSON.stringify(state.transactions));
}

/* ==================== UTILITIES ==================== */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

function formatCurrency(value) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(isoDate) {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function getMonthKey(isoDate) {
  return isoDate.substring(0, 7);
}

function getCurrentMonthKey() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}

function monthKeyToLabel(key) {
  const [y, m] = key.split('-');
  const names = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  return `${names[parseInt(m, 10) - 1]} ${y}`;
}

function getDayLabel(isoDate) {
  const d = new Date(isoDate + 'T12:00:00');
  const dias = ['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
  const day = d.getDate();
  const month = d.toLocaleDateString('pt-BR', { month: 'short' });
  return `${dias[d.getDay()]}, ${day} de ${month.replace('.', '')}`;
}

function showToast(msg) {
  const old = $('.toast');
  if (old) old.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

/* ==================== FILTERS ==================== */
function getFiltered() {
  const cat = el.categoryFilter.value;
  let list = [...state.transactions];
  if (cat !== 'todas') {
    list = list.filter((t) => t.category === cat);
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  return list;
}

function getCurrentMonthTransactions() {
  const mk = getCurrentMonthKey();
  return state.transactions.filter((t) => getMonthKey(t.date) === mk);
}

/* ==================== SUMMARY CARDS ==================== */
function updateSummary() {
  const cm = getCurrentMonthKey();
  const monthTxs = state.transactions.filter((t) => getMonthKey(t.date) === cm);

  const monthIncome = monthTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.value, 0);
  const monthExpense = monthTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.value, 0);
  const monthNet = monthIncome - monthExpense;

  const totalIncome = state.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.value, 0);
  const totalExpense = state.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.value, 0);
  const totalBalance = totalIncome - totalExpense;

  el.netMonth.textContent = (monthNet >= 0 ? '+' : '') + formatCurrency(monthNet);
  el.netMonth.className = 'card-value ' + (monthNet >= 0 ? 'positive' : 'negative');

  el.incomeMonth.textContent = '+ ' + formatCurrency(monthIncome);
  el.incomeMonth.className = 'card-value positive';

  el.expenseMonth.textContent = '- ' + formatCurrency(monthExpense);
  el.expenseMonth.className = 'card-value negative';

  el.totalBalance.textContent = (totalBalance >= 0 ? '+' : '') + formatCurrency(totalBalance);
  el.totalBalance.className = 'card-value ' + (totalBalance >= 0 ? 'positive' : 'negative');
}

/* ==================== TOP CATEGORIES ==================== */
function updateCategories() {
  const cm = getCurrentMonthKey();
  const expenses = state.transactions.filter((t) => t.type === 'expense' && getMonthKey(t.date) === cm);

  if (expenses.length === 0) {
    el.categoriesList.classList.add('hidden');
    el.categoriesEmpty.classList.remove('hidden');
    return;
  }

  el.categoriesList.classList.remove('hidden');
  el.categoriesEmpty.classList.add('hidden');

  const totals = {};
  expenses.forEach((t) => {
    totals[t.category] = (totals[t.category] || 0) + t.value;
  });

  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const maxVal = sorted[0][1];
  const top = sorted.slice(0, 5);

  el.categoriesList.innerHTML = top
    .map(
      ([cat, val]) => `
        <div class="category-bar">
          <div class="category-bar-header">
            <span class="category-bar-label">${cat}</span>
            <span class="category-bar-value">${formatCurrency(val)}</span>
          </div>
          <div class="category-bar-track">
            <div class="category-bar-fill" style="width: ${(val / maxVal) * 100}%"></div>
          </div>
        </div>`
    )
    .join('');
}

/* ==================== TRANSACTIONS LIST ==================== */
function renderTransactions() {
  const filtered = getFiltered();

  if (filtered.length === 0) {
    el.transactionsList.innerHTML = '';
    el.emptyState.classList.remove('hidden');
    return;
  }

  el.emptyState.classList.add('hidden');

  const groups = {};
  filtered.forEach((t) => {
    const mk = getMonthKey(t.date);
    if (!groups[mk]) groups[mk] = {};
    if (!groups[mk][t.date]) groups[mk][t.date] = [];
    groups[mk][t.date].push(t);
  });

  const sortedMonths = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  let html = '';

  sortedMonths.forEach((mk) => {
    const days = groups[mk];
    const sortedDays = Object.keys(days).sort((a, b) => b.localeCompare(a));

    let monthIncome = 0, monthExpense = 0, monthCount = 0;
    sortedDays.forEach((d) => {
      days[d].forEach((t) => {
        monthCount++;
        if (t.type === 'income') monthIncome += t.value;
        else monthExpense += t.value;
      });
    });

    const monthNet = monthIncome - monthExpense;
    html += `<div class="day-group">`;
    html += `<div class="month-header">
      <span class="month-label">${monthKeyToLabel(mk)}</span>
      <span class="month-total">${monthCount} transações <span class="pos">+${formatCurrency(monthIncome)}</span> <span class="neg">-${formatCurrency(monthExpense)}</span> <span class="${monthNet >= 0 ? 'pos' : 'neg'}">${monthNet >= 0 ? '+' : ''}${formatCurrency(monthNet)}</span></span>
    </div>`;

    sortedDays.forEach((d) => {
      const txs = days[d];
      let dayIncome = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.value, 0);
      let dayExpense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.value, 0);

      html += `<div class="day-header">
        <span class="day-label">${getDayLabel(d)}</span>
        <span class="day-total">${dayIncome > 0 ? '<span class="pos">+' + formatCurrency(dayIncome) + '</span> ' : ''}${dayExpense > 0 ? '<span class="neg">-' + formatCurrency(dayExpense) + '</span>' : ''}</span>
      </div>`;

      txs.forEach((t) => {
        const arrow = t.type === 'income' ? '↑' : '↓';
        html += `<div class="transaction-row">
          <span class="transaction-direction ${t.type}">${arrow}</span>
          <span class="transaction-value ${t.type === 'income' ? 'pos' : 'neg'}">${t.type === 'income' ? '+' : '-'} ${formatCurrency(t.value)}</span>
          <span class="transaction-category cat-${t.category.replace(/\s/g, '')}">${t.category}</span>
          <span class="transaction-desc">${escapeHTML(t.name)}</span>
          <span class="transaction-actions">
            <button class="btn-edit" data-edit="${t.id}" title="Editar">✏️</button>
            <button class="btn-delete" data-delete="${t.id}" title="Excluir">🗑️</button>
          </span>
        </div>`;
      });
    });

    html += `</div>`;
  });

  el.transactionsList.innerHTML = html;
}

function escapeHTML(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

/* ==================== CHART ==================== */
let chartInstance = null;

function updateChart() {
  const cm = getCurrentMonthKey();
  const txs = state.transactions.filter((t) => getMonthKey(t.date) === cm);

  const totals = {};
  txs.forEach((t) => {
    totals[t.category] = (totals[t.category] || 0) + t.value;
  });

  const labels = Object.keys(totals);
  const data = Object.values(totals);

  if (labels.length === 0) {
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    el.chartCanvas.parentElement.innerHTML = '<p style="text-align:center;color:#bbb;padding:2rem 0;">Sem dados para exibir</p>';
    return;
  }

  const colors = [
    '#1a1a2e', '#27ae60', '#e74c3c', '#f39c12', '#3498db',
    '#9b59b6', '#1abc9c', '#e67e22', '#2ecc71', '#e91e63',
  ];

  const bgColors = labels.map((_, i) => colors[i % colors.length]);

  if (chartInstance) {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = data;
    chartInstance.data.datasets[0].backgroundColor = bgColors;
    chartInstance.update();
    return;
  }

  chartInstance = new Chart(el.chartCanvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: bgColors, borderWidth: 0 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { padding: 14, usePointStyle: true, font: { size: 12 } },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = ctx.parsed;
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
              return ` ${ctx.label}: ${formatCurrency(val)} (${pct}%)`;
            },
          },
        },
      },
    },
  });
}

/* ==================== RENDER ALL ==================== */
function renderAll() {
  updateSummary();
  updateCategories();
  renderTransactions();
  updateChart();
}

/* ==================== FORM / MODAL ==================== */
function populateCategories(type) {
  const cats = type === 'income' ? incomeCategories : expenseCategories;
  el.transCategory.innerHTML = cats.map((c) => `<option value="${c}">${c}</option>`).join('');
}

function openModal(editData) {
  if (editData) {
    state.editingId = editData.id;
    el.modalTitle.textContent = 'Editar Transação';
    el.submitBtn.textContent = 'Salvar';
    el.transName.value = editData.name;
    el.transValue.value = editData.value;
    setTransType(editData.type);
    el.transDate.value = editData.date;
  } else {
    state.editingId = null;
    el.modalTitle.textContent = 'Nova Transação';
    el.submitBtn.textContent = 'Adicionar';
    el.transForm.reset();
    setTransType('income');
    el.transDate.value = new Date().toISOString().split('T')[0];
  }
  populateCategories(state.transType);
  el.modalOverlay.classList.remove('hidden');
}

function closeModal() {
  el.modalOverlay.classList.add('hidden');
  state.editingId = null;
}

function setTransType(type) {
  state.transType = type;
  el.typeIncome.classList.toggle('active', type === 'income');
  el.typeExpense.classList.toggle('active', type === 'expense');
  populateCategories(type);
}

/* ==================== CRUD ==================== */
function addTransaction(name, value, category, date, type) {
  const t = { id: generateId(), name: name.trim(), value: parseFloat(value), category, date, type };
  state.transactions.push(t);
  saveTransactions();
  closeModal();
  renderAll();
  showToast('Transação adicionada!');
}

function updateTransaction(id, name, value, category, date, type) {
  const t = state.transactions.find((x) => x.id === id);
  if (!t) return;
  Object.assign(t, { name: name.trim(), value: parseFloat(value), category, date, type });
  saveTransactions();
  closeModal();
  renderAll();
  showToast('Transação atualizada!');
}

function confirmDelete(id) {
  state.deleteTargetId = id;
  el.deleteModal.classList.remove('hidden');
}

function deleteTransaction() {
  if (!state.deleteTargetId) return;
  state.transactions = state.transactions.filter((t) => t.id !== state.deleteTargetId);
  if (state.editingId && !state.transactions.find((t) => t.id === state.editingId)) {
    closeModal();
  }
  state.deleteTargetId = null;
  saveTransactions();
  el.deleteModal.classList.add('hidden');
  renderAll();
  showToast('Transação excluída!');
}

/* ==================== EVENT LISTENERS ==================== */
function setupEvents() {

  el.btnAdd.addEventListener('click', () => openModal(null));

  el.btnOverview.addEventListener('click', () => {
    el.overviewPanel.classList.toggle('hidden');
    if (!el.overviewPanel.classList.contains('hidden')) {
      updateChart();
    }
  });

  el.typeIncome.addEventListener('click', () => setTransType('income'));
  el.typeExpense.addEventListener('click', () => setTransType('expense'));

  el.modalClose.addEventListener('click', closeModal);
  el.cancelBtn.addEventListener('click', closeModal);
  el.modalOverlay.addEventListener('click', (e) => {
    if (e.target === el.modalOverlay) closeModal();
  });

  el.transForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = el.transName.value.trim();
    const value = parseFloat(el.transValue.value);
    const category = el.transCategory.value;
    const date = el.transDate.value;
    const type = state.transType;

    if (!name || !category || !date) { showToast('Preencha todos os campos!'); return; }
    if (isNaN(value) || value <= 0) { showToast('Informe um valor válido!'); return; }

    if (state.editingId) {
      updateTransaction(state.editingId, name, value, category, date, type);
    } else {
      addTransaction(name, value, category, date, type);
    }
  });

  el.transactionsList.addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit]');
    const del = e.target.closest('[data-delete]');
    if (edit) {
      const t = state.transactions.find((x) => x.id === edit.dataset.edit);
      if (t) openModal(t);
    }
    if (del) confirmDelete(del.dataset.delete);
  });

  el.categoryFilter.addEventListener('change', renderTransactions);

  el.confirmDelete.addEventListener('click', deleteTransaction);
  el.cancelDelete.addEventListener('click', () => {
    el.deleteModal.classList.add('hidden');
    state.deleteTargetId = null;
  });
  el.deleteModal.addEventListener('click', (e) => {
    if (e.target === el.deleteModal) {
      el.deleteModal.classList.add('hidden');
      state.deleteTargetId = null;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.editingId || !el.modalOverlay.classList.contains('hidden')) closeModal();
      if (!el.deleteModal.classList.contains('hidden')) {
        el.deleteModal.classList.add('hidden');
        state.deleteTargetId = null;
      }
    }
  });
}

/* ==================== TOAST STYLE ==================== */
const style = document.createElement('style');
style.textContent = `
.toast {
  position: fixed;
  bottom: 1.5rem;
  right: 1.5rem;
  background: #1a1a2e;
  color: #fff;
  padding: 0.7rem 1.2rem;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 500;
  box-shadow: 0 4px 16px rgba(0,0,0,0.15);
  z-index: 1200;
  animation: slideIn 0.25s ease, fadeOut 0.3s ease 2.4s forwards;
}
@keyframes slideIn { from { opacity:0; transform:translateX(30px); } to { opacity:1; transform:translateX(0); } }
@keyframes fadeOut { from { opacity:1; } to { opacity:0; } }
`;
document.head.appendChild(style);

/* ==================== STARTUP ==================== */
loadTransactions();
setTransType('income');
renderAll();
setupEvents();
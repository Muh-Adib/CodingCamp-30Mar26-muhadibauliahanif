// ── Storage helpers ────────────────────────────────────────────────────────
const LS = {
  get: (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

// ── State ──────────────────────────────────────────────────────────────────
let transactions  = LS.get('bv_transactions', []);
let customCats    = LS.get('bv_custom_cats', []);
let spendingLimit = LS.get('bv_limit', 0);
let summaryOffset = 0;

const DEFAULT_COLORS = { Food: '#f4a261', Transport: '#48bfe3', Fun: '#e63946' };
const PALETTE = ['#7c6dfa','#43d9a2','#f7c59f','#e07be0','#5bc0eb','#fde74c','#9bc53d','#fa7921'];

function getCatColor(cat) {
  if (DEFAULT_COLORS[cat]) return DEFAULT_COLORS[cat];
  return PALETTE[customCats.indexOf(cat) % PALETTE.length] || '#aaa';
}

// ── DOM refs ───────────────────────────────────────────────────────────────
const form            = document.getElementById('expense-form');
const nameInput       = document.getElementById('item-name');
const amountInput     = document.getElementById('item-amount');
const categorySelect  = document.getElementById('item-category');
const totalEl         = document.getElementById('total-balance');
const headerTotal     = document.getElementById('header-total');
const listEl          = document.getElementById('transaction-list');
const txEmpty         = document.getElementById('tx-empty');
const txCount         = document.getElementById('tx-count');
const chartEmpty      = document.getElementById('chart-empty');
const chartCanvas     = document.getElementById('pie-chart');
const limitDisplay    = document.getElementById('limit-display');
const limitBar        = document.getElementById('limit-bar');
const limitWarning    = document.getElementById('limit-warning');
const limitInput      = document.getElementById('limit-input');
const limitEditor     = document.getElementById('limit-editor');
const editLimitBtn    = document.getElementById('edit-limit-btn');
const saveLimitBtn    = document.getElementById('save-limit-btn');
const addCatBtn       = document.getElementById('add-cat-btn');
const customCatEditor = document.getElementById('custom-cat-editor');
const customCatInput  = document.getElementById('custom-cat-input');
const saveCatBtn      = document.getElementById('save-cat-btn');
const summaryList     = document.getElementById('summary-list');
const summaryStats    = document.getElementById('summary-stats');
const summaryLabel    = document.getElementById('summary-month-label');

// ── Chart ──────────────────────────────────────────────────────────────────
let pieChart = new Chart(chartCanvas, {
  type: 'pie',
  data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderWidth: 2, borderColor: '#111318' }] },
  options: {
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#94a3b8', font: { size: 11, family: 'Inter' }, padding: 16, boxWidth: 10, boxHeight: 10 }
      },
      tooltip: { callbacks: { label: ctx => '  $' + ctx.parsed.toFixed(2) } },
    },
    animation: { duration: 350 },
  }
});

function updateChart() {
  const totals = {};
  transactions.forEach(t => { totals[t.category] = (totals[t.category] || 0) + t.amount; });
  const labels  = Object.keys(totals);
  const hasData = labels.length > 0;

  chartEmpty.style.display  = hasData ? 'none'  : 'flex';
  chartCanvas.style.display = hasData ? 'block' : 'none';

  pieChart.data.labels = labels;
  pieChart.data.datasets[0].data = labels.map(l => totals[l]);
  pieChart.data.datasets[0].backgroundColor = labels.map(getCatColor);
  pieChart.update();
}

// ── Category select ────────────────────────────────────────────────────────
function rebuildCategorySelect(keepValue) {
  categorySelect.innerHTML = '<option value="">Select category</option>';
  ['Food', 'Transport', 'Fun', ...customCats].forEach(c => {
    const o = document.createElement('option');
    o.value = o.textContent = c;
    if (c === keepValue) o.selected = true;
    categorySelect.appendChild(o);
  });
}

// ── Helpers ────────────────────────────────────────────────────────────────
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function fmt$(n) { return '$' + n.toFixed(2); }

// ── Transaction item HTML ──────────────────────────────────────────────────
function txItemHTML(t, showDelete) {
  const color  = getCatColor(t.category);
  const total  = transactions.reduce((s, x) => s + x.amount, 0);
  const isOver = spendingLimit > 0 && total > spendingLimit;
  const overBadge = (isOver && showDelete)
    ? '<span class="text-[10px] bg-red-950/60 text-red-400 font-semibold px-1.5 py-0.5 rounded border border-red-900/50">Over limit</span>'
    : '';
  const deleteBtn = showDelete
    ? '<button class="delete-btn w-6 h-6 flex items-center justify-center rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-950/40 transition-colors text-xs" aria-label="Delete ' + escapeHtml(t.name) + '" data-id="' + t.id + '">✕</button>'
    : '';

  return '<div class="flex flex-col gap-1 min-w-0">'
    + '<span class="text-sm font-semibold text-slate-100 truncate">' + escapeHtml(t.name) + '</span>'
    + '<div class="flex items-center gap-1.5 flex-wrap">'
    + '<span class="inline-block w-1.5 h-1.5 rounded-full flex-shrink-0" style="background:' + color + '"></span>'
    + '<span class="text-[11px] font-semibold px-2 py-0.5 rounded-full" style="background:' + color + '18;color:' + color + '">' + escapeHtml(t.category) + '</span>'
    + '<span class="text-[11px] text-slate-600">' + fmtDate(t.date) + '</span>'
    + '</div></div>'
    + '<div class="flex items-center gap-2 flex-shrink-0 ml-2">'
    + overBadge
    + '<span class="text-sm font-bold text-red-400 tabular-nums">-' + fmt$(t.amount) + '</span>'
    + deleteBtn
    + '</div>';
}

// ── Render list ────────────────────────────────────────────────────────────
function renderList() {
  listEl.innerHTML = '';
  const total  = transactions.reduce((s, t) => s + t.amount, 0);
  const isOver = spendingLimit > 0 && total > spendingLimit;
  const isEmpty = transactions.length === 0;

  if (txEmpty) txEmpty.classList.toggle('hidden', !isEmpty);
  if (txCount) txCount.textContent = isEmpty ? '' : transactions.length + ' item' + (transactions.length !== 1 ? 's' : '');

  [...transactions].reverse().forEach(t => {
    const li = document.createElement('li');
    li.className = 'slide-in flex items-center justify-between bg-card border rounded-xl px-4 py-3 shadow-card '
      + (isOver ? 'border-red-900/60 bg-red-950/10' : 'border-line');
    li.innerHTML = txItemHTML(t, true);
    listEl.appendChild(li);
  });
}

// ── Render totals + limit bar ──────────────────────────────────────────────
function renderTotal() {
  const total = transactions.reduce((s, t) => s + t.amount, 0);

  totalEl.textContent = fmt$(total);
  if (headerTotal) headerTotal.textContent = fmt$(total) + ' spent';

  if (spendingLimit > 0) {
    const pct = Math.min((total / spendingLimit) * 100, 100);
    limitBar.style.width = pct + '%';
    limitBar.className = 'h-full rounded-full transition-all duration-500 '
      + (pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-orange-400' : 'bg-emerald-400');
    totalEl.className = 'text-[2.4rem] font-bold leading-none tabular-nums '
      + (total > spendingLimit ? 'text-red-400' : 'text-white');
    limitWarning.textContent = total > spendingLimit
      ? '⚠ ' + fmt$(total - spendingLimit) + ' over your limit'
      : pct >= 80 ? Math.round(pct) + '% of limit used' : '';
    limitDisplay.textContent = fmt$(spendingLimit);
  } else {
    limitBar.style.width     = '0%';
    limitBar.className       = 'h-full rounded-full bg-emerald-400 transition-all duration-500';
    totalEl.className        = 'text-[2.4rem] font-bold leading-none text-white tabular-nums';
    limitWarning.textContent = '';
    limitDisplay.textContent = 'Not set';
  }
}

function render() {
  renderList();
  renderTotal();
  updateChart();
}

// ── Monthly Summary ────────────────────────────────────────────────────────
function renderSummary() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + summaryOffset);
  const y = d.getFullYear(), m = d.getMonth();
  summaryLabel.textContent = d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const monthTx = transactions.filter(t => {
    const td = new Date(t.date);
    return td.getFullYear() === y && td.getMonth() === m;
  });

  const total     = monthTx.reduce((s, t) => s + t.amount, 0);
  const catTotals = {};
  monthTx.forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + t.amount; });
  const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];
  const isOver = spendingLimit > 0 && total > spendingLimit;

  function statCard(label, value, danger) {
    return '<div class="bg-card border border-line rounded-xl p-4 flex flex-col gap-1 shadow-card">'
      + '<span class="text-[10px] font-semibold uppercase tracking-widest text-slate-600">' + label + '</span>'
      + '<span class="text-xl font-bold tabular-nums ' + (danger ? 'text-red-400' : 'text-slate-100') + '">' + value + '</span>'
      + '</div>';
  }

  const catRows = Object.entries(catTotals)
    .sort((a, b) => b[1] - a[1])
    .map(function(entry) {
      const cat = entry[0], amt = entry[1];
      const color = getCatColor(cat);
      const pct   = total > 0 ? Math.round((amt / total) * 100) : 0;
      return '<div class="col-span-2 bg-card border border-line rounded-xl px-4 py-3 shadow-card">'
        + '<div class="flex justify-between items-center mb-2">'
        + '<span class="flex items-center gap-2 text-sm text-slate-300">'
        + '<span class="inline-block w-2 h-2 rounded-full" style="background:' + color + '"></span>'
        + escapeHtml(cat) + '</span>'
        + '<span class="text-sm font-semibold text-slate-200 tabular-nums">' + fmt$(amt) + '</span>'
        + '</div>'
        + '<div class="h-1 bg-line rounded-full overflow-hidden">'
        + '<div class="h-full rounded-full transition-all duration-500" style="width:' + pct + '%;background:' + color + '"></div>'
        + '</div>'
        + '<span class="text-[10px] text-slate-600 mt-1 block">' + pct + '% of total</span>'
        + '</div>';
    }).join('');

  summaryStats.innerHTML =
    statCard('Total Spent', fmt$(total), isOver) +
    statCard('Transactions', monthTx.length, false) +
    statCard('Top Category', topCat ? escapeHtml(topCat[0]) : '—', false) +
    statCard('Avg / Transaction', monthTx.length ? fmt$(total / monthTx.length) : '—', false) +
    catRows;

  summaryList.innerHTML = '';
  if (!monthTx.length) {
    summaryList.innerHTML = '<li class="flex flex-col items-center gap-2 py-10 text-center">'
      + '<span class="text-3xl">📅</span>'
      + '<p class="text-sm text-slate-500">No transactions this month.</p>'
      + '</li>';
    return;
  }
  [...monthTx].reverse().forEach(t => {
    const li = document.createElement('li');
    li.className = 'flex items-center justify-between bg-card border border-line rounded-xl px-4 py-3 shadow-card';
    li.innerHTML = txItemHTML(t, false);
    summaryList.appendChild(li);
  });
}

// ── Validation ─────────────────────────────────────────────────────────────
function clearErrors() {
  ['err-name', 'err-amount', 'err-category'].forEach(id => {
    document.getElementById(id).textContent = '';
  });
}

function validate(name, amount, category) {
  let ok = true;
  if (!name.trim())                             { document.getElementById('err-name').textContent     = 'Item name is required.';    ok = false; }
  if (!amount || isNaN(amount) || +amount <= 0) { document.getElementById('err-amount').textContent   = 'Enter a valid amount > 0.'; ok = false; }
  if (!category)                                { document.getElementById('err-category').textContent = 'Please select a category.'; ok = false; }
  return ok;
}

// ── Events ─────────────────────────────────────────────────────────────────
form.addEventListener('submit', function(e) {
  e.preventDefault();
  clearErrors();
  var name = nameInput.value, amount = amountInput.value, category = categorySelect.value;
  if (!validate(name, amount, category)) return;
  transactions.push({
    id: Date.now(),
    name: name.trim(),
    amount: parseFloat((+amount).toFixed(2)),
    category: category,
    date: new Date().toISOString(),
  });
  LS.set('bv_transactions', transactions);
  render();
  form.reset();
  nameInput.focus();
});

listEl.addEventListener('click', function(e) {
  var btn = e.target.closest('.delete-btn');
  if (!btn) return;
  transactions = transactions.filter(function(t) { return t.id !== Number(btn.dataset.id); });
  LS.set('bv_transactions', transactions);
  render();
});

editLimitBtn.addEventListener('click', function() {
  limitEditor.classList.toggle('hidden');
  if (!limitEditor.classList.contains('hidden')) { limitInput.value = spendingLimit || ''; limitInput.focus(); }
});

saveLimitBtn.addEventListener('click', function() {
  var v = parseFloat(limitInput.value);
  spendingLimit = (!isNaN(v) && v > 0) ? v : 0;
  LS.set('bv_limit', spendingLimit);
  limitEditor.classList.add('hidden');
  renderTotal();
});

addCatBtn.addEventListener('click', function() {
  customCatEditor.classList.toggle('hidden');
  if (!customCatEditor.classList.contains('hidden')) customCatInput.focus();
});

saveCatBtn.addEventListener('click', function() {
  var name = customCatInput.value.trim();
  if (!name) return;
  var all = ['Food', 'Transport', 'Fun'].concat(customCats);
  if (all.map(function(c) { return c.toLowerCase(); }).indexOf(name.toLowerCase()) !== -1) {
    customCatInput.value = '';
    customCatEditor.classList.add('hidden');
    return;
  }
  customCats.push(name);
  LS.set('bv_custom_cats', customCats);
  rebuildCategorySelect(name);
  customCatInput.value = '';
  customCatEditor.classList.add('hidden');
});

customCatInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') saveCatBtn.click(); });
limitInput.addEventListener('keydown',    function(e) { if (e.key === 'Enter') saveLimitBtn.click(); });

document.querySelectorAll('.tab').forEach(function(tab) {
  tab.addEventListener('click', function() {
    document.querySelectorAll('.tab').forEach(function(t) {
      t.className = 'tab flex-1 py-2 rounded-lg text-sm font-medium transition-all text-slate-400 hover:text-slate-200 hover:bg-line';
    });
    document.querySelectorAll('[id^="tab-"]').forEach(function(p) { p.classList.add('hidden'); });
    tab.className = 'tab flex-1 py-2 rounded-lg text-sm font-medium transition-all bg-violet-600 text-white shadow-sm';
    document.getElementById('tab-' + tab.dataset.tab).classList.remove('hidden');
    if (tab.dataset.tab === 'summary') renderSummary();
  });
});

document.getElementById('prev-month').addEventListener('click', function() { summaryOffset--; renderSummary(); });
document.getElementById('next-month').addEventListener('click', function() { summaryOffset++; renderSummary(); });

// ── Init ───────────────────────────────────────────────────────────────────
rebuildCategorySelect();
render();

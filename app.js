'use strict';

// SQL Sandbox — main application controller.
// Strictly uses isolated key-value storage (history.mjs compatible),
// zero external requests, zero innerHTML for untrusted data, full en/zh-TW + 18-locale chrome.
const STORAGE_KEY_STATE = 'sql-sandbox:state:v1';
const STORAGE_KEY_LANG = 'sql-sandbox:lang';
const MAX_HISTORY = 12;

let currentLang = 'en';
let manualLang = '';
let mode = 'sandbox'; // 'sandbox' | 'challenges'
let mobileView = 'query'; // 'query' | 'schema' | 'quests'
let activeDbId = 'ecommerce';
let workingDbs = {};
let activeQuestId = 1;
let stageFilter = 0; // 0 = all
let solvedSet = new Set();
let queryHistory = [];
let lastOutput = null; // { columns, rows, kind, affected, messages, elapsedMs }
let lastGrade = null; // { pass, actual, expected, reason, detail, error }
let compareView = 'actual'; // 'actual' | 'expected'
let lastClearedSql = '';
let lastExecutedSql = '';
let sandboxDraft = '';
const questDrafts = new Map();
let resetArmedTimer = null;
let toastTimer = null;
let expandedTables = new Set(['customers', 'orders', 'products', 'departments', 'students']);

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, val); return true; } catch { return false; }
}
function safeRemove(key) {
  try { localStorage.removeItem(key); } catch {}
}

// Hook read by site.js before reloading on installed-app update.
function hasUnsavedEdit() {
  const input = document.getElementById('sqlInput');
  if (!input) return false;
  return input.value.trim() !== '' && input.value !== lastExecutedSql;
}

function t(key, vars) {
  const dict = messages[currentLang] || messages.en;
  let str = dict[key] ?? messages.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll('{' + k + '}', String(v));
    }
  }
  return str;
}

function pickLocalized(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj[currentLang] || obj.en || '';
}

function loadState() {
  const saved = safeGet(STORAGE_KEY_STATE);
  if (!saved) return;
  try {
    const parsed = JSON.parse(saved);
    if (!parsed || typeof parsed !== 'object') return;
    if (Array.isArray(parsed.solved)) {
      solvedSet = new Set(parsed.solved.filter(n => Number.isInteger(n) && n >= 1 && n <= SQL_CHALLENGES.length));
    }
    if (Array.isArray(parsed.history)) {
      queryHistory = parsed.history.filter(s => typeof s === 'string' && s.trim()).slice(0, MAX_HISTORY);
    }
    if (parsed.activeDbId && Object.hasOwn(SQL_DATASETS, parsed.activeDbId)) {
      activeDbId = parsed.activeDbId;
    }
    if (Number.isInteger(parsed.activeQuestId) && parsed.activeQuestId >= 1 && parsed.activeQuestId <= SQL_CHALLENGES.length) {
      activeQuestId = parsed.activeQuestId;
    }
  } catch {
    // Ignore corrupt saved state gracefully
  }
}

function saveState() {
  safeSet(STORAGE_KEY_STATE, JSON.stringify({
    schemaVersion: 1,
    solved: [...solvedSet].sort((a, b) => a - b),
    history: queryHistory.slice(0, MAX_HISTORY),
    activeDbId,
    activeQuestId
  }));
}

function initDatabases() {
  workingDbs = {
    ecommerce: SqlEngine.cloneDb(SQL_DATASETS.ecommerce),
    campus: SqlEngine.cloneDb(SQL_DATASETS.campus)
  };
}

function showToast(text, withUndo = false) {
  const toast = document.getElementById('toast');
  const label = document.getElementById('toastText');
  const undoBtn = document.getElementById('toastUndo');
  if (!toast || !label) return;
  label.textContent = text;
  if (undoBtn) undoBtn.hidden = !withUndo;
  clearTimeout(toastTimer);
  try {
    if (typeof toast.showPopover === 'function') toast.showPopover();
    else toast.classList.add('show');
  } catch {
    toast.classList.add('show');
  }
  toastTimer = setTimeout(hideToast, withUndo ? 4500 : 1900);
}

function hideToast() {
  const toast = document.getElementById('toast');
  if (!toast) return;
  try {
    if (typeof toast.hidePopover === 'function') toast.hidePopover();
  } catch {}
  toast.classList.remove('show');
}

function renderBoldText(el, raw) {
  el.replaceChildren();
  const parts = String(raw || '').split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**')) {
      const b = document.createElement('strong');
      b.textContent = part.slice(2, -2);
      el.append(b);
    } else if (part) {
      el.append(document.createTextNode(part));
    }
  }
}

function resolveInitialLanguage() {
  const urlLang = new URLSearchParams(location.search).get('lang');
  const fromUrl = urlLang ? matchLanguage(urlLang) : null;
  if (fromUrl) return fromUrl;
  const saved = safeGet(STORAGE_KEY_LANG);
  if (saved && Object.hasOwn(messages, saved)) {
    manualLang = saved;
    return saved;
  }
  return detectLanguage(navigator.languages, navigator.language);
}

function populateLanguageSelect() {
  const sel = document.getElementById('language');
  sel.replaceChildren();
  const autoOpt = document.createElement('option');
  autoOpt.value = '';
  autoOpt.textContent = t('auto');
  sel.append(autoOpt);
  for (const [code, data] of Object.entries(messages)) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = data.name;
    sel.append(opt);
  }
  sel.value = manualLang;
}

function applyLanguage(lang) {
  currentLang = Object.hasOwn(messages, lang) ? lang : 'en';
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('appName') + (currentLang === 'zh-TW' ? ' — SQL Sandbox' : '');

  for (const el of document.querySelectorAll('[data-text]')) {
    const key = el.dataset.text;
    el.textContent = t(key);
  }
  for (const el of document.querySelectorAll('[data-md]')) {
    renderBoldText(el, t(el.dataset.md));
  }

  const ver = document.getElementById('version');
  if (ver) ver.textContent = RELEASE + ' · ' + t('betaBadge');

  const feedback = document.getElementById('feedback');
  if (feedback) {
    feedback.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?app=sql-sandbox&v=' +
      encodeURIComponent(RELEASE) + '&lang=' + encodeURIComponent(currentLang));
  }

  const shareBtn = document.getElementById('shareBtn');
  if (shareBtn) { shareBtn.setAttribute('aria-label', t('share')); shareBtn.title = t('share'); }
  const helpBtn = document.getElementById('help');
  if (helpBtn) helpBtn.setAttribute('aria-label', t('help'));
  const closeBtn = document.getElementById('close');
  if (closeBtn) closeBtn.setAttribute('aria-label', t('close'));
  const langSel = document.getElementById('language');
  if (langSel) {
    langSel.setAttribute('aria-label', t('language'));
    if (langSel.options[0]) langSel.options[0].textContent = t('auto');
  }

  // Keep dynamic update hint consistent when installed
  if (typeof installedMode !== 'undefined' && installedMode) {
    for (const el of document.querySelectorAll('[data-text]')) {
      if (el.dataset.text === 'browserUpdates' || el.dataset.text === 'updates') {
        el.dataset.text = 'updates';
        el.textContent = t('updates');
      }
    }
  }

  // Refresh dynamic UI pieces
  updatePrimaryButton();
  renderSchema();
  renderHistory();
  renderQuestsSidebar();
  renderActiveQuest();
  updateEditorStats();
  if (lastGrade) renderGradeBanner(lastGrade);
  if (lastOutput) renderResultStatus(lastOutput);
}

function updatePrimaryButton() {
  const primary = document.getElementById('primaryAction');
  const sec = document.getElementById('runSecondary');
  if (mode === 'challenges') {
    primary.textContent = t('checkAnswer');
    sec.hidden = false;
    sec.textContent = t('runSql');
  } else {
    primary.textContent = t('runSql');
    sec.hidden = true;
  }
}

function updateEditorStats() {
  const input = document.getElementById('sqlInput');
  const stats = document.getElementById('editorStats');
  if (!input || !stats) return;
  const lines = input.value ? input.value.split('\n').length : 0;
  stats.textContent = lines + (currentLang === 'zh-TW' ? ' 行 · ' : ' ln · ') + input.value.length + (currentLang === 'zh-TW' ? ' 字' : ' ch');
}

function setMode(nextMode) {
  if (nextMode === mode) return;
  const input = document.getElementById('sqlInput');
  if (mode === 'sandbox') sandboxDraft = input.value;
  else questDrafts.set(activeQuestId, input.value);

  mode = nextMode;
  const ws = document.querySelector('.workspace');
  ws.dataset.mode = mode;

  const bSand = document.getElementById('modeSandbox');
  const bChal = document.getElementById('modeChallenges');
  bSand.classList.toggle('active', mode === 'sandbox');
  bSand.setAttribute('aria-pressed', String(mode === 'sandbox'));
  bChal.classList.toggle('active', mode === 'challenges');
  bChal.setAttribute('aria-pressed', String(mode === 'challenges'));

  document.getElementById('questCard').hidden = mode !== 'challenges';
  document.getElementById('exampleBtn').hidden = mode === 'challenges';
  updatePrimaryButton();

  if (mode === 'challenges') {
    loadQuest(activeQuestId, true);
  } else {
    document.getElementById('compareTabs').hidden = true;
    compareView = 'actual';
    input.value = sandboxDraft || SQL_DATASETS[activeDbId].defaultQuery;
    updateEditorStats();
    renderSchema();
    executeCurrentQuery(false);
  }
}

function setMobileView(view) {
  mobileView = view;
  const ws = document.querySelector('.workspace');
  ws.dataset.mobileView = view;
  for (const [id, key] of [['tabQuery', 'query'], ['tabSchema', 'schema'], ['tabQuests', 'quests']]) {
    const btn = document.getElementById(id);
    const active = key === view;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  if (view === 'quests') setMode('challenges');
  else if (view === 'schema') {
    // Allow browsing schema regardless of desktop mode
    document.getElementById('schemaPanel').style.display = '';
  }
}

function switchDatabase(dbId, loadDefault = true) {
  if (!Object.hasOwn(SQL_DATASETS, dbId)) return;
  activeDbId = dbId;
  document.getElementById('dbSelect').value = dbId;
  renderSchema();
  if (loadDefault && mode === 'sandbox') {
    const sql = SQL_DATASETS[dbId].defaultQuery;
    document.getElementById('sqlInput').value = sql;
    updateEditorStats();
    executeCurrentQuery(false);
  }
  saveState();
}

function renderSchema() {
  const list = document.getElementById('schemaList');
  list.replaceChildren();
  const db = workingDbs[activeDbId];
  for (const tbl of Object.values(db.tables)) {
    const card = document.createElement('div');
    card.className = 'tbl-card';

    const head = document.createElement('div');
    head.className = 'tbl-head';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tbl-toggle';
    const isOpen = expandedTables.has(tbl.name);
    toggle.setAttribute('aria-expanded', String(isOpen));
    const nameSpan = document.createElement('span');
    nameSpan.textContent = tbl.name;
    const countSpan = document.createElement('span');
    countSpan.className = 'tbl-count';
    countSpan.textContent = '(' + tbl.rows.length + ')';
    toggle.append(nameSpan, countSpan);

    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'tbl-preview';
    preview.textContent = 'SELECT';
    preview.setAttribute('aria-label', 'Preview ' + tbl.name);
    preview.addEventListener('click', () => {
      const q = 'SELECT * FROM ' + tbl.name + ' LIMIT 20;';
      document.getElementById('sqlInput').value = q;
      updateEditorStats();
      if (window.innerWidth < 860) setMobileView('query');
      executeCurrentQuery(false);
    });

    const colsDiv = document.createElement('div');
    colsDiv.className = 'tbl-cols';
    colsDiv.hidden = !isOpen;
    for (const c of tbl.columns) {
      const cb = document.createElement('button');
      cb.type = 'button';
      cb.className = 'col-btn';
      const left = document.createElement('span');
      left.textContent = c.name;
      if (c.pk) {
        const pk = document.createElement('span');
        pk.className = 'col-pk';
        pk.textContent = 'PK';
        left.append(pk);
      }
      const right = document.createElement('span');
      right.className = 'col-type';
      right.textContent = c.type;
      cb.append(left, right);
      cb.addEventListener('click', () => {
        insertAtCursor(c.name);
        if (window.innerWidth < 860) setMobileView('query');
      });
      colsDiv.append(cb);
    }

    toggle.addEventListener('click', () => {
      const next = !colsDiv.hidden;
      colsDiv.hidden = next;
      toggle.setAttribute('aria-expanded', String(!next));
      if (next) expandedTables.delete(tbl.name);
      else expandedTables.add(tbl.name);
    });

    head.append(toggle, preview);
    card.append(head, colsDiv);
    list.append(card);
  }
}

function renderHistory() {
  const list = document.getElementById('historyList');
  list.replaceChildren();
  if (!queryHistory.length) {
    const li = document.createElement('li');
    li.className = 'history-empty';
    li.textContent = t('historyEmpty');
    list.append(li);
    return;
  }
  for (const sql of queryHistory) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item-btn';
    btn.dir = 'ltr';
    btn.textContent = sql.replace(/\s+/g, ' ').trim();
    btn.title = sql;
    btn.addEventListener('click', () => {
      document.getElementById('sqlInput').value = sql;
      updateEditorStats();
      if (window.innerWidth < 860) setMobileView('query');
      executeCurrentQuery(false);
    });
    li.append(btn);
    list.append(li);
  }
}

function pushHistory(sql) {
  const clean = sql.trim();
  if (!clean) return;
  queryHistory = [clean, ...queryHistory.filter(x => x !== clean)].slice(0, MAX_HISTORY);
  renderHistory();
  saveState();
}

function insertAtCursor(snippet) {
  const ta = document.getElementById('sqlInput');
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  const before = ta.value.slice(0, start);
  const after = ta.value.slice(end);
  ta.value = before + snippet + after;
  const pos = start + snippet.length;
  ta.focus();
  ta.setSelectionRange(pos, pos);
  updateEditorStats();
}

function renderTable(columns, rows) {
  const thead = document.getElementById('resultHead');
  const tbody = document.getElementById('resultBody');
  const wrap = document.getElementById('tableWrap');
  const empty = document.getElementById('emptyHint');
  thead.replaceChildren();
  tbody.replaceChildren();

  if (!columns || !columns.length) {
    wrap.hidden = true;
    empty.hidden = false;
    empty.textContent = t('readyHint');
    return;
  }

  const trHead = document.createElement('tr');
  for (const col of columns) {
    const th = document.createElement('th');
    th.textContent = col;
    trHead.append(th);
  }
  thead.append(trHead);

  if (!rows.length) {
    wrap.hidden = false;
    empty.hidden = false;
    empty.textContent = t('emptyResult');
    return;
  }
  wrap.hidden = false;
  empty.hidden = true;

  const limit = Math.min(rows.length, 300);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < limit; i++) {
    const tr = document.createElement('tr');
    const row = rows[i];
    for (let j = 0; j < columns.length; j++) {
      const td = document.createElement('td');
      const v = row[j];
      if (v === null || v === undefined) {
        td.textContent = 'NULL';
        td.className = 'null-cell';
      } else {
        td.textContent = String(v);
        if (typeof v === 'number') td.className = 'num';
      }
      tr.append(td);
    }
    frag.append(tr);
  }
  tbody.append(frag);
}

function renderResultStatus(res) {
  const statusEl = document.getElementById('resultStatus');
  const timeEl = document.getElementById('resultTime');
  if (res.isPreview) {
    statusEl.textContent = (currentLang === 'zh-TW' ? '目標預覽 · ' : 'Target preview · ') + res.rows.length + ' ' + t('rowsUnit');
    timeEl.textContent = '';
    return;
  }
  if (res.kind === 'SELECT') {
    statusEl.textContent = res.rows.length + ' ' + t('rowsUnit');
  } else {
    statusEl.textContent = res.messages.join(' · ') || (res.affected + ' ' + t('rowsUnit'));
  }
  timeEl.textContent = res.elapsedMs !== undefined ? (res.elapsedMs.toFixed(2) + ' ms') : '';
}

function showError(err) {
  const box = document.getElementById('errorBox');
  const msg = document.getElementById('errorMsg');
  const tip = document.getElementById('errorTip');
  const statusEl = document.getElementById('resultStatus');
  const timeEl = document.getElementById('resultTime');
  box.hidden = false;
  msg.textContent = err.message || String(err);
  if (err.hint) {
    tip.textContent = t('errorTipPrefix') + ' ' + err.hint;
    tip.hidden = false;
  } else {
    tip.hidden = true;
  }
  statusEl.textContent = currentLang === 'zh-TW' ? '執行錯誤' : 'Error';
  timeEl.textContent = '';
  document.getElementById('tableWrap').hidden = true;
  document.getElementById('emptyHint').hidden = true;
}

function executeCurrentQuery(recordHistory = true) {
  const sql = document.getElementById('sqlInput').value;
  document.getElementById('errorBox').hidden = true;
  lastGrade = null;
  document.getElementById('gradeBanner').hidden = true;
  document.getElementById('compareTabs').hidden = true;
  compareView = 'actual';

  // In challenge mode, run on a fresh clone so testing never mutates the base DB unexpectedly.
  const targetDb = mode === 'challenges'
    ? SqlEngine.cloneDb(SQL_DATASETS[activeDbId])
    : workingDbs[activeDbId];

  try {
    const res = SqlEngine.run(sql, targetDb);
    lastOutput = res;
    lastExecutedSql = sql;
    renderResultStatus(res);
    if (res.kind === 'SELECT') {
      renderTable(res.columns, res.rows);
    } else {
      document.getElementById('tableWrap').hidden = true;
      const empty = document.getElementById('emptyHint');
      empty.hidden = false;
      empty.textContent = res.messages.join(' · ');
      if (mode === 'sandbox') renderSchema();
    }
    if (recordHistory) pushHistory(sql);
  } catch (err) {
    lastOutput = null;
    showError(err);
  }
}

function renderQuestsSidebar() {
  const pct = Math.round((solvedSet.size / SQL_CHALLENGES.length) * 100);
  document.getElementById('progressText').textContent = t('progressLabel', { solved: solvedSet.size, total: SQL_CHALLENGES.length });
  document.getElementById('progressPct').textContent = pct + '%';
  document.getElementById('progressBar').style.width = pct + '%';

  const filters = document.getElementById('stageFilters');
  filters.replaceChildren();
  const allChip = document.createElement('button');
  allChip.type = 'button';
  allChip.className = 'stage-chip' + (stageFilter === 0 ? ' active' : '');
  allChip.textContent = t('stageAll');
  allChip.addEventListener('click', () => { stageFilter = 0; renderQuestsSidebar(); });
  filters.append(allChip);

  for (const st of SQL_STAGES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'stage-chip' + (stageFilter === st.id ? ' active' : '');
    chip.textContent = st.id + '·' + pickLocalized(st.short);
    chip.addEventListener('click', () => { stageFilter = st.id; renderQuestsSidebar(); });
    filters.append(chip);
  }

  const list = document.getElementById('questList');
  list.replaceChildren();
  let lastStage = 0;
  for (const ch of SQL_CHALLENGES) {
    if (stageFilter && ch.stage !== stageFilter) continue;
    if (ch.stage !== lastStage) {
      lastStage = ch.stage;
      const st = SQL_STAGES.find(s => s.id === ch.stage);
      const hd = document.createElement('li');
      hd.className = 'quest-stage-divider';
      hd.textContent = (currentLang === 'zh-TW' ? '第 ' + st.id + ' 階段 · ' : 'Stage ' + st.id + ' · ') + pickLocalized(st.title);
      list.append(hd);
    }
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quest-item' + (ch.id === activeQuestId ? ' active' : '') + (solvedSet.has(ch.id) ? ' solved' : '');

    const check = document.createElement('span');
    check.className = 'q-status';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = solvedSet.has(ch.id) ? '✓' : '';

    const num = document.createElement('span');
    num.className = 'q-num';
    num.dir = 'ltr';
    num.textContent = '#' + String(ch.id).padStart(2, '0');

    const title = document.createElement('span');
    title.className = 'q-name';
    title.textContent = pickLocalized(ch.title);

    const dbTag = document.createElement('span');
    dbTag.className = 'q-db';
    dbTag.textContent = ch.db === 'campus' ? (currentLang === 'zh-TW' ? '校' : 'EDU') : (currentLang === 'zh-TW' ? '商' : 'EC');

    btn.append(check, num, title, dbTag);
    btn.addEventListener('click', () => {
      loadQuest(ch.id, true);
      if (window.innerWidth < 860) setMobileView('query');
    });
    li.append(btn);
    list.append(li);
  }
}

function getActiveQuest() {
  return SQL_CHALLENGES.find(c => c.id === activeQuestId) || SQL_CHALLENGES[0];
}

function renderActiveQuest() {
  const ch = getActiveQuest();
  const st = SQL_STAGES.find(s => s.id === ch.stage);
  document.getElementById('questNum').textContent = '#' + String(ch.id).padStart(2, '0');
  document.getElementById('questStage').textContent = (currentLang === 'zh-TW' ? '階段 ' + st.id : 'Stage ' + st.id) + ' · ' + pickLocalized(st.short);
  const diffEl = document.getElementById('questDiff');
  const diffKey = ch.diff === 'easy' ? 'diffEasy' : ch.diff === 'hard' ? 'diffHard' : 'diffMedium';
  diffEl.textContent = t(diffKey);
  diffEl.className = 'badge badge-diff diff-' + ch.diff;
  document.getElementById('questDbTag').textContent = ch.db === 'campus' ? t('dbCampus') : t('dbEcommerce');
  document.getElementById('questTitle').textContent = pickLocalized(ch.title);
  document.getElementById('questPrompt').textContent = pickLocalized(ch.prompt);
  document.getElementById('hintBox').textContent = pickLocalized(ch.hint);
  document.getElementById('solutionCode').textContent = ch.solution;
  document.getElementById('prevQuest').disabled = ch.id <= 1;
  document.getElementById('nextQuest').disabled = ch.id >= SQL_CHALLENGES.length;
  const solBox = document.getElementById('solutionBox');
  document.getElementById('solutionBtn').textContent = solBox.hidden ? t('solutionBtn') : t('solutionHide');
}

function loadQuest(id, setEditor = true) {
  if (mode === 'challenges' && id !== activeQuestId) {
    questDrafts.set(activeQuestId, document.getElementById('sqlInput').value);
  }
  activeQuestId = Math.max(1, Math.min(SQL_CHALLENGES.length, id));
  const ch = getActiveQuest();
  activeDbId = ch.db;
  document.getElementById('dbSelect').value = activeDbId;
  document.getElementById('hintBox').hidden = true;
  document.getElementById('hintBtn').setAttribute('aria-expanded', 'false');
  document.getElementById('solutionBox').hidden = true;
  document.getElementById('solutionBtn').setAttribute('aria-expanded', 'false');
  document.getElementById('gradeBanner').hidden = true;
  document.getElementById('errorBox').hidden = true;
  document.getElementById('compareTabs').hidden = true;
  compareView = 'actual';
  lastGrade = null;

  if (setEditor) {
    const savedDraft = questDrafts.has(ch.id) ? questDrafts.get(ch.id) : (ch.starter || '');
    document.getElementById('sqlInput').value = savedDraft;
    updateEditorStats();
  }
  renderActiveQuest();
  renderQuestsSidebar();
  renderSchema();

  // Show expected schema/result preview right away so learner understands the goal
  try {
    const fresh = SqlEngine.cloneDb(SQL_DATASETS[ch.db]);
    const exp = ch.verifySql
      ? (SqlEngine.run(ch.solution, fresh), SqlEngine.run(ch.verifySql, fresh))
      : SqlEngine.run(ch.solution, fresh);
    lastOutput = { kind: 'SELECT', columns: exp.columns, rows: exp.rows, isPreview: true };
    renderResultStatus(lastOutput);
    renderTable(exp.columns, exp.rows);
  } catch {
    renderTable([], []);
  }
  saveState();
}

function renderGradeBanner(res) {
  const banner = document.getElementById('gradeBanner');
  const title = document.getElementById('gradeTitle');
  const detail = document.getElementById('gradeDetail');
  const gShare = document.getElementById('gradeShare');
  const gNext = document.getElementById('gradeNext');
  banner.hidden = false;

  if (res.pass) {
    banner.className = 'grade-banner pass';
    title.textContent = t('passTitle');
    detail.textContent = res.actual.rows.length + ' ' + t('rowsUnit') + ' · ' + (res.elapsedMs ?? 0).toFixed(2) + ' ms';
    gShare.hidden = false;
    gNext.hidden = activeQuestId >= SQL_CHALLENGES.length;
  } else {
    banner.className = 'grade-banner fail';
    title.textContent = t('failPrefix');
    gShare.hidden = true;
    gNext.hidden = true;
    if (res.error) detail.textContent = t('failError');
    else if (res.reason === 'col_count') detail.textContent = t('failColCount', res.detail);
    else if (res.reason === 'col_names') detail.textContent = t('failColNames', { want: res.detail.want.join(', '), got: res.detail.got.join(', ') });
    else if (res.reason === 'row_count') detail.textContent = t('failRowCount', res.detail);
    else if (res.reason === 'order_or_value') detail.textContent = t('failOrder', res.detail);
    else detail.textContent = t('failValue');
  }
}

function checkCurrentQuest() {
  const ch = getActiveQuest();
  const sql = document.getElementById('sqlInput').value;
  document.getElementById('errorBox').hidden = true;
  const res = SqlEngine.grade(sql, ch, SQL_DATASETS[ch.db]);
  lastGrade = res;
  lastExecutedSql = sql;

  if (res.error) {
    showError(res.error);
    document.getElementById('compareTabs').hidden = false;
  } else {
    lastOutput = res.actual;
    compareView = 'actual';
    document.getElementById('compareTabs').hidden = false;
    document.getElementById('showActual').classList.add('active');
    document.getElementById('showActual').setAttribute('aria-pressed', 'true');
    document.getElementById('showExpected').classList.remove('active');
    document.getElementById('showExpected').setAttribute('aria-pressed', 'false');
    renderResultStatus({ kind: 'SELECT', rows: res.actual.rows, elapsedMs: res.elapsedMs });
    renderTable(res.actual.columns, res.actual.rows);
  }

  if (res.pass) {
    solvedSet.add(ch.id);
    saveState();
    renderQuestsSidebar();
  }
  renderGradeBanner(res);
}

function switchCompareView(which) {
  if (!lastGrade) return;
  compareView = which;
  const isAct = which === 'actual';
  document.getElementById('showActual').classList.toggle('active', isAct);
  document.getElementById('showActual').setAttribute('aria-pressed', String(isAct));
  document.getElementById('showExpected').classList.toggle('active', !isAct);
  document.getElementById('showExpected').setAttribute('aria-pressed', String(!isAct));

  if (isAct) {
    if (lastGrade.error) showError(lastGrade.error);
    else {
      document.getElementById('errorBox').hidden = true;
      renderTable(lastGrade.actual.columns, lastGrade.actual.rows);
      renderResultStatus({ kind: 'SELECT', rows: lastGrade.actual.rows, elapsedMs: lastGrade.elapsedMs });
    }
  } else {
    document.getElementById('errorBox').hidden = true;
    renderTable(lastGrade.expected.columns, lastGrade.expected.rows);
    document.getElementById('resultStatus').textContent = t('tabExpected') + ' · ' + lastGrade.expected.rows.length + ' ' + t('rowsUnit');
    document.getElementById('resultTime').textContent = '';
  }
}

async function copyCsv() {
  const sourceData = (compareView === 'expected' && lastGrade?.expected) ? lastGrade.expected : lastOutput;
  if (!sourceData || !sourceData.columns?.length) return;
  const esc = v => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  };
  const csv = [sourceData.columns.map(esc).join(','), ...sourceData.rows.map(r => r.map(esc).join(','))].join('\n');
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(csv);
      showToast(t('csvCopied'));
      return;
    }
  } catch {}
  showToast(t('csvFailed'));
}

async function shareProgress(fromPassBanner = false) {
  const solved = solvedSet.size;
  const pct = Math.round((solved / SQL_CHALLENGES.length) * 100);
  const ch = getActiveQuest();
  const summary = fromPassBanner
    ? t('shareChallengePass', { id: ch.id, title: pickLocalized(ch.title), solved })
    : t('shareSummary', { solved, pct });
  const shareUrl = location.origin.startsWith('http') ? location.origin + location.pathname : '';
  const text = shareUrl ? summary + '\n' + shareUrl : summary;

  if (navigator.share) {
    try {
      await navigator.share({ title: t('appName'), text: summary, ...(shareUrl ? { url: shareUrl } : {}) });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t('shareCopied'));
      return;
    }
  } catch {}
  showToast(summary);
}

function exportJsonBackup() {
  const payload = {
    app: 'sql-sandbox',
    schemaVersion: 1,
    release: RELEASE,
    exportedAt: new Date().toISOString(),
    solved: [...solvedSet].sort((a, b) => a - b),
    history: queryHistory,
    activeDbId,
    activeQuestId
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = 'sql-sandbox-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(t('exportDone'));
}

function handleImportFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result || ''));
      if (!data || data.app !== 'sql-sandbox' || !Array.isArray(data.solved)) {
        throw Error('Invalid schema');
      }
      const validSolved = data.solved.filter(n => Number.isInteger(n) && n >= 1 && n <= SQL_CHALLENGES.length);
      solvedSet = new Set(validSolved);
      if (Array.isArray(data.history)) {
        queryHistory = data.history.filter(s => typeof s === 'string' && s.trim()).slice(0, MAX_HISTORY);
      }
      saveState();
      renderHistory();
      renderQuestsSidebar();
      showToast(t('importDone', { count: solvedSet.size }));
    } catch {
      showToast(t('importInvalid'));
    }
  };
  reader.readAsText(file);
}

function wireEvents() {
  document.getElementById('modeSandbox').addEventListener('click', () => setMode('sandbox'));
  document.getElementById('modeChallenges').addEventListener('click', () => setMode('challenges'));

  document.getElementById('tabQuery').addEventListener('click', () => setMobileView('query'));
  document.getElementById('tabSchema').addEventListener('click', () => setMobileView('schema'));
  document.getElementById('tabQuests').addEventListener('click', () => setMobileView('quests'));

  document.getElementById('language').addEventListener('change', e => {
    const val = e.target.value;
    manualLang = val;
    if (val) safeSet(STORAGE_KEY_LANG, val);
    else safeRemove(STORAGE_KEY_LANG);
    applyLanguage(val || detectLanguage(navigator.languages, navigator.language));
  });

  document.getElementById('shareBtn').addEventListener('click', () => shareProgress(false));
  document.getElementById('gradeShare').addEventListener('click', () => shareProgress(true));

  const dialog = document.querySelector('dialog');
  document.getElementById('help').addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
  });

  document.getElementById('dbSelect').addEventListener('change', e => {
    switchDatabase(e.target.value, mode === 'sandbox');
  });

  const resetBtn = document.getElementById('resetDb');
  resetBtn.addEventListener('click', () => {
    if (!resetBtn.classList.contains('armed')) {
      resetBtn.classList.add('armed');
      resetBtn.textContent = t('resetDbConfirm');
      clearTimeout(resetArmedTimer);
      resetArmedTimer = setTimeout(() => {
        resetBtn.classList.remove('armed');
        resetBtn.textContent = t('resetDb');
      }, 3500);
      return;
    }
    clearTimeout(resetArmedTimer);
    resetBtn.classList.remove('armed');
    resetBtn.textContent = t('resetDb');
    workingDbs[activeDbId] = SqlEngine.cloneDb(SQL_DATASETS[activeDbId]);
    renderSchema();
    showToast(t('dbResetDone'));
  });

  for (const chip of document.querySelectorAll('.chip[data-insert]')) {
    chip.addEventListener('click', () => insertAtCursor(chip.dataset.insert));
  }

  const input = document.getElementById('sqlInput');
  input.addEventListener('input', updateEditorStats);
  input.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (mode === 'challenges') checkCurrentQuest();
      else executeCurrentQuery(true);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      insertAtCursor('  ');
    }
  });

  document.getElementById('formatBtn').addEventListener('click', () => {
    input.value = SqlEngine.formatSql(input.value);
    updateEditorStats();
  });
  document.getElementById('exampleBtn').addEventListener('click', () => {
    input.value = SQL_DATASETS[activeDbId].defaultQuery;
    updateEditorStats();
    executeCurrentQuery(false);
  });
  document.getElementById('clearBtn').addEventListener('click', () => {
    if (!input.value) return;
    lastClearedSql = input.value;
    input.value = '';
    updateEditorStats();
    showToast(t('editorCleared'), true);
  });
  document.getElementById('toastUndo').addEventListener('click', () => {
    if (lastClearedSql) {
      input.value = lastClearedSql;
      lastClearedSql = '';
      updateEditorStats();
      hideToast();
      showToast(t('restored'));
    }
  });

  document.getElementById('primaryAction').addEventListener('click', () => {
    if (mode === 'challenges') checkCurrentQuest();
    else executeCurrentQuery(true);
  });
  document.getElementById('runSecondary').addEventListener('click', () => executeCurrentQuery(true));

  document.getElementById('copyCsv').addEventListener('click', copyCsv);
  document.getElementById('showActual').addEventListener('click', () => switchCompareView('actual'));
  document.getElementById('showExpected').addEventListener('click', () => switchCompareView('expected'));

  document.getElementById('prevQuest').addEventListener('click', () => loadQuest(activeQuestId - 1, true));
  document.getElementById('nextQuest').addEventListener('click', () => loadQuest(activeQuestId + 1, true));
  document.getElementById('gradeNext').addEventListener('click', () => loadQuest(activeQuestId + 1, true));

  document.getElementById('hintBtn').addEventListener('click', () => {
    const box = document.getElementById('hintBox');
    box.hidden = !box.hidden;
    document.getElementById('hintBtn').setAttribute('aria-expanded', String(!box.hidden));
  });
  document.getElementById('solutionBtn').addEventListener('click', () => {
    const box = document.getElementById('solutionBox');
    box.hidden = !box.hidden;
    document.getElementById('solutionBtn').setAttribute('aria-expanded', String(!box.hidden));
    document.getElementById('solutionBtn').textContent = box.hidden ? t('solutionBtn') : t('solutionHide');
  });
  document.getElementById('useSolution').addEventListener('click', () => {
    input.value = getActiveQuest().solution;
    updateEditorStats();
    input.focus();
  });

  document.getElementById('exportJson').addEventListener('click', exportJsonBackup);
  const importFile = document.getElementById('importFile');
  document.getElementById('importJson').addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', e => {
    handleImportFile(e.target.files?.[0]);
    importFile.value = '';
  });

  document.addEventListener('keydown', e => {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (e.key === '?' && tag !== 'textarea' && tag !== 'input' && !dialog.open) {
      e.preventDefault();
      dialog.showModal();
    }
  });

  window.addEventListener('error', () => {
    showToast(currentLang === 'zh-TW' ? '發生預期外錯誤，可重新載入頁面。' : 'Unexpected error. Reload to recover.');
  });
  window.addEventListener('unhandledrejection', () => {
    showToast(currentLang === 'zh-TW' ? '操作未完成，請再試一次。' : 'Action failed. Please try again.');
  });
}

function boot() {
  initDatabases();
  loadState();
  const initialLang = resolveInitialLanguage();
  populateLanguageSelect();
  wireEvents();
  document.getElementById('dbSelect').value = activeDbId;
  applyLanguage(initialLang);

  // Check optional safe hash deep-link (#quest=1..50 or #db=campus)
  const hash = location.hash ? new URLSearchParams(location.hash.slice(1)) : null;
  if (hash?.get('db') && Object.hasOwn(SQL_DATASETS, hash.get('db'))) {
    activeDbId = hash.get('db');
    document.getElementById('dbSelect').value = activeDbId;
  }
  const questParam = hash?.get('quest') ? parseInt(hash.get('quest'), 10) : NaN;
  if (Number.isInteger(questParam) && questParam >= 1 && questParam <= SQL_CHALLENGES.length) {
    activeQuestId = questParam;
    setMode('challenges');
    loadQuest(questParam, true);
  } else {
    document.getElementById('sqlInput').value = SQL_DATASETS[activeDbId].defaultQuery;
    updateEditorStats();
    executeCurrentQuery(false);
  }
}

boot();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();

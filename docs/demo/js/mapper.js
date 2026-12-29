const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const SOURCE_LABELS = { ynab_history: 'YNAB History', ynab_current: 'Current YNAB', projectionlab: 'ProjectionLab', payroll: 'Payroll' };
const CONTEXT_LABELS = { 'expense-event': 'planned expense line', 'asset-derived': 'asset carrying cost', deduction: 'payroll deduction', tax: 'payroll tax' };
const SOURCE_ORDER = ['ynab_history', 'ynab_current', 'projectionlab', 'payroll'];

const state = {
  discovered: [],
  unassigned: [],   // source categories awaiting assignment: {raw_name, source, source_context, notes}
  entries: [],       // the full working list of MAPPED entries only (what gets saved/published)
  extraGroups: [],    // group names created via the dialog, still empty
  extraCats: [],       // {group, name} categories created via the dialog, still empty
  open: {},             // per-group collapse state, keyed by group name
  history: [], lastAction: '',   // undo, capped at 50 -- see commit()
  source: '*',
  draggingKind: null,   // 'unassigned' | 'entry' | null -- drives the un-map affordance
  dialog: null, dialogName: '', dialogGroup: '', dialogError: '', noteText: '',
};

let dragging = null; // {kind: 'unassigned' | 'entry', obj} -- same-page drag state; no dataTransfer payload needed
let editingEntry = null; // the entry object the note dialog is currently open for

// -- identity helpers ----------------------------------------------
function norm(value) { return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase(); }
function entryKey(item) { return [norm(item.source), norm(item.source_context), norm(item.raw_name)].join(String.fromCharCode(0)); }

// Every list sorts alphabetically so a category is easy to find.
function byLocale(a, b) { return String(a ?? '').localeCompare(String(b ?? ''), undefined, { sensitivity: 'base' }); }
function byRawName(a, b) { return byLocale(a.raw_name, b.raw_name); }

function label(src) {
  if (SOURCE_LABELS[src]) return SOURCE_LABELS[src];
  return String(src).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
// source_context is shown alongside its source label -- for YNAB it's already
// a readable category-group name, for the other three sources it's an
// internal token (e.g. "expense-event") that CONTEXT_LABELS translates. An
// unknown context falls through to its raw value; an empty one drops the em
// dash entirely.
function contextLabel(context) { return CONTEXT_LABELS[context] || context; }
function ctxText(item) {
  const c = contextLabel(item.source_context);
  return label(item.source) + (c ? ' — ' + c : '');
}
function isSeed(item) { return /auto-seeded/.test(item.notes || ''); }

// Looks up a row's underlying state object from its plain source/context/
// raw-name data attributes -- NOT by round-tripping entryKey()'s null-
// character-joined identity string through a data-key attribute, because
// HTML attribute parsing replaces null characters with U+FFFD, silently
// breaking any exact-string comparison against a freshly computed entryKey()
// (this broke Unassign and note editing in the old two-tab page).
function itemFromRow(row) { return { source: row.dataset.source, source_context: row.dataset.context, raw_name: row.dataset.raw }; }
function findMappedByRow(row) { const key = entryKey(itemFromRow(row)); return state.entries.find((e) => entryKey(e) === key); }
function findUnassignedByRow(row) { const key = entryKey(itemFromRow(row)); return state.unassigned.find((u) => entryKey(u) === key); }

// -- taxonomy: entries + the empty nodes created via the dialogs -----------
function computeTaxonomy() {
  const map = new Map(); // group -> Map(category-or-'' -> [entries])
  const need = (g) => { if (!map.has(g)) map.set(g, new Map()); return map.get(g); };
  for (const g of state.extraGroups) need(g);
  for (const c of state.extraCats) { const cats = need(c.group); if (!cats.has(c.name)) cats.set(c.name, []); }
  for (const e of state.entries) {
    if (!e.normalized_group) continue;
    const cats = need(e.normalized_group);
    const k = e.normalized_category || '';
    if (!cats.has(k)) cats.set(k, []);
    cats.get(k).push(e);
  }
  return map;
}

// Sources are discovered from the data, never hard-coded -- a new source in
// category-mapping.json shows up as a filter chip automatically. Known
// sources render in SOURCE_ORDER; anything else is appended alphabetically.
function computeSources() {
  const seen = [];
  for (const x of state.unassigned.concat(state.entries)) {
    if (x.source && !seen.includes(x.source)) seen.push(x.source);
  }
  const known = SOURCE_ORDER.filter((s) => seen.includes(s));
  const rest = seen.filter((s) => !known.includes(s)).sort(byLocale);
  return known.concat(rest);
}

// -- bootstrap ---------------------------------------------------------
function loadState() {
  const saved = DemoStore.load();
  const data = { discovered: DemoData.DISCOVERED, draft: saved.draft && { entries: saved.draft }, published: { entries: saved.published } };
  state.discovered = data.discovered || [];
  const draftEntries = (data.draft && data.draft.entries) || [];
  const publishedEntries = (data.published && data.published.entries) || [];
  const source = (draftEntries.length ? draftEntries : publishedEntries).map((e) => ({ ...e }));

  // Only entries with a normalized_group actually count as "mapped" -- an
  // entry saved with normalized_group: null (e.g. from an older session) is
  // treated the same as never having been mapped at all, and its notes (if
  // any) carry over to the unassigned row so they aren't silently dropped.
  const mapped = [];
  const notesByKey = new Map();
  for (const entry of source) {
    if (entry.normalized_group) mapped.push(entry);
    else notesByKey.set(entryKey(entry), entry.notes || '');
  }
  state.entries = mapped;
  const mappedKeys = new Set(mapped.map(entryKey));
  state.unassigned = state.discovered
    .filter((item) => !mappedKeys.has(entryKey(item)))
    .map((item) => ({
      raw_name: item.raw_name, source: item.source, source_context: item.source_context,
      notes: notesByKey.get(entryKey(item)) || '',
    }));

  renderAll();
  setStatus('Loaded.');
}

// -- undo: one code path for every mutation (assign, move, un-map, create) --
function commit(action, mutate) {
  const snapshot = { unassigned: state.unassigned, entries: state.entries, extraGroups: state.extraGroups, extraCats: state.extraCats, lastAction: state.lastAction };
  Object.assign(state, mutate());
  $('published-banner').hidden = true;
  state.history.push(snapshot);
  if (state.history.length > 50) state.history.shift();
  state.lastAction = action;
}

function doUndo() {
  if (!state.history.length) return;
  const prev = state.history.pop();
  state.unassigned = prev.unassigned;
  state.entries = prev.entries;
  state.extraGroups = prev.extraGroups;
  state.extraCats = prev.extraCats;
  state.lastAction = prev.lastAction;
  renderAll();
}

// One function handles every drag direction (unassigned -> group/category,
// or an already-mapped entry being MOVED to a different group/category) --
// which list `obj` currently lives in doesn't matter, since removing it from
// both is a no-op wherever it isn't.
function doAssign(kind, obj, group, category) {
  const where = group + (category ? ' / ' + category : '');
  const action = (kind === 'entry' ? 'moved ' : 'assigned ') + obj.raw_name + ' → ' + where;
  commit(action, () => ({
    unassigned: state.unassigned.filter((u) => u !== obj),
    entries: state.entries.filter((e) => e !== obj).concat([{
      raw_name: obj.raw_name, source: obj.source, source_context: obj.source_context,
      notes: obj.notes || '', normalized_group: group, normalized_category: category || null,
    }]),
  }));
  renderAll();
}

function doUnassign(entry) {
  commit('unassigned ' + entry.raw_name, () => ({
    entries: state.entries.filter((e) => e !== entry),
    unassigned: state.unassigned.concat([{ raw_name: entry.raw_name, source: entry.source, source_context: entry.source_context, notes: entry.notes || '' }]),
  }));
  renderAll();
}

function doCreateGroup(name) {
  commit('created group ' + name, () => ({ extraGroups: state.extraGroups.concat([name]) }));
  state.open[name] = true;
  renderAll();
}

function doCreateCategory(group, name) {
  commit('created category ' + group + ' / ' + name, () => ({ extraCats: state.extraCats.concat([{ group, name }]) }));
  state.open[group] = true;
  renderAll();
}

// -- drag affordance: NOT a full re-render -- rebuilding the left/right row
// DOM mid-drag can remove the dragged element and cancel the drag in some
// browsers, so this only ever toggles a class/hidden attr on static shell
// elements that never get replaced.
function setDragging(kind) {
  state.draggingKind = kind;
  const active = kind === 'entry';
  $('left-panel').classList.toggle('unmapping', active);
  $('unmap-banner').hidden = !active;
}

function onDocumentDragStart(event) {
  const unassignedRow = event.target.closest('.unassigned-row');
  const entryRow = event.target.closest('.entry-row');
  if (unassignedRow) {
    const item = findUnassignedByRow(unassignedRow);
    if (!item) return;
    dragging = { kind: 'unassigned', obj: item };
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', 'unassigned');
    setDragging('unassigned');
  } else if (entryRow) {
    const entry = findMappedByRow(entryRow);
    if (!entry) return;
    dragging = { kind: 'entry', obj: entry };
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', 'entry');
    setDragging('entry');
  }
}
function onDocumentDragEnd() { dragging = null; setDragging(null); }

function leftPanelDrop(event) {
  event.preventDefault();
  // Unassigned row -> left panel is a no-op; only an already-mapped entry
  // dropped back onto the left panel un-maps.
  if (!dragging || dragging.kind !== 'entry') { dragging = null; setDragging(null); return; }
  const entry = dragging.obj;
  dragging = null;
  setDragging(null);
  doUnassign(entry);
}

let lastDragoverTarget = null;
function clearDragoverHighlights() {
  $('right-scroll').querySelectorAll('.dragover, .group-dragover').forEach((el) => el.classList.remove('dragover', 'group-dragover'));
}
function rightScrollDragover(event) {
  const card = event.target.closest('.category-card');
  const group = event.target.closest('.group');
  const target = card || group;
  if (!target) return;
  event.preventDefault();
  if (target !== lastDragoverTarget) {
    clearDragoverHighlights();
    target.classList.add(card ? 'dragover' : 'group-dragover');
    lastDragoverTarget = target;
  }
}
function rightScrollDragleave(event) {
  if (!$('right-scroll').contains(event.relatedTarget)) { clearDragoverHighlights(); lastDragoverTarget = null; }
}
function rightScrollDrop(event) {
  event.preventDefault();
  clearDragoverHighlights();
  lastDragoverTarget = null;
  if (!dragging) return;
  // A category card wins over its enclosing group -- dropped-on-card assigns
  // at category level, dropped-anywhere-else-in-the-group assigns at group
  // level. Delegation + closest() gives this priority without needing real
  // stopPropagation between two separately bound listeners.
  const card = event.target.closest('.category-card');
  const group = event.target.closest('.group');
  const drag = dragging;
  dragging = null;
  setDragging(null);
  if (card) doAssign(drag.kind, drag.obj, card.dataset.group, card.dataset.category || null);
  else if (group) doAssign(drag.kind, drag.obj, group.dataset.group, null);
}

function rightScrollClick(event) {
  const header = event.target.closest('.group-header');
  if (header) {
    const groupEl = header.closest('.group');
    const name = header.dataset.group;
    const currentlyOpen = groupEl.classList.contains('open');
    state.open[name] = !currentlyOpen;
    renderRightPanel();
    return;
  }
  const unassignBtn = event.target.closest('.unassign-btn');
  if (unassignBtn) {
    const entry = findMappedByRow(unassignBtn.closest('.entry-row'));
    if (entry) doUnassign(entry);
    return;
  }
  const noteIcon = event.target.closest('.note-icon');
  if (noteIcon) {
    const entry = findMappedByRow(noteIcon.closest('.entry-row'));
    if (entry) openNoteDialog(entry);
  }
}

// -- rendering ---------------------------------------------------------
function renderAll() {
  renderHeader();
  renderSourceSeg();
  renderUndo();
  renderLeftPanel();
  renderRightPanel();
}

function renderHeader() {
  const total = state.unassigned.length + state.entries.length;
  const mapped = state.entries.length;
  const pct = total ? Math.round((mapped / total) * 100) : 100;
  $('mapped-count').textContent = mapped;
  $('total-count').textContent = total;
  $('progress-fill').style.width = pct + '%';

  const unassignedLen = state.unassigned.length;
  const reasonEl = $('publish-reason');
  if (unassignedLen > 0) {
    reasonEl.hidden = false;
    reasonEl.textContent = unassignedLen + (unassignedLen === 1 ? ' category still needs' : ' categories still need') + ' mapping.';
  } else {
    reasonEl.hidden = true;
  }
  $('publish-btn').disabled = unassignedLen > 0;
  $('finish-btn').disabled = unassignedLen === 0;
}

function renderSourceSeg() {
  const sources = computeSources();
  const options = [{ key: '*', label: 'All sources' }].concat(sources.map((s) => ({ key: s, label: label(s) })));
  $('source-seg').innerHTML = options.map((opt) => (
    `<label class="seg-opt"><input type="radio" name="srcfilter" value="${esc(opt.key)}" ${state.source === opt.key ? 'checked' : ''}>${esc(opt.label)}</label>`
  )).join('');
  $('source-seg').querySelectorAll('input[type=radio]').forEach((radio) => {
    radio.addEventListener('change', () => {
      state.source = radio.value;
      renderLeftPanel();
      renderRightPanel();
    });
  });
}

function renderUndo() {
  $('undo-btn').disabled = state.history.length === 0;
  const hintEl = $('undo-hint');
  if (state.lastAction) {
    hintEl.hidden = false;
    hintEl.textContent = 'Last: ' + state.lastAction;
  } else {
    hintEl.hidden = true;
  }
}

function currentQuery() { return $('search-input').value.trim().toLowerCase(); }
function matches(query, ...parts) { return !query || parts.some((p) => String(p ?? '').toLowerCase().includes(query)); }

function renderLeftPanel() {
  const query = currentQuery();
  const sourceFilter = state.source;
  const srcOk = (x) => sourceFilter === '*' || x.source === sourceFilter;
  const sources = computeSources();

  $('unassigned-count').textContent = state.unassigned.length;
  const leftRows = state.unassigned.filter((x) => srcOk(x) && matches(query, x.raw_name, label(x.source), x.source_context));
  const sections = [];
  for (const s of sources) {
    const items = leftRows.filter((x) => x.source === s).sort(byRawName);
    if (!items.length) continue;
    sections.push(`<div class="left-section">
      <div class="left-section-header"><span>${esc(label(s))} · ${items.length}</span><div class="spacer"></div><span class="az-label">A–Z</span></div>
      ${items.map(unassignedRowHtml).join('')}
    </div>`);
  }
  const emptyMessage = state.unassigned.length === 0
    ? 'Nothing left to assign. Publish is unlocked.'
    : 'No unassigned categories match this search or source filter.';
  $('left-scroll').innerHTML = sections.join('') || `<div class="left-empty-msg">${esc(emptyMessage)}</div>`;
}

function unassignedRowHtml(item) {
  return `<div class="unassigned-row" draggable="true" data-source="${esc(item.source)}" data-context="${esc(item.source_context)}" data-raw="${esc(item.raw_name)}">
    <span class="seed-mark ${isSeed(item) ? 'seed' : ''}"></span>
    <div class="unassigned-text">
      <div class="unassigned-name">${esc(item.raw_name)}</div>
      <div class="unassigned-ctx">${esc(ctxText(item))}</div>
    </div>
    <button class="map-btn btn" type="button" aria-label="Map ${esc(item.raw_name)}">Map</button>
  </div>`;
}

function renderRightPanel() {
  const query = currentQuery();
  const sourceFilter = state.source;
  const srcOk = (x) => sourceFilter === '*' || x.source === sourceFilter;
  const hit = (...parts) => matches(query, ...parts);

  const tax = computeTaxonomy();
  const names = [...tax.keys()].sort(byLocale);
  const catCount = names.reduce((n, g) => n + [...tax.get(g).keys()].filter((k) => k).length, 0);
  $('taxonomy-summary').textContent = `${names.length} groups · ${catCount} categories · ${state.entries.length} source categories`;

  const isFiltered = !!query || sourceFilter !== '*';
  const groupsHtml = [];
  for (const name of names) {
    const cats = tax.get(name);
    const keys = [...cats.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : byLocale(a, b)));
    const groupNameHit = hit(name);
    const catList = [];
    for (const k of keys) {
      const rawRows = cats.get(k);
      const rows = rawRows.filter((e) => srcOk(e) && (groupNameHit || hit(k, e.raw_name, label(e.source), e.source_context)));
      // A category counts as "declared" (shows even with zero matching rows)
      // if it's a genuinely empty node, or the group/category name itself
      // matched the search -- and even then, an empty declared category only
      // shows under "All sources" (there's no source to match it against).
      const declared = rawRows.length === 0 || groupNameHit || hit(k);
      if (rows.length || (declared && sourceFilter === '*')) {
        catList.push({ key: k, rows: rows.sort(byRawName) });
      }
    }
    const groupVisible = (!query && sourceFilter === '*') || groupNameHit || catList.some((c) => c.rows.length);
    if (!groupVisible) continue;
    const shown = catList.reduce((n, c) => n + c.rows.length, 0);
    const totalInGroup = keys.reduce((n, k) => n + cats.get(k).length, 0);
    const namedCats = keys.filter((k) => k).length;
    const openNow = !!state.open[name] || (isFiltered && shown > 0);
    groupsHtml.push(groupHtml(name, catList, { openNow, shown, totalInGroup, namedCats }));
  }
  $('right-scroll').innerHTML = groupsHtml.join('') || '<p class="empty-msg">No groups match this filter.</p>';
}

function groupHtml(name, catList, meta) {
  const { openNow, shown, totalInGroup, namedCats } = meta;
  const summary = `${namedCats}${namedCats === 1 ? ' category' : ' categories'} · ${shown === totalInGroup ? totalInGroup + ' source' : shown + ' of ' + totalInGroup + ' source'}`;
  const badge = state.extraGroups.includes(name) ? '<span class="badge-new">New</span>' : '';
  const catsHtml = catList.map((c) => categoryHtml(name, c)).join('');
  const body = openNow
    ? `<div class="group-body">${catsHtml || '<p class="empty-msg-inline">No categories yet. Drop a source category on the group name to map it at group level, or add a category.</p>'}</div>`
    : '';
  return `<div class="group ${openNow ? 'open' : ''}" data-group="${esc(name)}">
    <div class="group-header" data-group="${esc(name)}" role="button" tabindex="0" aria-expanded="${openNow}">
      <span class="caret ${openNow ? 'open' : ''}">▸</span>
      <span class="group-name">${esc(name)}</span>
      ${badge}
      <div class="spacer"></div>
      <span class="group-summary">${summary}</span>
    </div>
    ${body}
  </div>`;
}

function categoryHtml(group, cat) {
  const isAggregate = !cat.key;
  const title = isAggregate ? 'Group-level aggregate' : cat.key;
  const rowsHtml = cat.rows.map(entryRowHtml).join('');
  const emptyHtml = cat.rows.length === 0 ? '<div class="cat-empty-msg">Empty. Drop a source category here.</div>' : '';
  return `<div class="category-card ${isAggregate ? 'aggregate' : ''}" data-group="${esc(group)}" data-category="${esc(cat.key)}">
    <div class="category-header">
      <span class="category-title">${esc(title)}</span>
      ${isAggregate ? '<span class="badge-aggregate">Aggregate</span>' : ''}
      <div class="spacer"></div>
      <span class="category-count">${cat.rows.length} source</span>
    </div>
    ${rowsHtml}
    ${emptyHtml}
  </div>`;
}

function entryRowHtml(entry) {
  const hasNote = !!entry.notes;
  // The title attribute gives a quick native-tooltip preview on hover; the
  // note icon is always clickable (add a note when there isn't one yet, edit
  // or clear it when there is) via openNoteDialog().
  const titleAttr = ` title="${esc(hasNote ? entry.notes : 'Click to add a note')}"`;
  return `<div class="entry-row" draggable="true" data-source="${esc(entry.source)}" data-context="${esc(entry.source_context)}" data-raw="${esc(entry.raw_name)}">
    <span class="seed-mark ${isSeed(entry) ? 'seed' : ''}"></span>
    <span class="entry-name">${esc(entry.raw_name)}</span>
    <span class="entry-ctx">${esc(ctxText(entry))}</span>
    <div class="spacer"></div>
    <span role="button" tabindex="0" aria-label="Note" class="note-icon ${hasNote ? 'has-note' : ''}"${titleAttr}>N</span>
    <button class="unassign-btn btn" type="button">Unassign</button>
  </div>`;
}

// -- create-group / create-category dialog ---------------------------------
function openDialog(kind) {
  if (kind === 'category') {
    const names = [...computeTaxonomy().keys()].sort(byLocale);
    // Seed the parent group into STATE (not just the render output) so the
    // select's visible default is what submitDialog() actually reads --
    // reading the default only at render time left submitDialog() seeing an
    // empty group even though the select visibly showed one.
    state.dialogGroup = state.dialogGroup || names[0] || '';
  }
  state.dialog = kind;
  state.dialogName = '';
  state.dialogError = '';
  renderDialog();
}

function closeDialog() {
  state.dialog = null;
  state.dialogName = '';
  state.dialogError = '';
  state.noteText = '';
  editingEntry = null;
  $('dialog-root').innerHTML = '';
}

function showDialogError(message) {
  state.dialogError = message;
  const errEl = $('dialog-error');
  errEl.textContent = message;
  errEl.hidden = false;
}

function renderDialog() {
  const isCategory = state.dialog === 'category';
  const groupNames = [...computeTaxonomy().keys()].sort(byLocale);
  const title = isCategory ? 'New normalized category' : 'New normalized group';
  const fieldLabel = isCategory ? 'Category name' : 'Group name';
  const placeholder = isCategory ? 'e.g. Groceries' : 'e.g. Household';
  const submitLabel = isCategory ? 'Add category' : 'Add group';
  $('dialog-root').innerHTML = `<div class="dialog-backdrop" id="dialog-backdrop">
    <div class="dialog" id="dialog-box">
      <div class="dialog-head">
        <div class="dialog-kicker">Normalized taxonomy</div>
        <div class="dialog-title">${esc(title)}</div>
      </div>
      <div class="dialog-body">
        ${isCategory ? `<div class="field">
          <label>Parent group</label>
          <select class="input" id="dialog-group-select">
            ${groupNames.map((n) => `<option value="${esc(n)}" ${n === state.dialogGroup ? 'selected' : ''}>${esc(n)}</option>`).join('')}
          </select>
        </div>` : ''}
        <div class="field">
          <label>${esc(fieldLabel)}</label>
          <input class="input" type="text" id="dialog-name-input" placeholder="${esc(placeholder)}" value="${esc(state.dialogName)}">
        </div>
        <div class="dialog-error" id="dialog-error" ${state.dialogError ? '' : 'hidden'}>${esc(state.dialogError)}</div>
      </div>
      <div class="dialog-actions">
        <span class="dialog-note">Added to your working copy only.</span>
        <div class="spacer"></div>
        <button class="btn btn-secondary" type="button" id="dialog-cancel-btn">Cancel</button>
        <button class="btn btn-primary" type="button" id="dialog-submit-btn" ${state.dialogName.trim() ? '' : 'disabled'}>${esc(submitLabel)}</button>
      </div>
    </div>
  </div>`;

  $('dialog-backdrop').addEventListener('click', () => closeDialog());
  $('dialog-box').addEventListener('click', (event) => event.stopPropagation());
  $('dialog-cancel-btn').addEventListener('click', () => closeDialog());
  $('dialog-submit-btn').addEventListener('click', () => submitDialog());
  const nameInput = $('dialog-name-input');
  nameInput.addEventListener('input', () => {
    state.dialogName = nameInput.value;
    state.dialogError = '';
    $('dialog-error').hidden = true;
    $('dialog-submit-btn').disabled = !nameInput.value.trim();
  });
  nameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') submitDialog();
    if (event.key === 'Escape') closeDialog();
  });
  const groupSelect = $('dialog-group-select');
  if (groupSelect) {
    groupSelect.addEventListener('change', () => {
      state.dialogGroup = groupSelect.value;
      state.dialogError = '';
      $('dialog-error').hidden = true;
    });
  }
  nameInput.focus();
}

function submitDialog() {
  const kind = state.dialog;
  const name = state.dialogName.trim();
  if (!name) return;
  const tax = computeTaxonomy();
  if (kind === 'group') {
    if (tax.has(name)) { showDialogError(`A group named "${name}" already exists.`); return; }
    doCreateGroup(name);
  } else {
    const groupSelect = $('dialog-group-select');
    const group = (groupSelect ? groupSelect.value : state.dialogGroup) || [...tax.keys()].sort(byLocale)[0];
    if (!group) { showDialogError('Create a group first.'); return; }
    if (tax.has(group) && tax.get(group).has(name)) { showDialogError(`"${group}" already has a category named "${name}".`); return; }
    doCreateCategory(group, name);
  }
  closeDialog();
}

// -- per-entry note dialog ---------------------------------------------
// Notes are free text attached to one mapped source category (visible via
// the entry row's "N" icon). Editing a note is a metadata edit, not a
// structural move, so -- like the old two-tab page's notes field -- it
// deliberately does not go through commit()/doUndo(); only assign, move,
// un-map, and group/category creation are undoable.
function openNoteDialog(entry) {
  editingEntry = entry;
  state.dialog = 'note';
  state.noteText = entry.notes || '';
  renderNoteDialog();
}

function renderNoteDialog() {
  const entry = editingEntry;
  $('dialog-root').innerHTML = `<div class="dialog-backdrop" id="dialog-backdrop">
    <div class="dialog" id="dialog-box">
      <div class="dialog-head">
        <div class="dialog-kicker">Source category note</div>
        <div class="dialog-title">${esc(entry.raw_name)}</div>
      </div>
      <div class="dialog-body">
        <div class="field">
          <label>Note</label>
          <textarea class="input" id="dialog-note-input" rows="4" placeholder="e.g. check this one again">${esc(state.noteText)}</textarea>
        </div>
      </div>
      <div class="dialog-actions">
        <span class="dialog-note">Added to your working copy only.</span>
        <div class="spacer"></div>
        <button class="btn btn-secondary" type="button" id="dialog-cancel-btn">Cancel</button>
        <button class="btn btn-primary" type="button" id="dialog-submit-btn">Save note</button>
      </div>
    </div>
  </div>`;

  $('dialog-backdrop').addEventListener('click', () => closeDialog());
  $('dialog-box').addEventListener('click', (event) => event.stopPropagation());
  $('dialog-cancel-btn').addEventListener('click', () => closeDialog());
  $('dialog-submit-btn').addEventListener('click', () => submitNoteDialog());
  const textarea = $('dialog-note-input');
  textarea.addEventListener('input', () => { state.noteText = textarea.value; });
  textarea.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDialog();
    // Enter alone stays a newline (notes are often multi-sentence); only the
    // Cmd/Ctrl+Enter chord submits, mirroring common multi-line-field convention.
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) submitNoteDialog();
  });
  textarea.focus();
  textarea.setSelectionRange(textarea.value.length, textarea.value.length);
}

function submitNoteDialog() {
  if (!editingEntry) { closeDialog(); return; }
  editingEntry.notes = state.noteText.trim();
  closeDialog();
  renderRightPanel();
}

// -- mapping without dragging, for touch screens and keyboards ------------
function openMapDialog(item) {
  if (!item) return;
  const tax = computeTaxonomy();
  const groups = [...tax.keys()].sort(byLocale);
  const categories = (g) => '<option value="">Whole group</option>' + [...(tax.get(g) || new Map()).keys()].filter(Boolean).sort(byLocale)
    .map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  $('dialog-root').innerHTML = `<div class="dialog-backdrop" id="dialog-backdrop"><div class="dialog" role="dialog" aria-modal="true" aria-label="Map a category">
    <div class="dialog-head"><div class="dialog-kicker">${esc(ctxText(item))}</div><div class="dialog-title">${esc(item.raw_name)}</div></div>
    <div class="dialog-body">
      <div class="field"><label for="map-group">Group</label><select class="input" id="map-group">${groups.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}</select></div>
      <div class="field"><label for="map-category">Category</label><select class="input" id="map-category">${categories(groups[0])}</select></div>
    </div>
    <div class="dialog-actions"><div class="spacer"></div>
      <button class="btn btn-secondary" type="button" id="dialog-cancel-btn">Cancel</button>
      <button class="btn btn-primary" type="button" id="dialog-submit-btn">Map it</button></div>
  </div></div>`;
  $('map-group').addEventListener('change', () => { $('map-category').innerHTML = categories($('map-group').value); });
  $('dialog-backdrop').addEventListener('click', (event) => { if (event.target.id === 'dialog-backdrop') closeDialog(); });
  $('dialog-backdrop').addEventListener('keydown', (event) => { if (event.key === 'Escape') closeDialog(); });
  $('dialog-cancel-btn').addEventListener('click', closeDialog);
  $('dialog-submit-btn').addEventListener('click', () => {
    const group = $('map-group').value, category = $('map-category').value;
    closeDialog();
    doAssign('unassigned', item, group, category || null);
  });
  $('map-group').focus();
}

// -- save draft / publish ---------------------------------------------------
function payload() {
  return state.entries.map((e) => ({
    raw_name: e.raw_name, source: e.source, source_context: e.source_context,
    normalized_group: e.normalized_group, normalized_category: e.normalized_category || null,
    notes: e.notes || '',
  }));
}

function saveDraft() {
  const kept = DemoStore.saveDraft(payload());
  setStatus(kept ? 'Draft saved in this browser. The reports still use the published map.' : 'This browser blocks storage, so the draft lasts only until you leave this page.');
}

function publish() {
  if (state.unassigned.length > 0) return;
  const kept = DemoStore.publish(payload());
  const banner = $('published-banner');
  banner.hidden = false;
  banner.innerHTML = kept
    ? 'Published. The reports now use your map. <a href="reconciliation.html">See the reconciliation</a> <a href="explorer.html">See the spending explorer</a>'
    : 'This browser blocks storage, so the reports can\u2019t pick up your map.';
  setStatus(kept ? 'Published.' : 'Not saved.');
}

/* For visitors who would rather skip to the result. */
function finishForMe() {
  const answers = new Map(DemoData.FULL_MAP.map((e) => [entryKey(e), e]));
  const added = state.unassigned.map((u) => ({ ...answers.get(entryKey(u)), notes: u.notes || '' }));
  if (!added.length) return;
  commit('mapped the remaining ' + added.length, () => ({ unassigned: [], entries: state.entries.concat(added) }));
  renderAll();
  setStatus('All mapped. Look them over, then publish.');
}

function setStatus(text) { $('status-text').textContent = text; }

// -- setup -------------------------------------------------------------
function setup() {
  $('save-draft-btn').addEventListener('click', saveDraft);
  $('publish-btn').addEventListener('click', publish);
  $('finish-btn').addEventListener('click', finishForMe);
  $('left-scroll').addEventListener('click', (event) => {
    const button = event.target.closest('.map-btn');
    if (button) openMapDialog(findUnassignedByRow(button.closest('.unassigned-row')));
  });
  $('right-scroll').addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.group-header, .note-icon')) { event.preventDefault(); event.target.click(); }
  });
  $('undo-btn').addEventListener('click', doUndo);
  $('collapse-all-btn').addEventListener('click', () => { state.open = {}; renderRightPanel(); });
  $('new-group-btn').addEventListener('click', () => openDialog('group'));
  $('new-category-btn').addEventListener('click', () => openDialog('category'));
  $('search-input').addEventListener('input', () => { renderLeftPanel(); renderRightPanel(); });

  $('right-scroll').addEventListener('click', rightScrollClick);
  $('right-scroll').addEventListener('dragover', rightScrollDragover);
  $('right-scroll').addEventListener('dragleave', rightScrollDragleave);
  $('right-scroll').addEventListener('drop', rightScrollDrop);

  $('left-panel').addEventListener('dragover', (event) => { if (dragging) event.preventDefault(); });
  $('left-panel').addEventListener('drop', leftPanelDrop);

  document.addEventListener('dragstart', onDocumentDragStart);
  document.addEventListener('dragend', onDocumentDragEnd);

  loadState();
}
setup();

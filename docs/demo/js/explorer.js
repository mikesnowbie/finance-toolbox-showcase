const published = DemoStore.load().published;
const MODEL = { transactions: DemoModel.explorerRows(DemoData.buildTransactions(), published), mapping: { entries_consulted: published.length } };
MODEL.coverage = {
  start: MODEL.transactions[MODEL.transactions.length - 1].date.slice(0, 7) + '-01', end: DemoData.AS_OF,
  source_budgets: [...new Set(MODEL.transactions.map((t) => t.source_budget))],
};
const ALL = MODEL.transactions;
const ALL_GROUPS = '__all_groups__';
const ALL_SOURCES = '__all_sources__';
const $ = (id) => document.getElementById(id);
const state = { selectedKey:null, selectedPeriod:null };
let searchTimer;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money = (value) => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
const shortMoney = (value) => value === 0 ? '—' : money(value);
const dateValue = (value) => new Date(value + 'T00:00:00');
const isoMonth = (date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
const isoDay = (date) => `${isoMonth(date)}-${String(date.getDate()).padStart(2,'0')}`;

function setup() {
  const { start, end } = MODEL.coverage;
  $('start-date').min = $('end-date').min = start; $('start-date').max = $('end-date').max = end;
  $('start-date').value = start; $('end-date').value = end;
  fillGroupFilter();
  fillSelect('source-filter', [{value:ALL_SOURCES,label:'All sources'}, ...MODEL.coverage.source_budgets]);
  $('mapping-count').textContent = MODEL.mapping.entries_consulted;
  $('coverage-text').textContent = `${start} through ${end}.`;
  DemoShell.unmappedNote($('unmapped-note'), published);
  document.querySelectorAll('input,select').forEach(el => {
    if (el.id === 'payee-search') return;
    el.addEventListener('input', () => {
      clearSelection();
      if (el.id === 'labels') fillGroupFilter();
      refresh();
    });
  });
  $('payee-search').addEventListener('input', () => {
    clearTimeout(searchTimer); clearSelection();
    searchTimer = setTimeout(refresh, 200);
  });
  $('matrix').addEventListener('click', event => {
    const cell = event.target.closest('.matrix-cell');
    if (!cell || !state.matrix) return;
    state.selectedKey = decodeURIComponent(cell.dataset.key);
    state.selectedPeriod = cell.dataset.period || null;
    $('matrix').querySelectorAll('.matrix-cell.selected').forEach(button => button.classList.remove('selected'));
    cell.classList.add('selected');
    renderTrend(state.matrix.active, state.matrix.settings, state.matrix.cols, state.matrix.values);
    renderDetail(state.matrix.active, state.matrix.settings);
  });
  document.querySelectorAll('[data-preset]').forEach(button => button.addEventListener('click', () => setPreset(button.dataset.preset)));
  $('reset').addEventListener('click', reset);
  $('clear-selection').addEventListener('click', () => { state.selectedKey = null; state.selectedPeriod = null; refresh(); });
  refresh();
}
function fillSelect(id, items) { const select = $(id); select.innerHTML = items.map(item => { const option=typeof item==='string'?{value:item,label:item}:item; return `<option value="${esc(option.value)}">${esc(option.label)}</option>`; }).join(''); }
function fillGroupFilter() { const labels=$('labels').value, groups=[...new Set(ALL.map(row => labels==='raw' ? (row.raw_group || 'Uncategorized') : row.group))].sort(); fillSelect('group-filter', [{value:ALL_GROUPS,label:'All groups'}, ...groups]); }
function clearSelection() { state.selectedKey = null; state.selectedPeriod = null; }
function reset() { $('start-date').value = MODEL.coverage.start; $('end-date').value = MODEL.coverage.end; $('grain').value = 'month'; $('level').value = 'group'; $('labels').value = 'normalized'; $('measure').value = 'outflow'; fillGroupFilter(); $('group-filter').value = ALL_GROUPS; $('source-filter').value = ALL_SOURCES; $('payee-search').value = ''; $('hide-inflow').checked = true; $('hide-uncategorized').checked = false; $('show-memos').checked = false; clearSelection(); refresh(); }
function setPreset(name) { const end = dateValue(MODEL.coverage.end); let start = dateValue(MODEL.coverage.start); let finish = end; if (name === 'ytd') start = new Date(end.getFullYear(),0,1); if (name === 'currentYear') { start = new Date(end.getFullYear(),0,1); finish = new Date(end.getFullYear(),11,31); if (finish > end) finish = end; } if (name === 'last12') { const monthDone = new Date(end.getFullYear(), end.getMonth(), end.getDate()+1).getDate() === 1; finish = monthDone ? end : new Date(end.getFullYear(), end.getMonth(), 0); start = new Date(finish.getFullYear(), finish.getMonth()-11, 1); } $('start-date').value = isoDay(start); $('end-date').value = isoDay(finish); state.selectedKey = state.selectedPeriod = null; refresh(); }
function currentSettings() { return { start:$('start-date').value, end:$('end-date').value, grain:$('grain').value, level:$('level').value, labels:$('labels').value, measure:$('measure').value, group:$('group-filter').value, source:$('source-filter').value, query:$('payee-search').value.trim().toLowerCase(), hideInflow:$('hide-inflow').checked, hideUncategorized:$('hide-uncategorized').checked, showMemos:$('show-memos').checked }; }
function rows(settings) { return ALL.filter(row => { const group=display(row,settings).group; return row.date >= settings.start && row.date <= settings.end && (settings.group === ALL_GROUPS || group === settings.group) && (settings.source === ALL_SOURCES || row.source_budget === settings.source) && (!settings.hideInflow || row.group !== 'Inflow') && (!settings.hideUncategorized || row.group !== DemoModel.UNMAPPED) && (!settings.query || row.payee.toLowerCase().includes(settings.query)); }); }
function display(row, settings) { return settings.labels === 'raw' ? {group:row.raw_group || 'Uncategorized', category:row.raw_category || 'Uncategorized'} : {group:row.group, category:row.category}; }
function keyFor(row, settings) { const d = display(row, settings); return settings.level === 'group' ? d.group : `${d.group}\u0001${d.category}`; }
function periodFor(row, grain) { return grain === 'year' ? row.date.slice(0,4) : row.date.slice(0,7); }
function periods(settings) { const start = dateValue(settings.start), end = dateValue(settings.end), out=[]; if (settings.grain === 'year') { for(let y=start.getFullYear(); y<=end.getFullYear(); y++) out.push(String(y)); } else { let point=new Date(start.getFullYear(),start.getMonth(),1); const last=new Date(end.getFullYear(),end.getMonth(),1); while(point<=last) { out.push(isoMonth(point)); point.setMonth(point.getMonth()+1); } } return out; }
function amount(row, measure) { return measure === 'count' ? 1 : (measure === 'net' ? row.outflow-row.inflow : row.outflow); }
function aggregate(active, settings) { const data = new Map(); for (const row of active) { const key=keyFor(row,settings), period=periodFor(row,settings.grain), id=`${key}\u0002${period}`; data.set(id,(data.get(id)||0)+amount(row,settings.measure)); } return data; }
function renderStats(active, settings) { const total=active.reduce((sum,row)=>sum+amount(row,settings.measure),0), categories=new Set(active.map(row=>keyFor(row,{...settings,level:'category'}))).size, groups=new Set(active.map(row=>display(row,settings).group)).size; const measureLabel=settings.measure==='count'?'transactions':settings.measure==='net'?'net outflow':'outflow'; $('stats').innerHTML = `<div class="stat"><span class="muted">Selected ${measureLabel}</span><strong>${settings.measure==='count'?total.toLocaleString():money(total)}</strong></div><div class="stat"><span class="muted">Transactions</span><strong>${active.length.toLocaleString()}</strong></div><div class="stat"><span class="muted">Categories</span><strong>${categories}</strong></div><div class="stat"><span class="muted">Category groups</span><strong>${groups}</strong></div>`; }
function renderMatrix(active, settings) { const cols=periods(settings), values=aggregate(active,settings); const labels=new Map(); for(const row of active) { const d=display(row,settings), key=keyFor(row,settings); labels.set(key,{group:d.group,category:d.category}); } const entries=[...labels.entries()].sort((a,b)=>a[1].group.localeCompare(b[1].group)||a[1].category.localeCompare(b[1].category)); const header=['<thead><tr><th>Category</th>',...cols.map(col=>`<th>${esc(col)}</th>`),'<th>Total</th></tr></thead>']; const body=[]; for(const [key,label] of entries) { const total=cols.reduce((sum,col)=>sum+(values.get(`${key}\u0002${col}`)||0),0); const rowClass=settings.level==='group'?'row-group':'row-sub'; const rowLabel=settings.level==='group'?label.group:`${label.group} › ${label.category}`; body.push(`<tr class="${rowClass}"><td class="row-label" title="${esc(rowLabel)}">${esc(rowLabel)}</td>`); for(const col of cols) { const value=values.get(`${key}\u0002${col}`)||0, selected=state.selectedKey===key&&state.selectedPeriod===col; body.push(`<td><button class="matrix-cell ${value===0?'zero':''} ${selected?'selected':''}" data-key="${encodeURIComponent(key)}" data-period="${col}">${settings.measure==='count'?(value||'—'):shortMoney(value)}</button></td>`); } body.push(`<td><button class="matrix-cell ${state.selectedKey===key&&!state.selectedPeriod?'selected':''}" data-key="${encodeURIComponent(key)}">${settings.measure==='count'?total.toLocaleString():money(total)}</button></td></tr>`); }
  $('matrix').innerHTML=header.join('')+`<tbody>${body.join('')||'<tr><td class="muted">No transactions match these filters.</td></tr>'}</tbody>`;
  $('matrix-heading').textContent=`${settings.labels==='raw'?'Raw YNAB':'Normalized'} ${settings.level==='group'?'category groups':'categories'} by ${settings.grain}`;
  $('matrix-note').textContent='Click a month/year cell for its supporting transactions; click a total to select the entire range.';
  state.matrix = { active, settings, cols, values };
  renderTrend(active,settings,cols,values);
}
function renderTrend(active,settings,cols,values) { const svg=$('trend'); if(!state.selectedKey) { svg.innerHTML=''; $('trend-label').textContent='Select a row to see its time trend.'; return; } const vals=cols.map(col=>values.get(`${state.selectedKey}\u0002${col}`)||0), min=Math.min(...vals,0), max=Math.max(...vals,0), range=max-min||1, width=600, height=120, top=12, bottom=108, y=value=>top+(max-value)/range*(bottom-top), points=vals.map((value,index)=>`${index*(width/Math.max(vals.length-1,1))},${y(value)}`).join(' '); svg.innerHTML=`<polyline fill="none" stroke="#1f6b62" stroke-width="3" points="${points}"/><line x1="0" y1="${y(0)}" x2="600" y2="${y(0)}" stroke="#dbe2ea"/>`; $('trend-label').textContent=`Trend for ${state.selectedKey.replace('\u0001',' / ')} (${settings.measure==='count'?'transaction count':settings.measure})`;
}
function selectedRows(active,settings) { return active.filter(row=>!state.selectedKey || keyFor(row,settings)===state.selectedKey).filter(row=>!state.selectedPeriod || periodFor(row,settings.grain)===state.selectedPeriod); }
function renderDetail(active,settings) { const selected=selectedRows(active,settings), selection=state.selectedKey ? state.selectedKey.replace('\u0001',' / ') : 'All filtered transactions'; const shown=selected.slice(0,500); const rows=shown.map(row=>{ const d=display(row,settings), raw=settings.labels==='normalized'&&(`${row.raw_group} / ${row.raw_category}`!==`${d.group} / ${d.category}`)?`<div class="transaction-bottom">Raw: ${esc(row.raw_group)} / ${esc(row.raw_category)}</div>`:''; const memo=settings.showMemos&&row.memo?`<div class="memo">${esc(row.memo)}</div>`:''; return `<div class="transaction"><div class="transaction-top"><span>${esc(row.payee||'(No payee)')}</span><span>${settings.measure==='count'?'1':money(amount(row,settings.measure))}</span></div><div class="transaction-bottom">${esc(row.date)} · ${esc(row.account)} · ${esc(row.source_budget)} · ${esc(d.group)} / ${esc(d.category)}</div>${raw}${memo}</div>`; }).join(''); const truncation=selected.length>shown.length?`<p class="muted">Showing the newest ${shown.length} of ${selected.length.toLocaleString()} transactions. Narrow the filters to see the rest.</p>`:''; $('transaction-panel').innerHTML=`<div class="detail-title"><div><h2>Transactions</h2><h3>${esc(selection)}${state.selectedPeriod?` · ${esc(state.selectedPeriod)}`:''}</h3></div><button id="export-csv">Export CSV</button></div><div class="detail-meta">${selected.length.toLocaleString()} matching rows. Drill-down retains raw labels and source budget.</div>${truncation}<div class="transaction-list">${rows||'<p class="muted">Select a matrix cell, or adjust the filters.</p>'}</div>`; $('export-csv').addEventListener('click',()=>exportCsv(selected,settings)); }
function exportCsv(rows,settings) { const header=['Date','Payee','Account','Group','Category','Raw group','Raw category','Outflow','Inflow','Memo','Source budget']; const lines=[header,...rows.map(row=>{const d=display(row,settings);return [row.date,row.payee,row.account,d.group,d.category,row.raw_group,row.raw_category,row.outflow,row.inflow,row.memo,row.source_budget];})].map(cols=>cols.map(value=>`"${String(value??'').replaceAll('"','""')}"`).join(',')); const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'})); const link=document.createElement('a'); link.href=url;link.download='sample-spending-selection.csv';link.click();URL.revokeObjectURL(url); }
function refresh() { const settings=currentSettings(); if(settings.start>settings.end) return; const active=rows(settings); renderStats(active,settings); renderMatrix(active,settings); renderDetail(active,settings); document.querySelectorAll('[data-preset]').forEach(button=>button.classList.remove('active')); }
setup();

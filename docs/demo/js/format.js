/* Small helpers the two reports share. */
(function () {
  'use strict';
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const whole = (n) => Math.abs(Math.round(n)).toLocaleString('en-US');
  const isZero = (n) => Math.round(n) === 0;
  const money = (n) => `${!isZero(n) && n < 0 ? '\u2212' : ''}$${whole(n)}`;
  const signed = (n) => (isZero(n) ? '$0' : `${n < 0 ? '\u2212' : '+'}$${whole(n)}`);
  const percent = (n) => (n === null ? '\u2014' : Math.abs(n) < 0.05 ? '0.0%' : `${n < 0 ? '\u2212' : '+'}${Math.abs(n).toFixed(1)}%`);
  const variance = (n) => `<span class="${isZero(n) ? '' : n > 0 ? 'over' : 'under'}">${signed(n)}</span>`;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const month = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
  const day = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8))}, ${iso.slice(0, 4)}`;
  const row = (cells, cls) => `<tr${cls ? ` class="${cls}"` : ''}>${cells.map((c) => (typeof c === 'object' ? `<td class="${c.cls}">${c.html}</td>` : `<td>${c}</td>`)).join('')}</tr>`;
  const num = (html) => ({ cls: 'num', html });
  const note = (html) => ({ cls: 'note', html });
  // A heading that starts with '#' is a number column.
  const table = (headings, rows) => `<div class="wrap"><table>${headings ? `<tr>${headings.map((h) => (h[0] === '#' ? `<th class="num">${h.slice(1)}</th>` : `<th>${h}</th>`)).join('')}</tr>` : ''}${rows.join('')}</table></div>`;

  const map = DemoStore.load().published;
  const transactions = DemoData.buildTransactions();
  const inputs = { transactions, plan: DemoData.PLAN, payroll: DemoData.PAYROLL, map, asOf: DemoData.AS_OF };

  /* The walk from everything the budget recorded to what the plan covers. */
  const STEPS = {
    debt: ['loan payments', 'The mortgage, car and student loans. The plan models these as debts being paid down, not as living expenses.'],
    savings: ['money moved to savings', 'It left the budget, but nothing was spent.'],
    business: ['the weekend craft booth, net', 'The side business is kept apart from household spending.'],
    tax: ['taxes', 'The plan works these out separately.'],
    capital: ['one-time home projects', 'The furnace replacement. Real money, but not a yearly cost.'],
    'one-time': ['other one-time items', 'The urgent care bill for a broken wrist.'],
  };
  function walk(r) {
    const lines = [row(['Everything the budget recorded as spending', num(money(r.total)), note('Money out, less refunds')], 'sub')];
    for (const [key, amount] of Object.entries({ ...r.oneTime, ...r.outside }).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))) {
      const [label, why] = STEPS[key];
      lines.push(row([`${amount < 0 ? 'Plus' : 'Less'}: ${label}`, num(signed(-amount)), note(why)]));
    }
    if (!isZero(r.unmappedActual)) lines.push(row(['Less: categories not mapped yet', num(signed(-r.unmappedActual)), note('Set aside until they have a place in the <a href="mapper.html">category map</a>.')]));
    lines.push(row(['Regular spending through the budget', num(money(r.recurring)), ''], 'sub'));
    lines.push(row(['Plus: insurance premiums taken from pay', num(signed(r.payrollActual)), note('Real household costs that never reach the budget.')]));
    lines.push(row(['Comparable spending', num(money(r.comparable)), note('What the family spends in a normal year')], 'total'));
    lines.push(row(['What the plan assumes', num(money(r.planned)), note(`${money(r.planByContext['expense-event'] || 0)} of expense lines and ${money(r.planByContext['asset-derived'] || 0)} of costs tied to the house${r.unmappedPlan ? `. Another ${money(r.unmappedPlan)} isn\u2019t mapped yet` : ''}`)]));
    lines.push(row(['Difference', num(variance(r.variance)), note(`${percent(r.pct)} against the plan`)], 'total'));
    return table(['Step', '#Amount', 'Why'], lines);
  }

  function show(build) {
    const page = document.getElementById('report');
    try {
      const result = DemoModel.reconcile(inputs);
      page.innerHTML = `<div id="unmapped"></div>${build(result, DemoModel.history(transactions, map, DemoData.AS_OF))}`;
      DemoShell.unmappedNote(document.getElementById('unmapped'), map);
    } catch (error) {
      page.innerHTML = `<h1>This report stopped itself</h1><p>${esc(error.message)} It would rather show nothing than a wrong figure. Choose Reset demo to start over.</p>`;
    }
  }

  window.DemoFormat = { esc, money, signed, percent, variance, month, day, row, num, note, table, walk, show, isZero };
}());

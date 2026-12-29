/* Actual spending against the plan's assumptions. */
(function () {
  'use strict';
  const { esc, money, percent, variance, month, day, row, num, note, table, walk, show, isZero } = DemoFormat;

  function evidence(a, planUnmapped) {
    const parts = [];
    if (!a.plan) parts.push(planUnmapped ? 'No plan line is mapped here yet.' : 'The plan has no line for this. It is real spending the plan doesn\u2019t know about.');
    if (a.history) {
      const { routine, all } = a.history;
      parts.push(`Regular spending averaged <strong>${money(routine)}</strong> a year over the last five full years${all - routine > 1 ? `, or ${money(all)} with large one-time items` : ''}.`);
    }
    if (a.groupLevel) parts.push('The plan has one line for this whole group, so that is the line to edit.');
    if (!a.actual) parts.push('No spending is mapped here yet.');
    return parts.join(' ');
  }

  function changes(list, planUnmapped) {
    if (!list.length) return '<div class="ok"><strong>Nothing worth changing.</strong> Every assumption is close to what the family spends.</div>';
    return `<p>These are the assumptions that are off by at least $150 and 10%, largest first. The report doesn\u2019t suggest a replacement figure. Choosing between this year and the longer average is a judgment about the family\u2019s future.</p>
      ${table(['Assumption', '#Plan now', '#Last 12 months', '#5-year average', '#Difference', 'What the evidence says'], list.map((a) => row([
        `<strong>${esc(a.label)}</strong>`, num(a.plan ? money(a.plan) : '<span class="muted">none</span>'), num(money(a.actual)),
        num(a.history ? money(a.history.routine) : '\u2014'), num(variance(a.variance)), note(evidence(a, planUnmapped)),
      ])))}`;
  }

  function comparison(r) {
    const rows = [];
    for (const g of r.groups) {
      const tags = `${g.groupLevel ? '<span class="tag">one plan line</span>' : ''}${g.oneTime ? `<span class="tag">${money(g.oneTime)} one-time left out</span>` : ''}`;
      rows.push(row([`${esc(g.group)}${tags}`, num(money(g.actual)), num(money(g.plan)), num(variance(g.variance)), num(percent(g.pct))], 'grouprow'));
      const shown = g.categories.filter((c) => !isZero(c.actual) || (c.comparable && c.plan));
      if (shown.length < 2) continue;
      for (const c of shown) {
        const name = `${esc(c.category || 'Not itemized')}${c.payroll ? `<span class="tag">${money(c.payroll)} from pay</span>` : ''}`;
        rows.push(row([name, num(money(c.actual)), num(c.comparable ? money(c.plan) : '\u2014'), num(c.comparable ? variance(c.variance) : '\u2014'), num(c.comparable ? percent(c.pct) : '\u2014')], 'catrow'));
      }
    }
    rows.push(row(['Total', num(money(r.comparable)), num(money(r.planned)), num(variance(r.variance)), num(percent(r.pct))], 'total'));
    return table(['Group and category', '#Actual', '#Plan', '#Difference', '#%'], rows);
  }

  function lumpy(past) {
    const picks = [['Housing', 'Home Maintenance'], ['Transportation', 'Auto Maintenance'], ['Medical', 'Out-of-Pocket Care'], ['Vacation', 'Family Travel']]
      .map(([g, c]) => [c, past.get(g, c)]).filter(([, h]) => h);
    if (!picks.length) return '';
    return `<h2>The uneven categories, year by year</h2>
      <p>Some costs are quiet for years and then arrive all at once. The plan spreads them evenly, which is reasonable, but one twelve-month window is a poor test of them.</p>
      ${table(['Category', ...past.years.map((y) => `#${y}`), '#Regular average', '#With one-time'], picks.map(([c, h]) => row([c, ...h.byYear.map((v) => num(money(v))), num(money(h.routine)), num(money(h.all))])))}`;
  }

  show((r, past) => {
    const list = DemoModel.adjustments(r, past);
    const close = Math.abs(r.pct) < 5;
    return `<h1>Expense crosswalk: YNAB and ProjectionLab</h1>
      <p class="subtitle">What the ${esc(DemoData.HOUSEHOLD.name.replace('The ', '').replace(' Family', ''))} family spends, measured against what its retirement plan assumes.</p>
      <p class="asof">Spending from ${month(r.window.start)} through ${month(r.window.end)}, twelve full months. Data as of ${day(DemoData.AS_OF)}. All of it is invented.</p>
      <div class="lede"><span class="cap">Like-for-like difference</span>
        <span class="big">${money(Math.abs(r.variance))} ${r.variance > 0 ? 'above' : 'below'} plan <small>(${percent(r.pct)})</small></span>
        Regular spending of <strong>${money(r.comparable)}</strong> against a plan of <strong>${money(r.planned)}</strong>.
        ${close && list.length ? `The totals nearly agree, but <strong>${list.length} assumptions</strong> underneath are well off and partly cancel each other out.` : list.length ? `<strong>${list.length} assumptions</strong> are far enough off to look at.` : ''}</div>
      <p>Until the plan\u2019s spending matches real life, its other answers, like when the family can retire, rest on a number nobody has checked. Comparing two totals isn\u2019t enough, because the budget, the plan and payroll each sort the same costs differently. The <a href="mapper.html">category map</a> gives all three one set of names.</p>
      <h2>What to change in the plan</h2>${changes(list, r.unmappedPlan > 0)}
      <h2>Why the two totals differ</h2>
      <p>The budget counts some things that aren\u2019t living expenses, and it never sees costs taken straight from pay. Each step below has a reason, so nothing is dropped quietly.</p>${walk(r)}
      <div class="key"><strong>Easy to miss:</strong> the plan keeps property tax, home insurance and home maintenance as costs of owning the house, not in its expense list. Compare only the expense list and the plan seems to budget nothing for them.</div>
      <h2>Category by category</h2>
      <p>Largest first. <span class="over">Plus</span> means the family spends more than the plan assumes and <span class="under">minus</span> means less. Where the plan has one line for a whole group, only the group is compared.</p>${comparison(r)}
      ${lumpy(past)}
      <div class="footer">A demonstration report on invented data. Not financial advice.</div>`;
  });
}());

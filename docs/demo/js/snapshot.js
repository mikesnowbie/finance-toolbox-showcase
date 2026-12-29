/* The planner-ready summary. */
(function () {
  'use strict';
  const { esc, money, percent, variance, month, day, row, num, note, table, walk, show } = DemoFormat;
  const H = DemoData.HOUSEHOLD;
  const sum = (list) => list.reduce((n, x) => n + x.value, 0);

  function mix(account, column) { // weighted by each holding's share
    return account.holdings.reduce((n, h) => n + (h[1] / 100) * h[column], 0);
  }

  function spending(r) {
    const groups = [...r.groups].sort((a, b) => b.plan - a.plan);
    const rows = groups.map((g) => row([
      esc(g.group), num(money(g.actual)), num(money(g.plan)), num(variance(g.variance)), num(percent(g.pct)),
      num(g.oneTime ? money(g.oneTime) : '\u2014'), note(g.oneTimeItems.map((i) => esc(i.memo)).join('; ') || (g.plan ? '' : 'Not in the plan')),
    ]));
    rows.push(row(['Total', num(money(r.comparable)), num(money(r.planned)), num(variance(r.variance)), num(percent(r.pct)), num(money(groups.reduce((n, g) => n + g.oneTime, 0))), ''], 'total'));
    return table(['Group', '#Actual', '#Plan', '#Difference', '#%', '#One-time', 'Notes'], rows);
  }

  show((r) => {
    const cash = sum(H.cash);
    const credit = sum(H.credit);
    const invested = sum(H.investments);
    const property = sum(H.property);
    const debts = sum(H.debts);
    const netWorth = cash + credit + invested + property - debts;
    const [rainyDay] = H.cash.slice(1);
    return `<h1>${esc(H.name)} Financial Snapshot</h1>
      <p class="subtitle">A summary to bring to a first meeting with a financial planner</p>
      <div class="lede"><span class="cap">Net worth</span><span class="big">${money(netWorth)}</span>
        ${H.people.map((p) => `${p.name} (${p.age})`).join(' and ')}, with ${H.kids}. They earn ${money(H.grossPay)} a year before taxes and take home about ${money(Math.round(H.netPay / 100) * 100)}.</div>
      <p class="asof">Balances as of ${day(DemoData.AS_OF)}. Everything in this report is invented.</p>

      <h2>Where things stand</h2>
      <div class="two-col">
        <div><h3>What they own</h3>${table(null, [
          ...H.cash.map((a) => row([esc(a.label), num(money(a.value))])),
          row(['Retirement and education accounts', num(money(invested))]),
          ...H.property.map((a) => row([esc(a.label), num(money(a.value))])),
          row(['Total', num(money(cash + invested + property))], 'total')])}</div>
        <div><h3>What they owe</h3>${table(null, [
          ...H.debts.map((d) => row([`${esc(d.label)} <span class="muted">${d.rate.toFixed(1)}%, ${money(d.monthly)} a month, done in ${d.ends}</span>`, num(money(d.value))])),
          row(['Credit card, paid in full each month', num(money(-credit))]),
          row(['Total', num(money(debts - credit))], 'total')])}</div>
      </div>
      <h3>Investment accounts</h3>
      ${table(['Account', 'Type', '#Balance', '#Yearly fee', '#Stocks and bonds'], [
        ...H.investments.map((a) => row([esc(a.label), a.kind, num(money(a.value)), num(`${mix(a, 2).toFixed(2)}%`), num(`${Math.round(mix(a, 3))}% / ${Math.round(mix(a, 4))}%`)])),
        row(['Total', '', num(money(invested)), '', ''], 'total')])}

      <h2>Spending against the plan</h2>
      <p class="small">${month(r.window.start)} through ${month(r.window.end)}. One-time items sit in their own column so the actual figures can be compared with the plan.</p>
      ${spending(r)}
      <h3>How the totals line up</h3>${walk(r)}
      <p class="small">The <a href="reconciliation.html">reconciliation</a> has every category and the assumptions worth changing.</p>

      <h2>The plan</h2>
      <h3>Saving today</h3>
      <ul class="timeline">
        <li>Jordan puts ${H.savings.contributionPct}% of pay into the workplace 401(k), and the employer adds ${H.savings.matchPct}%.</li>
        <li>The rainy day fund holds ${money(rainyDay.value)} of a ${money(H.savings.rainyDayTarget)} target, growing by ${money(H.savings.rainyDayMonthly)} a month.</li>
      </ul>
      <h3>Retirement options</h3>
      ${table(['Scenario', '#Retires', '#Retirement length', '#Cover until Medicare', '#Social Security'], H.scenarios.map((s) =>
        row([`${esc(s.name)}${s.selected ? ' <span class="tag">this report</span>' : ''}`, num(`${s.retires}, age ${s.age}`), num(`${s.years} years`), num(s.bridge), num(s.claim)], s.selected ? 'selected' : '')))}
      <h3>Milestones</h3><ul class="timeline">${H.milestones.map(([when, what]) => `<li><strong>${when}</strong>: ${esc(what)}</li>`).join('')}</ul>
      <h3>Assumptions</h3>${table(null, H.assumptions.map((a) => row([a[0], a[1], a[2], num(a[3])])))}
      <h3>Last year\u2019s taxes</h3>${table(null, H.tax.map(([k, v]) => row([esc(k), num(money(v))])))}
      <h3>Social Security estimates, per month</h3>
      ${table(['', '#At 62', '#At 67', '#At 70'], H.socialSecurity.map((s) => row([s.who, num(money(s.at62)), num(money(s.at67)), num(money(s.at70))])))}
      <h3>Life insurance</h3>${table(null, H.insurance.map((i) => row([i.who, esc(i.cover), num(i.amount ? money(i.amount) : '\u2014')])))}
      <h3>Estate basics</h3>${table(null, H.estate.map(([k, v]) => row([esc(k), esc(v)])))}

      <h2>Questions for the planner</h2>
      <ol>${H.questions.map(([lead, q]) => `<li><strong>${esc(lead)}:</strong> ${esc(q)}</li>`).join('')}</ol>

      <h2>Appendix</h2>
      <h3>Where each figure comes from</h3>${table(['Figures', 'Source', 'Refreshed'], H.sources.map((s) => row(s.map(esc))))}
      <h3>Holdings</h3>${table(['Account', 'Fund', '#Share', '#Yearly fee', '#Stocks and bonds'], H.investments.flatMap((a) =>
        a.holdings.map((h, i) => row([i ? '' : esc(a.label), esc(h[0]), num(`${h[1]}%`), num(`${h[2].toFixed(2)}%`), num(`${h[3]}% / ${h[4]}%`)]))))}
      <div class="footer">A demonstration report on invented data. Not financial advice. The funds, benefits and balances are examples only.</div>`;
  });
}());

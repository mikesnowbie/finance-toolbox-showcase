/* Turns the transactions, the plan, payroll and the category map into the
 * figures the reports show. Pure functions: no page, no storage. */
(function (root) {
  'use strict';
  const UNMAPPED = 'Not mapped yet';
  const norm = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const keyOf = (source, context, raw) => [source, context, raw].map(norm).join('\u0000');
  const cents = (n) => Math.round(n * 100) / 100;

  /* Groups the plan doesn't treat as living expenses. Everything else is
   * compared. This is report policy, so it lives here and not in the map. */
  const OUTSIDE = { 'Debt Payments': 'debt', Savings: 'savings', 'Side Business': 'business', Inflow: 'income', Taxes: 'tax' };

  function indexMap(entries) {
    const index = new Map();
    for (const e of entries) if (e.normalized_group) index.set(keyOf(e.source, e.source_context, e.raw_name), e);
    return index;
  }
  function resolver(entries) {
    const index = indexMap(entries);
    return (source, context, raw) => {
      const e = index.get(keyOf(source, context, raw));
      return e ? { group: e.normalized_group, category: e.normalized_category || null } : null;
    };
  }

  function missing(entries, discovered) {
    const index = indexMap(entries);
    return discovered.filter((d) => !index.has(keyOf(d.source, d.source_context, d.raw_name)));
  }

  function explorerRows(transactions, entries) {
    const resolve = resolver(entries);
    return transactions.map((t) => {
      const hit = resolve(t.source, t.raw_group, t.raw_category);
      return { ...t, group: hit ? hit.group : UNMAPPED, category: hit ? hit.category || 'Whole group' : t.raw_category };
    });
  }

  /* The last twelve complete months up to the as-of date. */
  function windowFor(asOf) {
    const [y, m] = asOf.split('-').map(Number);
    const ym = (n) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
    const end = y * 12 + (m - 1);
    return { start: ym(end - 11), end: ym(end) };
  }

  function reconcile({ transactions, plan, payroll, map, asOf }) {
    const resolve = resolver(map);
    const window = windowFor(asOf);
    const cells = new Map(); // group -> category or '' -> cell
    const cell = (group, category) => {
      if (!cells.has(group)) cells.set(group, new Map());
      const row = cells.get(group);
      const k = category || '';
      if (!row.has(k)) row.set(k, { category: category || null, budget: 0, payroll: 0, plan: 0, hasPlan: false });
      return row.get(k);
    };

    let total = 0;
    let income = 0;
    let unmappedActual = 0;
    let unmappedPlan = 0;
    let unmappedPayroll = 0;
    const outside = {};
    const oneTime = {};
    const oneTimeItems = [];
    for (const t of transactions) {
      const month = t.date.slice(0, 7);
      if (month < window.start || month > window.end) continue;
      const hit = resolve(t.source, t.raw_group, t.raw_category);
      const net = t.outflow - t.inflow;
      const disposition = hit ? OUTSIDE[hit.group] : null;
      if (disposition === 'income') { income -= net; continue; }
      total += net;
      if (!hit) { unmappedActual += net; continue; }
      if (disposition) { outside[disposition] = (outside[disposition] || 0) + net; continue; }
      if (t.one_time) {
        oneTime[t.one_time] = (oneTime[t.one_time] || 0) + net;
        oneTimeItems.push({ group: hit.group, category: hit.category, amount: net, memo: t.memo, kind: t.one_time });
        continue;
      }
      cell(hit.group, hit.category).budget += net;
    }

    let payrollActual = 0;
    for (const p of payroll) {
      const hit = resolve('payroll', p.context, p.raw);
      if (!hit) { unmappedPayroll += p.yearly; continue; }
      if (OUTSIDE[hit.group]) continue;
      cell(hit.group, hit.category).payroll += p.yearly;
      payrollActual += p.yearly;
    }

    let planned = 0;
    const planByContext = {};
    let planOutside = 0;
    for (const p of plan) {
      const hit = resolve('projectionlab', p.context, p.raw);
      if (!hit) { unmappedPlan += p.yearly; continue; }
      if (OUTSIDE[hit.group]) { planOutside += p.yearly; continue; }
      const c = cell(hit.group, hit.category);
      c.plan += p.yearly;
      c.hasPlan = true;
      planned += p.yearly;
      planByContext[p.context] = (planByContext[p.context] || 0) + p.yearly;
    }

    const measure = (o) => {
      o.actual = cents(o.actual);
      o.variance = cents(o.actual - o.plan);
      o.pct = o.plan ? (o.variance / o.plan) * 100 : null;
      return o;
    };
    const groups = [...cells].map(([group, row]) => {
      const groupLevel = Boolean(row.get('') && row.get('').hasPlan);
      const categories = [...row.values()]
        .map((c) => measure({ ...c, actual: c.budget + c.payroll, comparable: !groupLevel }))
        .sort((a, b) => b.actual - a.actual);
      const items = oneTimeItems.filter((i) => i.group === group);
      const sum = (key) => categories.reduce((n, c) => n + c[key], 0);
      return measure({ group, groupLevel, categories, oneTimeItems: items, actual: sum('actual'), plan: sum('plan'), oneTime: cents(items.reduce((n, i) => n + i.amount, 0)) });
    }).sort((a, b) => b.actual - a.actual || a.group.localeCompare(b.group));

    const sumOf = (o) => Object.values(o).reduce((n, v) => n + v, 0);
    const recurring = total - sumOf(outside) - sumOf(oneTime) - unmappedActual;
    const comparable = recurring + payrollActual;
    const variance = comparable - planned;
    const result = {
      window, total: cents(total), income: cents(income), outside, oneTime, oneTimeItems,
      unmappedActual: cents(unmappedActual), unmappedPlan, unmappedPayroll, planOutside,
      recurring: cents(recurring), payrollActual, comparable: cents(comparable),
      planned, planByContext, variance: cents(variance), pct: planned ? (variance / planned) * 100 : null, groups,
    };
    check(result);
    return result;
  }

  /* The report refuses to show figures that don't add up. */
  function check(r) {
    const near = (a, b) => Math.abs(a - b) < 0.05;
    const actual = r.groups.reduce((n, g) => n + g.actual, 0);
    const plan = r.groups.reduce((n, g) => n + g.plan, 0);
    if (!near(actual, r.comparable) || !near(plan, r.planned)) throw new Error('The reconciliation does not add up.');
  }

  /* Whole calendar years only, with and without the one-time items. */
  function history(transactions, map, asOf) {
    const resolve = resolver(map);
    const complete = asOf.slice(5) === '12-31' ? Number(asOf.slice(0, 4)) : Number(asOf.slice(0, 4)) - 1;
    const years = [...new Set(transactions.map((t) => Number(t.date.slice(0, 4))))].filter((y) => y <= complete).sort();
    const table = new Map();
    for (const t of transactions) {
      const year = Number(t.date.slice(0, 4));
      if (year > complete) continue;
      const hit = resolve(t.source, t.raw_group, t.raw_category);
      if (!hit) continue;
      const net = t.outflow - t.inflow;
      for (const key of [hit.group, `${hit.group}\u0001${hit.category || ''}`]) {
        if (!table.has(key)) table.set(key, { routine: {}, all: {} });
        const row = table.get(key);
        row.all[year] = (row.all[year] || 0) + net;
        if (!t.one_time) row.routine[year] = (row.routine[year] || 0) + net;
      }
    }
    return {
      years,
      get(group, category) {
        const row = table.get(category === undefined ? group : `${group}\u0001${category || ''}`);
        if (!row) return null;
        const mean = (o) => years.reduce((n, y) => n + (o[y] || 0), 0) / years.length;
        return { byYear: years.map((y) => row.all[y] || 0), routine: mean(row.routine), all: mean(row.all) };
      },
    };
  }

  /* Plan lines far enough from reality to be worth editing. */
  function adjustments(result, past, dollars = 150, percent = 10) {
    const out = [];
    for (const g of result.groups) {
      const rows = g.groupLevel ? [{ ...g, category: undefined, budget: g.categories.reduce((n, c) => n + c.budget, 0) }] : g.categories;
      for (const c of rows) {
        const big = Math.abs(c.variance) >= dollars && (c.pct === null || Math.abs(c.pct) >= percent);
        if (!big) continue;
        out.push({
          label: c.category ? `${g.group}: ${c.category}` : g.group, groupLevel: g.groupLevel,
          plan: c.plan, actual: c.actual, variance: c.variance,
          history: c.budget ? past.get(g.group, c.category || undefined) : null,
        });
      }
    }
    return out.sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance));
  }

  root.DemoModel = { UNMAPPED, keyOf, norm, resolver, missing, explorerRows, windowFor, reconcile, history, adjustments };
}(typeof window === 'undefined' ? globalThis : window));

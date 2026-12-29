// Run with: node --test tests/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DEMO = path.join(__dirname, '..', 'docs', 'demo');
const files = fs.readdirSync(DEMO, { recursive: true }).map(String).filter((f) => /\.(html|js|css)$/.test(f));
const source = (name) => fs.readFileSync(path.join(DEMO, name), 'utf8');

function load() {
  const saved = new Map();
  const context = vm.createContext({ localStorage: {
    getItem: (k) => (saved.has(k) ? saved.get(k) : null), setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k),
  } });
  for (const name of ['data', 'store', 'model']) vm.runInContext(source(`js/${name}.js`), context);
  return { data: context.DemoData, model: context.DemoModel, store: context.DemoStore, saved };
}
const { data, model } = load();
const transactions = data.buildTransactions();
const reconcile = (map) => model.reconcile({ transactions, plan: data.PLAN, payroll: data.PAYROLL, map, asOf: data.AS_OF });

test('every visitor gets the same transactions, all inside the reported dates', () => {
  assert.equal(JSON.stringify(load().data.buildTransactions()), JSON.stringify(transactions));
  assert.ok(transactions.length > 3000);
  assert.ok(transactions.every((t) => t.date >= '2021-01-01' && t.date <= data.AS_OF));
});

test('every payee is plainly invented', () => {
  const plain = /example|sample|^Transfer: |^Federal tax refund$|^Weekend market sales$/i;
  assert.deepEqual([...new Set(transactions.map((t) => t.payee))].filter((p) => !plain.test(p)), []);
});

test('the starter map leaves seven categories to map and the full map leaves none', () => {
  assert.equal(model.missing(data.STARTER_MAP, data.DISCOVERED).length, 7);
  assert.equal(model.missing(data.FULL_MAP, data.DISCOVERED).length, 0);
  const known = new Set(data.DISCOVERED.map((d) => model.keyOf(d.source, d.source_context, d.raw_name)));
  assert.ok(transactions.every((t) => known.has(model.keyOf(t.source, t.raw_group, t.raw_category))));
});

test('the family lives within its take-home pay', () => {
  const r = reconcile(data.FULL_MAP);
  assert.ok(r.total < r.income);
  assert.ok(Math.abs(r.pct) < 5);
});

test('the walk adds up for any map a visitor makes', () => {
  const targets = data.FULL_MAP.map((e) => [e.normalized_group, e.normalized_category]).concat([['My group', null], ['Savings', null]]);
  for (let round = 0; round < 60; round += 1) {
    const map = data.FULL_MAP.filter((_, i) => (i * 7 + round) % 5).map((e, i) => {
      const [group, category] = targets[(i * 13 + round * 31) % targets.length];
      return { ...e, normalized_group: group, normalized_category: category };
    });
    const r = reconcile(map); // throws if groups and totals disagree
    const outside = Object.values(r.outside).concat(Object.values(r.oneTime)).reduce((n, v) => n + v, 0);
    assert.ok(Math.abs(r.total - outside - r.unmappedActual + r.payrollActual - r.comparable) < 0.05);
    assert.equal(r.planned + r.unmappedPlan + r.planOutside, data.PLAN.reduce((n, p) => n + p.yearly, 0));
  }
});

test('a category mapped to its whole group keeps the group\u2019s full history', () => {
  const map = data.FULL_MAP.map((e) => (e.raw_name === 'Pets' ? { ...e, normalized_category: null } : e));
  const past = model.history(transactions, map, data.AS_OF);
  const pets = model.adjustments(reconcile(map), past).find((a) => a.label === 'Pets');
  assert.equal(pets.history.routine, past.get('Pets').routine);
});

test('changes are kept, and the map resets each day or when the saved copy is damaged', () => {
  const { store, saved, data: d } = load();
  store.publish(d.FULL_MAP);
  assert.equal(store.load().published.length, d.FULL_MAP.length);
  saved.set(store.KEY, JSON.stringify({ ...JSON.parse(saved.get(store.KEY)), day: '2020-1-1' }));
  assert.equal(store.load().published.length, d.STARTER_MAP.length);
  for (const bad of ['{', 'null', JSON.stringify({ day: store.load().day, draft: null, published: [{}] })]) {
    saved.set(store.KEY, bad);
    assert.equal(store.load().published.length, d.STARTER_MAP.length);
  }
});

test('the demo has no way to reach another service', () => {
  for (const name of files) {
    const text = source(name);
    assert.doesNotMatch(text, /\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\b|\brequire\(|@import/, name);
    for (const [, url] of text.matchAll(/(https?:\/\/[^\s"'<)]+)/g)) {
      assert.equal(url, 'https://github.com/mikesnowbie/finance-toolbox-showcase', name);
    }
  }
});

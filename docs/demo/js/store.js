/* A visitor's own copy of the category map. It stays in their browser and
 * goes back to the starter map on the first visit of each day. */
(function (root) {
  'use strict';
  const KEY = 'finance-toolbox-demo';
  let memory = null; // used when the browser blocks storage

  function today() {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
  }
  const clone = (entries) => entries.map((e) => ({ ...e }));
  const fresh = () => ({ day: today(), draft: null, published: clone(root.DemoData.STARTER_MAP) });

  function valid(saved) {
    const ok = (list) => Array.isArray(list) && list.every((e) => e && typeof e.raw_name === 'string'
      && typeof e.source === 'string' && typeof e.source_context === 'string' && typeof e.normalized_group === 'string');
    return saved && saved.day === today() && ok(saved.published) && (saved.draft === null || ok(saved.draft));
  }
  function read() {
    let text;
    try { text = root.localStorage.getItem(KEY); } catch (e) { return valid(memory) ? memory : fresh(); }
    let saved = null;
    try { saved = JSON.parse(text); } catch (e) { /* damaged, so start over */ }
    return valid(saved) ? saved : fresh();
  }
  function write(value) {
    memory = value; // only read back when storage is blocked
    try { root.localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  root.DemoStore = {
    KEY,
    load: read,
    saveDraft: (entries) => write({ ...read(), draft: clone(entries) }),
    publish: (entries) => write({ day: today(), draft: null, published: clone(entries) }),
    reset() {
      memory = null;
      try { root.localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ }
    },
    isStale: (day) => day !== today(),
  };
}(typeof window === 'undefined' ? globalThis : window));

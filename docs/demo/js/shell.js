/* The bar on every demo page, and the notice about unmapped categories. */
(function () {
  'use strict';
  const PAGES = [['index', 'Start'], ['mapper', 'Category mapper'], ['reconciliation', 'Reconciliation'], ['explorer', 'Spending explorer'], ['snapshot', 'Financial snapshot']];
  const here = document.body.dataset.page;
  const openedOn = DemoStore.load().day;

  const bar = document.createElement('div');
  bar.className = 'demo-bar';
  bar.innerHTML = `<strong>Invented data</strong><nav aria-label="Demo pages">${PAGES.map(([id, label]) => `<a href="${id}.html"${id === here ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav><button type="button">Reset demo</button>`;
  bar.querySelector('button').addEventListener('click', () => {
    if (!window.confirm('Put the category map back to the starting version? Your changes will be cleared.')) return;
    DemoStore.reset();
    window.location.reload();
  });
  document.body.prepend(bar);

  // A tab left open overnight picks up the daily reset when it is next used,
  // and a report picks up a map published in another tab.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && DemoStore.isStale(openedOn)) window.location.reload();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === DemoStore.KEY && here !== 'mapper') window.location.reload();
  });

  window.DemoShell = {
    unmappedNote(element, entries) {
      const count = DemoModel.missing(entries, DemoData.DISCOVERED).length;
      element.innerHTML = count
        ? `<div class="unmapped-note"><strong>${count} categories aren\u2019t mapped yet.</strong> They are set aside here so you can see the gap. <a href="mapper.html">Map them</a> and publish, and this page updates. My real snapshot and reconciliation refuse to run until every category is mapped.</div>`
        : '';
    },
  };
}());

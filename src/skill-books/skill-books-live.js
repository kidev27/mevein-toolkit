// Runs in the page world. For the Skill Books panel: counts the Skill Books, Soul Shards and Souls of Mastery in
// your bag (locked stacks don't count, as at the Librarian), and reads the Librarian's live prices from the
// server's "tune" message at login. Both are written to <html> attributes for skill-books.js. Reads only.
(() => {
  const root = document.documentElement;
  if (!document.getElementById('game') || root.hasAttribute('data-mtk-books-live')) return;
  root.setAttribute('data-mtk-books-live', '');
  const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;
  const ids = ['skill_book', 'soul_crystal', 'soul_mastery'];
  // The live game's prices (Librarian window, December 2026), until the server's own message arrives.
  const prices = { shard: 25, mastery: 99, ascend: 10 };
  root.setAttribute('data-mtk-book-prices', [prices.shard, prices.mastery, prices.ascend].join(','));
  meveinOnSocket(data => {
    for (const tune of meveinSocketParts(data, 'tune')) {
      let changed = false;
      for (const trade of Object.keys(prices)) {
        const value = tune.v?.[`npc.librarian.${trade}`];
        if (Number.isFinite(value) && value >= 1) { prices[trade] = Math.floor(value); changed = true; }
      }
      if (changed) root.setAttribute('data-mtk-book-prices', [prices.shard, prices.mastery, prices.ascend].join(','));
    }
  });
  setInterval(() => {
    const bag = page.m2?.state?.bag;
    if (!Array.isArray(bag)) return root.removeAttribute('data-mtk-books');
    const counts = ids.map(id => bag.reduce((sum, item) => sum + (item?.id === id && !item.locked ? item.count ?? 1 : 0), 0));
    const text = counts.join(',');
    if (root.getAttribute('data-mtk-books') !== text) root.setAttribute('data-mtk-books', text);
  }, 500);
})();

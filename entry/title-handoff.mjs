// Keep the large runtime off the title's initial critical path. The retry
// state belongs to each boot instance, not to the route or saved game.
export function createRuntimeLoader(gameUrl, importModule = href => import(href)) {
  let failedImports = 0;
  return async function loadRuntime() {
    const url = new URL(gameUrl);
    if (failedImports) url.searchParams.set('retry', String(failedImports));
    try {
      return await importModule(url.href);
    } catch (error) {
      failedImports++;
      if (failedImports > 1) {
        // A failed static dependency can stay in a document's module map.
        throw Object.assign(new Error('Campaign module could not be imported', {cause: error}), {reloadTitle: true});
      }
      throw error;
    }
  };
}

// A native cold tactical restore can publish a field before the stock title
// controller has relinquished its menu. Never show the stale title alongside
// a field; keep the actual story/aftermath/preparation screens untouched.
export function isStockTitleMenu(options) {
  if (!options) return false;
  const labels = new Set([...options.querySelectorAll('button')].map(button => button.textContent.trim()));
  return labels.has('從頭開始') && labels.has('讀取記錄') && labels.has('刪除記錄');
}

export function watchBattleTitleOwnership(document, Observer = MutationObserver) {
  const entry = document.getElementById('entry-shell');
  const options = document.getElementById('entry-options');
  const field = document.getElementById('battle-workspace');
  if (!entry || !options || !field) return;
  const sync = () => {
    const stale = !field.hidden && isStockTitleMenu(options);
    entry.toggleAttribute('data-stale-tactical-title', stale);
  };
  const observer = new Observer(sync);
  observer.observe(field, {attributes:true,attributeFilter:['hidden']});
  observer.observe(options, {childList:true,subtree:true,characterData:true});
  sync();
}

export function keepResumeMenuInView(document, menu, Observer = MutationObserver) {
  const panel = document.getElementById('presentation-loading');
  const cancel = document.getElementById('presentation-loading-cancel');
  const entry = document.getElementById('entry-shell');
  const battlefield = document.getElementById('battle-workspace');
  if (!menu || !entry || !panel || !cancel || !battlefield) return () => {};

  const host = document.createElement('div');
  host.id = 'title-resume-view';
  host.inert = true;
  host.setAttribute('aria-hidden','true');
  const root = host.attachShadow({mode:'open'});
  const style = document.createElement('style');
  // Reuse already loaded rules, without another download. The isolated tree
  // keeps the original IDs for styling without duplicating the runtime IDs.
  style.textContent = [...document.styleSheets].flatMap(sheet => {
    try { return [...sheet.cssRules].map(rule => rule.cssText); } catch { return []; }
  }).join('\n');
  root.append(style, menu);
  entry.before(host);
  const body = document.body;
  body.classList.add('title-resume-loading');
  let showed = false;
  const stop = () => {
    watcher.disconnect();
    host.remove();
    body.classList.remove('title-resume-loading');
  };
  const sync = () => {
    // The battle renderer owns the screen once it has taken over from the
    // title. A stale cancellable loading panel must not keep the title clone
    // mounted after a successful tactical restore.
    if (!battlefield.hidden && (entry.hidden || isStockTitleMenu(document.getElementById('entry-options')))) { stop(); return; }
    const loading = !panel.hidden && !cancel.hidden;
    if (!loading) {
      if (showed) stop();
      return;
    }
    if (!showed) {
      showed = true;
      panel.scrollIntoView({block:'nearest'});
    }
  };
  const watcher = new Observer(sync);
  for (const el of [panel,cancel,entry,battlefield]) watcher.observe(el,{attributes:true,attributeFilter:['hidden']});
  return () => { sync(); if (!showed) stop(); };
}


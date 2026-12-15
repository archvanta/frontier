/* Runs before first paint (a classic script, so the CSP's script-src 'self' allows it). Tested in
   src/lib/themeInit.test.ts.
   1. Old addresses: FRONTIER kept pages after "#" until 2026-12 (/frontier/#/picks/weekly). Those links are moved
      to the real address (/frontier/picks/weekly/).
   2. Language: /frontier/fa/... is Persian. A reader who chose Persian before (or whose browser is Persian and who
      never chose) is taken from an English address to the same page in Persian.
   3. Colour theme (dark default; keep in sync with src/lib/theme.ts) and <html lang/dir>. */
(function (w) {
  var BASE = '/frontier/';
  function store(k) {
    try {
      return w.localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }
  function wantsFa() {
    var stored = store('signal-ai:locale');
    if (stored === 'fa' || stored === 'en') return stored === 'fa';
    return /^fa\b/i.test((w.navigator && w.navigator.language) || '');
  }
  function target(pathname, search, hash, fa) {
    if (pathname.indexOf(BASE) !== 0 && pathname + '/' !== BASE) return null;
    var rest = pathname.slice(BASE.length);
    var isFa = /^fa(\/|$)/.test(rest);
    if (hash.indexOf('#/') === 0) {
      var raw = hash.slice(2);
      var q = raw.indexOf('?');
      var path = (q < 0 ? raw : raw.slice(0, q)).replace(/^\/+|\/+$/g, '').replace(/^frontier(\/|$)/, '');
      var query = q < 0 ? '' : raw.slice(q);
      return BASE + (isFa || fa ? 'fa/' : '') + (path ? path + '/' : '') + query;
    }
    if (!isFa && fa) return BASE + 'fa/' + rest + search + hash;
    return null;
  }
  w.frontierAddressTarget = target;
  if (w.addEventListener)
    w.addEventListener('hashchange', function () {
      var l = w.location;
      if (l.hash.indexOf('#/') !== 0) return;
      var to = target(l.pathname, l.search, l.hash, /^\/frontier\/fa(\/|$)/.test(l.pathname));
      if (to) l.replace(to);
    });
  try {
    var loc = w.location;
    var next = target(loc.pathname, loc.search, loc.hash, wantsFa());
    if (next && next !== loc.pathname + loc.search + loc.hash) {
      loc.replace(next);
      return;
    }
    var root = w.document.documentElement;
    var fa = /^\/frontier\/fa(\/|$)/.test(loc.pathname);
    root.setAttribute('data-theme', store('signal-ai:theme') === 'light' ? 'light' : 'dark');
    root.lang = fa ? 'fa' : 'en';
    root.dir = fa ? 'rtl' : 'ltr';
  } catch (e) {
    /* storage or history unavailable: the app renders the address as it is */
  }
})(window);

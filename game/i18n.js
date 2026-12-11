// Locale boot for a standalone package. Rules only emit stable message keys. Both tables load up
// front so the in-game switch keeps the current climb.
(() => {
  const requested = new URLSearchParams(location.search).get('lang');
  const base = document.currentScript.src;
  const load = (lang) => fetch(new URL(`i18n/${lang}.json`, base)).then((response) => {
    if (!response.ok) throw new Error(`Cannot load locale ${lang}: HTTP ${response.status}`);
    return response.json();
  });
  window.GAI18n = Promise.all([load('en'), load('zh-CN')]).then(([en, zh]) => {
    const tables = { en, 'zh-CN': zh };
    const I = { lang: requested === 'zh-CN' ? 'zh-CN' : 'en' };
    I.t = function t(key, vars = {}) {
      const table = tables[I.lang];
      if (!Object.hasOwn(table, key)) throw new Error(`Missing ${I.lang} translation: ${key}`);
      return table[key].replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? `{${name}}`));
    };
    I.apply = function apply() {
      document.documentElement.lang = I.lang;
      for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = I.t(element.dataset.i18n);
      for (const element of document.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', I.t(element.dataset.i18nLabel));
      document.title = I.t('title');
    };
    I.set = function set(lang) {
      I.lang = lang === 'zh-CN' ? 'zh-CN' : 'en';
      const url = new URL(location.href);
      url.searchParams.set('lang', I.lang);
      try { history.replaceState(null, '', url); } catch { /* Sandboxed frames can refuse URL changes. */ }
      I.apply();
    };
    I.apply();
    return I;
  });
})();

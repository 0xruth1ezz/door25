(() => {
  const KEY = 'door25-mode';
  const VALID = new Set(['auto', 'light', 'dark']);
  const root = document.documentElement;
  const buttons = Array.from(document.querySelectorAll('[data-mode-value]'));

  const currentMode = () => {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored === 'light' || stored === 'dark') return stored;
    } catch {}
    return 'auto';
  };

  const sync = (mode) => {
    if (mode === 'light' || mode === 'dark') {
      root.dataset.mode = mode;
    } else {
      delete root.dataset.mode;
    }
    buttons.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.modeValue === mode ? 'true' : 'false');
    });
  };

  const apply = (mode) => {
    if (!VALID.has(mode)) return;
    try {
      if (mode === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, mode);
    } catch {}
    sync(mode);
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => apply(btn.dataset.modeValue));
  });

  window.addEventListener('storage', (e) => {
    if (e.key === KEY) sync(currentMode());
  });

  sync(currentMode());
})();

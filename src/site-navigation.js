export function setupSiteNavigation({ onOpen, onClose } = {}) {
  const menu = document.getElementById('site-menu');
  const trigger = document.getElementById('menu-trigger');
  const themeToggle = document.getElementById('theme-toggle');
  const themeLabel = document.getElementById('theme-label');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const root = document.documentElement;

  function applyTheme(theme) {
    root.dataset.theme = theme;
    const next = theme === 'light' ? 'Dark' : 'Light';
    const label = `Switch to ${next.toLowerCase()} mode`;
    themeLabel.textContent = `${next} mode`;
    themeToggle.setAttribute('aria-label', label);
    themeToggle.title = label;
    themeColor.content = getComputedStyle(root).getPropertyValue('--background').trim();
  }

  applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark');
  themeToggle.addEventListener('click', () => {
    const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(theme);
    try {
      localStorage.setItem('aincrad-theme', theme);
    } catch {
      // The current page can still change themes without storage.
    }
  });

  trigger.addEventListener('click', () => {
    menu.showModal();
    document.body.classList.add('menu-open');
    trigger.setAttribute('aria-expanded', 'true');
    onOpen?.();
  });
  document.getElementById('menu-close').addEventListener('click', () => menu.close());
  menu.addEventListener('click', (event) => {
    if (event.target !== menu) return;
    const bounds = menu.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) menu.close();
  });
  menu.querySelectorAll('nav a').forEach((link) => {
    const target = new URL(link.href);
    if (target.pathname !== location.pathname) return;
    if (!target.hash) {
      link.setAttribute('aria-current', 'page');
      return;
    }
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      menu.close();
      document.getElementById(target.hash.slice(1))?.focus({ preventScroll: true });
    });
  });
  menu.addEventListener('close', () => {
    trigger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    onClose?.();
  });
}

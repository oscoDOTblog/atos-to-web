import { glyphs, hash } from './field.js';

export function setupSiteNavigation({ onOpen, onClose } = {}) {
  const menu = document.getElementById('site-menu');
  const trigger = document.getElementById('menu-trigger');
  const themeToggle = document.getElementById('theme-toggle');
  const themeLabel = document.getElementById('theme-label');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let closeToken = 0;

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

  function decodeMenu() {
    const words = menu.querySelectorAll('.menu-links .menu-word');
    if (!words.length || reducedMotion.matches) return;
    words.forEach((word, index) => {
      const link = word.closest('a');
      const letters = [...word.textContent];
      link.setAttribute('aria-label', letters.join(''));
      word.dataset.scrambling = '';
      const start = performance.now() + 160 + index * 90;
      function frame(now) {
        if (!menu.open || menu.hasAttribute('closing')) {
          word.textContent = letters.join('');
          delete word.dataset.scrambling;
          link.removeAttribute('aria-label');
          return;
        }
        const progress = Math.min(1, Math.max(0, (now - start) / 460));
        const line = letters.map((letter, position) => {
          if (letter === ' ' || position < progress * (letters.length + 1)) return letter;
          return glyphs[Math.floor(hash(position, Math.floor(now / 42)) * glyphs.length)];
        }).join('');
        word.textContent = line;
        if (progress < 1) {
          requestAnimationFrame(frame);
        } else {
          word.textContent = letters.join('');
          delete word.dataset.scrambling;
          link.removeAttribute('aria-label');
        }
      }
      requestAnimationFrame(frame);
    });
  }

  trigger.addEventListener('click', () => {
    if (menu.hasAttribute('closing')) {
      // Reverse an in-flight close; the dialog is still technically open.
      closeToken++;
      menu.removeAttribute('closing');
      return;
    }
    if (menu.open) return;
    closeToken++;
    menu.showModal();
    menu.removeAttribute('closing');
    document.body.classList.add('menu-open');
    trigger.setAttribute('aria-expanded', 'true');
    decodeMenu();
    onOpen?.();
  });

  function closeMenu() {
    if (!menu.open) return;
    // The exit animation styles key off [closing]; the close event then
    // waits for the transition before fully hiding the dialog.
    menu.setAttribute('closing', '');
    menu.close();
  }

  document.getElementById('menu-close').addEventListener('click', closeMenu);
  menu.addEventListener('click', (event) => {
    if (event.target !== menu) return;
    const bounds = menu.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeMenu();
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
      closeMenu();
      document.getElementById(target.hash.slice(1))?.focus({ preventScroll: true });
    });
  });
  menu.addEventListener('cancel', () => menu.setAttribute('closing', ''));
  menu.addEventListener('close', () => {
    trigger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    const token = ++closeToken;
    const finish = () => {
      if (token !== closeToken) return;
      menu.removeAttribute('closing');
      onClose?.();
    };
    if (menu.hasAttribute('closing') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      menu.addEventListener('transitionend', finish, { once: true });
      setTimeout(finish, 450);
    } else {
      finish();
    }
  });
}

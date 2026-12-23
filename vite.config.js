import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'site-navigation',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const marker = '    <!-- site-navigation -->';
        if (!html.includes(marker)) return html;
        const navigation = readFileSync(new URL('./src/site-navigation.html', import.meta.url), 'utf8');
        return html.replace(marker, () => navigation.trimEnd());
      },
    },
  }],
  build: {
    rolldownOptions: {
      input: ['index.html', 'demos.html', 'privacy.html', 'support.html', 'terms-of-service.html'],
    },
  },
});

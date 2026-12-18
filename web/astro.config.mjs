import { defineConfig } from 'astro/config';

// Project site on GitHub Pages. build.format "file" keeps today's URLs (git-guide.html, not /git-guide/).
export default defineConfig({
  site: 'https://vishalintersmart.github.io',
  base: '/ViZKiD-Cortex',
  trailingSlash: 'ignore',
  build: { format: 'file' },
});

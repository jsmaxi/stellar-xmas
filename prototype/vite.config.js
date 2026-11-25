import { defineConfig } from 'vite';

// The site's public address, needed for the sitemap. Vercel supplies its production domain while building;
// set SITE_URL (for example https://example.com) to override it. With neither set, no sitemap is written.
const fromVercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : '';
const site = (process.env.SITE_URL || fromVercel).replace(/\/+$/, '');
const xml = text => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export default defineConfig({
  plugins: [
    {
      name: 'sitemap',
      generateBundle() {
        if (!site) return;
        const today = new Date().toISOString().slice(0, 10);
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            '  <url>',
            `    <loc>${xml(site)}/</loc>`,
            `    <lastmod>${today}</lastmod>`,
            '  </url>',
            '</urlset>',
            '',
          ].join('\n'),
        });
      },
    },
  ],
});

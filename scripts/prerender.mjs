import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

// Render the same React tree as the browser. Keep its script so Analyze and boxes still work.
const examples = JSON.parse(await readFile('src/examples.json', 'utf8'));
const routes = [
  ['/', 'Defish — A closer look at aquarium health'],
  ['/examples/', 'Diagnostic examples — Defish'],
  ...examples.map((e) => [`/examples/${e.id}/`, `${e.title} — Defish`]),
  ['/diagnose/', 'Analyze a photo — Defish'],
  ['/contacts/', 'Contact — Defish'],
  ['/login/', 'Sign in — Defish'],
  ['/register/', 'Create account — Defish'],
  ['/history/', 'Your analysis history — Defish'],
  ['/404/', 'Page not found — Defish'],
];
const template = await readFile('dist/index.html', 'utf8');
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { default: Site } = await server.ssrLoadModule('/src/Site.jsx');
  for (const [path, title] of routes) {
    const markup = renderToString(createElement(Site, { path }));
    const output = path === '/404/' ? 'dist/404.html' : join('dist', path, 'index.html');
    const html = template.replace('<div id="root"></div>', `<div id="root" data-route="${path}">${markup}</div>`)
      .replace('<title>Defish</title>', `<title>${title}</title>`);
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, html);
  }
  console.log(`Prerendered ${routes.length} HTML pages; runtime and existing API client retained.`);
} finally {
  await server.close();
}

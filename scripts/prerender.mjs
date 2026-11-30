import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distHtmlPath = path.resolve(rootDir, 'dist/index.html');

async function prerender() {
  const vite = await createServer({
    root: rootDir,
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { render } = await vite.ssrLoadModule('/src/entry-server.jsx');
    const appHtml = render();
    const template = fs.readFileSync(distHtmlPath, 'utf-8');

    if (!template.includes('<!--app-html-->')) {
      throw new Error('Placeholder <!--app-html--> not found in dist/index.html');
    }

    const finalHtml = template.replace('<!--app-html-->', appHtml);
    fs.writeFileSync(distHtmlPath, finalHtml, 'utf-8');
    console.log(
      `Prerendered dist/index.html (${Buffer.byteLength(appHtml, 'utf-8')} bytes of HTML body)`
    );
  } finally {
    await vite.close();
  }
}

prerender().catch((err) => {
  console.error('Prerender failed:', err);
  process.exit(1);
});

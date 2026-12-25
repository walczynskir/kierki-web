import assert from 'node:assert/strict';
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const browserName = process.argv[2] ?? 'chromium';
const engines = { chromium, webkit };
assert.ok(Object.hasOwn(engines, browserName), 'Use chromium or webkit');
const site = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname;
  const file = join(site, name === '/' ? 'index.html' : name);
  if (!file.startsWith(site) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(response);
});

export { browserName };

export async function runInBrowser(check) {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const channel = browserName === 'chromium' ? process.env.GC_BROWSER_CHANNEL : undefined;
    const browser = await engines[browserName].launch({ channel });
    try {
      await check(browser, `http://127.0.0.1:${server.address().port}`);
    } finally {
      await browser.close();
    }
  } finally {
    server.close();
  }
}

export async function toolbarAction(page, id) {
  const menu = page.locator('.gc-toolbar-toggle[aria-expanded="false"]');
  if (await menu.isVisible()) await menu.tap();
  const button = page.locator('#' + id);
  if (await button.isVisible()) return button.tap();
  const label = await button.getAttribute('aria-label');
  await page.locator('#gc-toolbar-more').tap();
  return page.getByRole('button', { name: label, exact: true }).tap();
}

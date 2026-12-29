// Serves the local copy of the game and opens it in a hidden browser with our scripts loaded.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

export const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };

export async function openGame(scripts = [], timeout = 900000) {
  const root = path.resolve('game');
  if (!fs.existsSync(path.join(root, 'index.html'))) throw new Error('No local game yet. Run: npm run setup');
  const server = http.createServer((req, res) => {
    const f = path.join(root, path.normalize(decodeURIComponent(req.url.split('?')[0])));
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));

  const options = {
    timeout,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', ...(process.env.QWOP_NO_SANDBOX ? ['--no-sandbox'] : [])],
  };
  if (process.env.QWOP_CHROME) options.executablePath = process.env.QWOP_CHROME;
  else if (process.env.QWOP_CHANNEL) options.channel = process.env.QWOP_CHANNEL;
  const browser = await chromium.launch(options);
  const close = async () => {
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
    server.close();
  };

  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(timeout);
    const url = `http://127.0.0.1:${server.address().port}/index.html`;
    for (let t = 0; ; t++) {
      try {
        await page.goto(url);
        break;
      } catch (e) {
        if (t >= 3) throw e;
        await new Promise((r) => setTimeout(r, 8000));
      }
    }
    await page.waitForFunction(() => window.__G && window.__G.doneLoading, null, { timeout });
    for (const f of ['sim.js', ...scripts]) await page.evaluate(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
    await page.evaluate(() => SIM.init());
    return { page, close };
  } catch (e) {
    await close();
    throw e;
  }
}

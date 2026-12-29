// One search, in its own process. Usage: node src/worker.mjs '<settings as JSON>'
import fs from 'fs';
import os from 'os';
import { openGame, read } from './browser.mjs';

const cfg = JSON.parse(process.argv[2]), started = Date.now();
try {
  os.setPriority(0, 19); // stay out of the way of everything else on the computer
} catch {}
const log = (updates) => {
  const { m, H, vw, vm, B, C, R, Q, perStyle, pre, cut } = cfg;
  fs.appendFileSync('results/attempts.jsonl', JSON.stringify({ at: Date.now(), updates, seconds: Math.round((Date.now() - started) / 1000), from: pre, cut, m, H, vw, vm, B, C, R, Q, perStyle }) + '\n');
};
let game;
const stop = async (code) => {
  if (game) await game.close();
  process.exit(code);
};
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => stop(1));

try {
  game = await openGame(['policy.js', 'check.js', 'search.js']);
  if (cfg.libraryFiles) cfg.lib = cfg.libraryFiles.filter((f) => fs.existsSync(f)).map(read);
  if (cfg.pre) cfg.prefix = read(cfg.pre).slice(0, cfg.cut);
  const r = await game.page.evaluate(([m, c]) => SEARCH.run(m, c), [cfg.m.map((n) => read(`brains/${n}.json`)), cfg]);
  if (r.updates > 0) {
    fs.writeFileSync(cfg.out, JSON.stringify(r.keys));
    log(r.updates);
    console.log('DONE ' + r.updates);
  } else {
    log(0);
    console.log('NONE ' + JSON.stringify(r).slice(0, 200));
  }
  await stop(0);
} catch (e) {
  log(-1);
  console.log('ERROR ' + String(e).slice(0, 300));
  await stop(2);
}

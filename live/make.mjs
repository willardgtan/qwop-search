// Makes a script that replays a race on the real game page, in real time.
// Usage: node live/make.mjs races/1118.json   (writes live/replay-1118.js)
import fs from 'fs';
import path from 'path';

const file = process.argv[2], keys = JSON.parse(fs.readFileSync(file, 'utf8')), runs = [];
for (const k of keys) {
  const last = runs[runs.length - 1];
  if (last && last[0] === k) last[1]++;
  else runs.push([k, 1]);
}
const out = `live/replay-${path.basename(file, '.json')}.js`;
fs.writeFileSync(out, fs.readFileSync(new URL('template.js', import.meta.url), 'utf8').replace('__RUNS__', JSON.stringify(runs)));
console.log(`${out}: ${keys.length} key states, ${((keys.length + 1) / 30).toFixed(2)} s`);

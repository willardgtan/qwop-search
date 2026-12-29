// Keeps several searches going and builds on the best race so far. Ctrl+C to stop; progress is saved.
// Usage: npm start -- <number of searches>
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';

const N = Math.max(1, +(process.argv[2] || Math.floor(os.cpus().length / 2)));
fs.mkdirSync('results', { recursive: true });
fs.rmSync('tmp', { recursive: true, force: true });
fs.mkdirSync('tmp');

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;
const races = () =>
  ['races', 'results']
    .flatMap((d) => fs.readdirSync(d).map((f) => `${d}/${f}`))
    .filter((f) => /\/\d+[^/]*\.json$/.test(f))
    .map((f) => ({ f, n: +f.match(/\/(\d+)/)[1] }))
    .sort((a, b) => a.n - b.n);
const seconds = (n) => (n / 30).toFixed(2);
const say = (m) => {
  const line = `[${new Date().toLocaleTimeString()}] ${m}`;
  console.log(line);
  fs.appendFileSync('progress.txt', line + '\n');
};

// Settings for one search. The odds come from the attempt logs of our first night.
function settings(all, slot) {
  const c = {
    m: pick([['a', 'd'], ['a', 'e'], ['a', 'b'], ['a', 'b', 'd'], ['a', 'b', 'e']]), // agents that play the attempts out
    H: pick([75, 75, 90, 110]), // how many updates to look ahead
    B: pick([5, 8, 8, 8, 16]), // how many runners to keep
    Q: chance(0.95) ? pick([16, 24, 40, 40]) : 0, // borrowed strides per runner
    R: pick([8, 15, 30]), // random openings per runner
    C: pick([3, 3, 3, 2]), // updates to commit each round
    vw: pick([1, 2, 3, 5]), // weight on speed at the end of an attempt
    vm: pick([0, 5, 10, 20]), // weight on speed over the last second
    hold: 1,
    perStyle: chance(0.5) ? 2 : 0, // keep at most this many runners of each running style
    seed: 1 + Math.floor(Math.random() * 2e9),
  };
  if (c.Q) {
    const top = all.slice(0, 34), lib = top.slice(0, 3);
    while (lib.length < Math.min(13, top.length)) {
      const x = pick(top);
      if (!lib.includes(x)) lib.push(x);
    }
    c.libraryFiles = lib.map((x) => x.f);
  }
  // One slot in ten runs from the start line. The others branch off an earlier race.
  if (slot % 10 !== 9) {
    const from = pick(chance(0.65) ? all.slice(0, 6) : all.slice(0, 40)), z = Math.random();
    c.pre = from.f;
    if (z < 0.2) c.cut = Math.floor(Math.random() * 200); // the start
    else if (z < 0.4) c.cut = Math.floor(from.n * (0.4 + Math.random() * 0.16)); // just before the hurdle
    else c.cut = 200 + Math.floor(Math.random() * (from.n - 300));
  }
  return c;
}

let id = 0, finished = 0, none = 0, errors = 0, stopping = false;
const children = new Set(), t0 = Date.now();

function start(slot) {
  if (stopping) return;
  const all = races(), c = settings(all, slot);
  c.out = `tmp/${id++}.json`;
  const child = spawn(process.execPath, ['src/worker.mjs', JSON.stringify(c)], { stdio: ['ignore', 'pipe', 'inherit'] });
  children.add(child);
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  const timer = setTimeout(() => child.kill(), 3 * 3600e3);
  child.on('close', () => {
    clearTimeout(timer);
    children.delete(child);
    if (stopping) return;
    const m = out.match(/DONE (\d+)/), failed = /ERROR/.test(out);
    if (m && fs.existsSync(c.out)) {
      finished++;
      const n = +m[1], best = races()[0].n;
      if (n < best + 25) fs.renameSync(c.out, `results/${n}_${Date.now()}_${slot}.json`);
      else fs.unlinkSync(c.out);
      if (n < best) say(`NEW BEST ${seconds(n)} seconds (${n} updates), from ${c.pre ? `${seconds(c.cut)} s into ${c.pre}` : 'the start line'}`);
      for (const x of races().slice(60)) if (x.f.startsWith('results/')) fs.unlinkSync(x.f);
    } else if (failed) {
      if (++errors <= 5 || errors % 50 === 0) say(out.trim());
    } else none++;
    setTimeout(() => start(slot), failed ? 10000 : 200);
  });
}

const summary = () => `${finished} races finished, ${none} dead ends, ${errors} errors, ${((Date.now() - t0) / 3600e3).toFixed(1)} hours. Best ${seconds(races()[0].n)} s`;
say(`Starting ${N} searches. Best so far ${seconds(races()[0].n)} s`);
for (let i = 0; i < N; i++) setTimeout(() => start(i), i * 1500);
setInterval(() => say(summary()), 600e3);
const quit = () => {
  if (stopping) return;
  stopping = true;
  say('Stopping. ' + summary());
  for (const c of children) c.kill();
  setTimeout(() => process.exit(0), 3000);
};
process.on('SIGINT', quit);
process.on('SIGTERM', quit);

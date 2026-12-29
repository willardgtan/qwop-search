// Trims a race's finish by trying thousands of small random edits to its last few seconds.
// Usage: npm run polish -- races/1118.json [seconds to spend]
import fs from 'fs';
import { openGame, read } from './browser.mjs';

const [file, spend = '60'] = process.argv.slice(2);
const { page, close } = await openGame(['check.js']);
const r = await page.evaluate(([start, ms, seed0]) => {
  const sim = SIM, game = sim.g, COMBOS = [9, 6, 1, 2, 4, 8, 5, 10, 0];
  let best = start, seed = seed0, tries = 0, line;
  const randomInt = (n) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
  const over = () => game.fallen || game.jumpLanded;
  // Find a start state this race works from.
  for (let t = 0; t < 4; t++) {
    sim.reset();
    line = sim.snap();
    for (const k of best) {
      if (over()) break;
      sim.step(k);
    }
    if (game.jumpLanded) break;
  }
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    const back = [25, 40, 60, 90, 130][Math.floor(tries / 400) % 5], from = best.length - back;
    sim.restore(line);
    for (let i = 0; i < from; i++) sim.step(best[i]);
    const here = sim.snap();
    for (let q = 0; q < 400; q++) {
      tries++;
      sim.restore(here);
      let tail = best.slice(from);
      for (let z = 1 + randomInt(4); z > 0; z--) {
        const a = randomInt(tail.length), len = 1 + randomInt(7), k = COMBOS[randomInt(9)];
        for (let j = a; j < Math.min(tail.length, a + len); j++) tail[j] = k;
      }
      const used = [];
      for (const k of tail) {
        if (used.length >= back - 1) break; // only faster finishes are interesting
        sim.step(k);
        used.push(k);
        if (over()) break;
      }
      if (game.jumpLanded && game.score >= 100 && !game.fallen) {
        best = best.slice(0, from).concat(used);
        break;
      }
    }
  }
  return { tries, keys: best, runs: CHECK.replay(best, 4) };
}, [read(file), +spend * 1000, 1 + Math.floor(Math.random() * 1e9)]);
await close();
const ok = r.runs.filter((x) => x.finished), before = read(file).length;
if (ok.length && r.keys.length < before) {
  fs.mkdirSync('results', { recursive: true });
  const out = `results/${ok[0].updates}_polished_${Date.now()}.json`;
  fs.writeFileSync(out, JSON.stringify(r.keys));
  console.log(`${before - r.keys.length} updates faster: ${ok[0].gameClock.toFixed(2)} s, finished ${ok.length} of 4 replays. Saved ${out}`);
} else console.log(`No faster finish in ${r.tries} tries.`);
process.exit(0);

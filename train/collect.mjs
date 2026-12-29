// Turns race files into training examples: what the runner's body looked like, and which keys the race pressed next.
// Usage: node train/collect.mjs races/*.json   (writes train/examples.json)
import fs from 'fs';
import { openGame, read } from '../src/browser.mjs';

const { page, close } = await openGame(['policy.js']);
const out = [];
for (const f of process.argv.slice(2)) {
  const r = await page.evaluate((keys) => {
    const sim = SIM, game = sim.g;
    // Q+W behaves like Q, and O+P like O, so treat them as one. Then map to the agents' 11 actions.
    const simplify = (k) => (k & 1 ? 1 : k & 2 ? 2 : 0) | (k & 4 ? 4 : k & 8 ? 8 : 0);
    const ACTION = { 5: 1, 9: 2, 1: 3, 6: 4, 10: 5, 2: 6, 4: 8, 8: 9, 0: 10 };
    for (let t = 0; t < 2; t++) {
      sim.reset();
      const inputs = [], actions = [];
      for (let i = 0; i < keys.length; i++) {
        inputs.push(POLICY.observe().map((v) => +v.toFixed(4)));
        // The agents hold a key for 3 updates, so label with the most common key of the next 3.
        const count = {};
        for (const k of keys.slice(i, i + 3).map(simplify)) count[k] = (count[k] || 0) + 1;
        let top = simplify(keys[i]);
        for (const k in count) if (count[k] > count[top]) top = +k;
        actions.push(ACTION[top]);
        sim.step(keys[i]);
        if (game.fallen || game.jumpLanded) break;
      }
      if (game.jumpLanded && !game.fallen) return { inputs, actions };
    }
    return null;
  }, read(f));
  if (r) out.push({ race: f, ...r });
  else console.log('Skipped (did not finish):', f);
}
await close();
fs.writeFileSync('train/examples.json', JSON.stringify(out));
console.log(`${out.length} races, ${out.reduce((s, r) => s + r.actions.length, 0)} examples`);
process.exit(0);

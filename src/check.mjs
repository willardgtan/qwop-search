// Replays race files through the game's own update function. Usage: npm run check -- races/1118.json
import { openGame, read } from './browser.mjs';

const files = process.argv.slice(2);
if (!files.length) {
  console.log('Usage: npm run check -- races/1118.json');
  process.exit(1);
}
const { page, close } = await openGame(['check.js']);
let bad = 0;
for (const f of files) {
  const keys = read(f), runs = await page.evaluate((k) => CHECK.replay(k, 4), keys);
  const ok = runs.filter((r) => r.finished);
  console.log(`\n${f}: ${keys.length} key states`);
  runs.forEach((r, i) => console.log(`  replay ${i + 1}: ${r.finished ? 'FINISHED' : r.fell ? 'fell' : 'did not finish'}, ${r.metres} m, game clock ${r.gameClock} s, ${r.updates} updates`));
  console.log(ok.length ? `  RESULT: ${ok[0].gameClock.toFixed(2)} s, finished ${ok.length} of 4 replays` : '  RESULT: no finish');
  if (!ok.length) bad++;
}
await close();
process.exit(bad ? 1 : 0);

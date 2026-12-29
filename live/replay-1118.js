// Replays a planned race on the real QWOP page, in real time.
// Open https://foddy.net/legacy/Athletics.html, open the browser console, paste this whole file and press Enter.
// It reloads the game in a frame, starts a race, and sends ordinary key events in step with the game's updates.
// Keep the tab visible: browsers slow hidden tabs down.
(async () => {
  const RUNS = [[2,1],[5,1],[8,1],[6,4],[5,3],[6,8],[4,2],[2,2],[4,9],[5,2],[9,4],[2,2],[9,11],[5,2],[9,3],[6,3],[2,6],[10,8],[2,7],[6,5],[4,1],[12,6],[9,3],[5,4],[1,6],[5,5],[9,1],[1,5],[9,1],[1,1],[8,2],[9,3],[10,6],[2,3],[10,10],[2,3],[10,2],[2,6],[1,9],[5,9],[9,1],[1,8],[10,2],[2,2],[10,16],[2,3],[10,1],[2,2],[0,1],[2,2],[0,2],[1,2],[5,1],[1,2],[5,1],[1,2],[5,7],[9,2],[5,2],[9,1],[1,2],[9,3],[2,3],[10,2],[2,1],[10,1],[2,3],[10,3],[2,1],[10,7],[2,1],[10,1],[2,1],[10,2],[0,4],[1,3],[5,5],[1,3],[5,6],[9,2],[1,4],[6,1],[0,2],[2,3],[10,12],[2,1],[10,1],[2,1],[10,3],[2,1],[1,5],[5,7],[1,3],[5,7],[9,1],[1,8],[9,2],[2,2],[10,1],[2,3],[10,12],[2,1],[10,3],[2,1],[0,4],[1,4],[5,2],[1,6],[5,5],[9,1],[1,3],[6,1],[0,4],[2,6],[10,14],[2,1],[1,1],[0,3],[1,1],[5,1],[1,9],[5,6],[9,2],[1,5],[0,1],[8,2],[2,2],[0,1],[2,8],[10,15],[0,1],[2,1],[0,4],[1,4],[5,3],[1,3],[5,5],[9,6],[4,1],[0,1],[1,1],[0,1],[2,3],[10,3],[2,1],[10,13],[2,1],[1,5],[5,2],[1,1],[5,3],[1,3],[5,7],[9,1],[1,3],[6,1],[0,3],[2,6],[10,13],[2,1],[1,2],[0,3],[1,2],[5,5],[1,4],[5,3],[1,1],[5,1],[9,1],[1,4],[6,1],[0,2],[2,1],[0,2],[2,1],[10,5],[2,1],[10,11],[2,1],[1,5],[5,1],[1,1],[5,6],[1,1],[5,6],[9,2],[1,3],[6,1],[0,3],[10,3],[2,1],[10,17],[2,1],[0,4],[1,1],[0,1],[1,9],[5,6],[9,1],[1,5],[8,4],[6,1],[0,2],[2,5],[10,14],[2,1],[0,6],[1,9],[5,6],[9,1],[1,4],[4,1],[0,2],[2,9],[10,12],[0,4],[2,2],[5,2],[1,2],[5,1],[1,3],[5,7],[9,1],[1,4],[4,1],[2,1],[1,1],[0,2],[2,2],[10,3],[2,1],[10,13],[2,1],[1,3],[0,2],[5,5],[1,2],[5,2],[1,1],[5,6],[9,1],[1,5],[6,1],[0,2],[2,3],[10,4],[2,1],[10,12],[2,1],[1,1],[0,1],[1,1],[0,2],[1,2],[5,2],[1,1],[5,2],[1,1],[5,9],[9,1],[1,3],[8,4],[6,2],[2,1],[6,1],[2,4],[10,15],[0,6],[1,9],[5,6],[9,1],[1,5],[8,4],[6,1],[0,2],[2,5],[10,15],[0,2],[1,6],[5,2],[1,6],[5,5],[9,1],[1,3],[6,1],[0,1],[1,1],[2,6],[10,3],[2,1],[10,5],[2,1],[10,6],[0,3],[1,4],[5,1],[1,7],[5,5],[9,1],[1,4],[4,1],[0,4],[2,1],[10,2],[2,1],[10,15],[2,1],[6,11],[3,1],[5,3],[6,3],[0,6]]; // [keys, number of updates]; 1 = Q, 2 = W, 4 = O, 8 = P
  const plan = RUNS.flatMap(([k, n]) => new Array(n).fill(k));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const page = location.pathname;
  document.body.innerHTML = '<h2 id="clock" style="font-family:sans-serif">Loading...</h2><iframe id="game" style="border:0;width:1100px;height:640px"></iframe>';
  const frame = document.getElementById('game'), clock = document.getElementById('clock');
  frame.src = page;
  await new Promise((r) => (frame.onload = r));
  const w = frame.contentWindow;

  // The game keeps its main object private, so catch it as it sets up the runner's right ankle.
  w.Object.defineProperty(w.Object.prototype, 'rightAnkle', {
    configurable: true,
    get: () => undefined,
    set(v) {
      w.__game = this;
      delete w.Object.prototype.rightAnkle;
      this.rightAnkle = v;
    },
  });
  while (!w.__game) await wait(100);
  await wait(1000);
  const game = w.__game, canvas = w.document.querySelector('canvas'), box = canvas.getBoundingClientRect();
  for (const type of ['mousemove', 'mousedown', 'mouseup', 'click'])
    canvas.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: box.x + 320, clientY: box.y + 285, view: w }));
  await wait(300);

  const key = (letter, type) => {
    const e = new w.KeyboardEvent(type, { key: letter, bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { get: () => letter.toUpperCase().charCodeAt(0) });
    w.document.dispatchEvent(e);
  };
  let held = 0, at = -1, started = 0;
  const hold = (k) => {
    'qwop'.split('').forEach((letter, i) => {
      if ((k ^ held) & (1 << i)) key(letter, k & (1 << i) ? 'keydown' : 'keyup');
    });
    held = k;
  };

  // Send each key change just before the game update it belongs to. The update itself is not changed.
  const update = game.update;
  game.update = function (dt) {
    if (at >= 0 && !game.gameEnded) hold(at < plan.length ? plan[at++] : 0);
    return update.call(this, dt);
  };

  // A few races work from only one of the game's two start states, so try again from the other one.
  for (let t = 0; t < 2; t++) {
    key('r', 'keydown');
    key('r', 'keyup');
    if (t) {
      await wait(500);
      key('r', 'keydown');
      key('r', 'keyup');
    }
    started = performance.now();
    at = 0;
    while (!game.gameEnded) {
      clock.textContent = ((performance.now() - started) / 1000).toFixed(1) + ' s';
      await wait(50);
    }
    at = -1;
    hold(0);
    const real = ((performance.now() - started) / 1000).toFixed(2), won = game.jumpLanded && !game.fallen;
    clock.textContent = `${won ? 'Finished' : 'Fell'}: game clock ${game.scoreTime.toFixed(2)} s, stopwatch ${real} s`;
    if (won) break;
    await wait(2000);
  }
})();

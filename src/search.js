// The search. Runs inside the game page, next to sim.js (fast physics) and policy.js (the trained agents).
//
// Idea: at every moment, try many short openings, let a trained agent finish each one for a few
// seconds, and keep the attempts that end up furthest ahead. Commit 2-3 updates and repeat.
// The game runs 30 updates a second. A key state is a number: 1 = Q, 2 = W, 4 = O, 8 = P, added together.
window.SEARCH = {
  async run(models, cfg) {
    const sim = SIM, game = sim.g;
    const agents = models.map((m) => POLICY.load(m));
    const KEY_COMBOS = [9, 6, 1, 2, 4, 8, 5, 10, 0];
    const finished = () => game.fallen || game.jumpLanded;

    // Seeded random numbers, so a search can be repeated exactly.
    let seed = cfg.seed || 1;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const randomInt = (n) => Math.floor(random() * n);
    const randomCombo = () => KEY_COMBOS[randomInt(9)];

    // ---- Library of strides: every body position seen in earlier fast races, with the keys that followed.
    const buildLibrary = (races) => {
      const poses = [], keys = [], raceOf = [];
      races.forEach((race, r) => {
        for (let attempt = 0; attempt < 2; attempt++) {
          sim.reset();
          const seen = [], pressed = [];
          for (const k of race) {
            seen.push(Float32Array.from(POLICY.observe()));
            pressed.push(k);
            sim.step(k);
            if (finished()) break;
          }
          if (!game.jumpLanded || game.fallen) continue; // some races only work from one of the two start states
          for (let i = 20; i < seen.length - 40; i++) {
            poses.push(seen[i]);
            keys.push([pressed, i]);
            raceOf.push(r);
          }
          break;
        }
      });
      const D = 71, mean = new Float64Array(D), scale = new Float64Array(D);
      for (const p of poses) for (let j = 0; j < D; j++) mean[j] += p[j] / poses.length;
      for (const p of poses) for (let j = 0; j < D; j++) scale[j] += (p[j] - mean[j]) ** 2 / poses.length;
      for (let j = 0; j < D; j++) scale[j] = scale[j] > 1e-9 ? 1 / scale[j] : 0;
      return { poses, keys, raceOf, scale, races: races.length };
    };
    const library = cfg.lib && cfg.lib.length ? buildLibrary(cfg.lib) : null;

    // The most similar position in each library race, closest races first.
    const mostSimilar = (count) => {
      const now = POLICY.observe(), best = new Array(library.races).fill(null);
      for (let i = 0; i < library.poses.length; i++) {
        const pose = library.poses[i], r = library.raceOf[i], limit = best[r] ? best[r][0] : 1e18;
        let d = 0;
        for (let j = 0; j < 71 && d < limit; j++) d += (pose[j] - now[j]) ** 2 * library.scale[j];
        if (d < limit) best[r] = [d, i];
      }
      return best.filter((b) => b && b[0] > 1e-6).sort((a, b) => a[0] - b[0]).slice(0, count);
    };

    // Copy the next 12-51 key presses from a library race, sometimes shifted by one update.
    const borrowStride = (index) => {
      const [race, at] = library.keys[index];
      let keys = race.slice(at, at + 12 + Math.floor(random() * 40));
      const z = random();
      if (z < 0.3) keys.splice(Math.floor(random() * Math.min(25, keys.length)), 1);
      else if (z < 0.45) {
        const j = Math.floor(random() * Math.min(25, keys.length));
        keys.splice(j, 0, keys[j]);
      } else if (z < 0.6) keys = keys.slice(1);
      return keys.map((k) => [k, 1]);
    };

    // ---- One attempt: play the opening, then let the agent run until the horizon. Returns its score.
    const attempt = (snapshot, opening, agent, horizon) => {
      sim.restore(snapshot);
      const torso = sim.parts()[0], keys = [], xs = [], posture = [];
      const press = (k) => {
        sim.step(k);
        keys.push(k);
        xs.push(sim.x());
        if (cfg.perStyle) posture.push(torso.getAngle(), torso.getWorldCenter().y);
      };
      for (const [k, updates] of opening) for (let i = 0; i < updates && keys.length < horizon && !finished(); i++) press(k);
      while (keys.length < horizon && !finished()) {
        const k = agent.act();
        for (let i = 0; i < 3 && keys.length < horizon && !finished(); i++) press(k);
      }
      const n = keys.length, won = game.jumpLanded && game.score >= 100 && !game.fallen;
      let score;
      if (game.jumpLanded) score = won ? 2000 - n * 2.2 : -1000; // finished: fewer updates is better
      else if (game.fallen) score = -1000 + n;
      else {
        const recentSpeed = n > 30 ? (xs[n - 1] - xs[n - 31]) / 30 : 0;
        score = torso.getWorldCenter().x + cfg.vw * torso.getLinearVelocity().x * 0.04 + (cfg.vm || 0) * recentSpeed;
      }
      // Running style = average lean and height of the torso over the last 60 updates, in coarse steps.
      let style = 0;
      if (cfg.perStyle) {
        let lean = 0, height = 0, m = 0;
        for (let i = Math.max(0, posture.length - 120); i < posture.length; i += 2) {
          lean += posture[i];
          height += posture[i + 1];
          m++;
        }
        style = Math.round(lean / m / 0.12) + '|' + Math.round(height / m / 0.25);
      }
      return { score, style, keys, won, n };
    };

    // ---- Start: replay the kept part of an earlier race (or nothing, for a run from the start line).
    POLICY.race(agents[0], 3);
    sim.reset();
    const prefix = cfg.prefix || [];
    for (let t = 0; t < 2; t++) {
      if (t) {
        POLICY.race(agents[0], 3); // flips the game into its other start state
        sim.reset();
      }
      for (const k of prefix) {
        sim.step(k);
        if (finished()) break;
      }
      if (!finished()) break;
    }
    // Runs from the start line usually plan the first 240 updates more finely.
    const careful =
      !prefix.length && (cfg.carefulStart !== undefined ? cfg.carefulStart : random() < 0.7)
        ? { until: 240, width: random() < 0.5 ? 8 : 12, random: 40, hold: random() < 0.7 ? 6 : 12, horizon: random() < 0.5 ? 100 : 130 }
        : null;

    let beam = [{ snapshot: sim.snap(), keys: prefix.slice(), plan: null }];
    let best = null;
    for (let round = 1; ; round++) {
      const at = beam[0].keys.length, early = careful && at < careful.until;
      const commit = early ? (at < 90 ? 1 : 2) : cfg.C || 3;
      const horizon = early ? careful.horizon : cfg.H;
      const width = early ? careful.width : cfg.B;
      const randomTries = early ? careful.random : cfg.R || 0;
      const maxHold = early ? careful.hold : 6;

      const candidates = [];
      for (const from of beam) {
        const tries = [], go = (opening, agent) => tries.push(attempt(from.snapshot, opening, agent, horizon));
        // 1. keep following the current plan
        if (from.plan && from.plan.length >= commit) go(from.plan.map((k) => [k, 1]), agents[0]);
        // 2. each agent on its own, and after each key combination
        for (const agent of agents) {
          go([], agent);
          for (const k of KEY_COMBOS) go([[k, cfg.hold && random() < 0.4 ? 1 + randomInt(6) : 3]], agent);
        }
        // 3. strides borrowed from earlier races
        if (library && cfg.Q) {
          sim.restore(from.snapshot);
          const near = mostSimilar(cfg.Q > 12 ? 8 : 5);
          for (let r = 0; r < cfg.Q && near.length; r++) go(borrowStride(near[r % near.length][1]), agents[randomInt(agents.length)]);
        }
        // 4. two random key combinations in a row
        for (let r = 0; r < randomTries; r++)
          go([[randomCombo(), 1 + randomInt(maxHold)], [randomCombo(), 1 + randomInt(maxHold)]], agents[randomInt(agents.length)]);

        tries.sort((a, b) => b.score - a.score);
        for (const t of tries.slice(0, width > 1 ? (cfg.perStyle ? 10 : 4) : 1)) candidates.push({ from, t });
      }

      candidates.sort((a, b) => b.t.score - a.t.score);
      const top = candidates[0];
      if (top.t.won && ((top.from.wins || 0) >= 6 || top.t.n <= commit)) {
        best = top.from.keys.concat(top.t.keys);
        break;
      }

      // Keep the best few, at most cfg.perStyle of each running style, and move each one forward.
      const next = [], seen = new Set(), styles = {};
      for (const { from, t } of candidates) {
        const id = t.score.toFixed(5);
        if (seen.has(id)) continue;
        if (cfg.perStyle && !t.won) {
          if ((styles[t.style] || 0) >= cfg.perStyle) continue;
          styles[t.style] = (styles[t.style] || 0) + 1;
        }
        seen.add(id);
        sim.restore(from.snapshot);
        const now = t.keys.slice(0, commit);
        for (const k of now) {
          if (finished()) break;
          sim.step(k);
        }
        if (game.fallen) continue;
        next.push({ snapshot: sim.snap(), keys: from.keys.concat(now), plan: t.keys.slice(commit), wins: t.won ? (from.wins || 0) + 1 : 0 });
        if (next.length >= width) break;
      }
      if (!next.length) return { fail: at };
      if (round > 900) return { fail: 'too long' };
      beam = next;
      if (round % 30 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    // Only the game's own, unmodified update decides the official time.
    const win = CHECK.replay(best, 4).filter((r) => r.finished).sort((a, b) => a.updates - b.updates)[0];
    return { updates: win ? win.updates : -1, keys: best };
  },
};

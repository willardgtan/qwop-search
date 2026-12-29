// Replays a race through the game's own update function, from several resets, and reports what the game says.
window.CHECK = {
  replay(keys, times = 4) {
    const sim = SIM, game = sim.g, out = [];
    for (let t = 0; t < times; t++) {
      sim.reset();
      for (const k of keys) {
        sim.full(k);
        if (game.gameEnded) break;
      }
      out.push({
        updates: sim.S.n,
        seconds: +(sim.S.n / 30).toFixed(3),
        gameClock: +game.scoreTime.toFixed(3),
        metres: game.score,
        fell: game.fallen,
        finished: !!(game.jumpLanded && !game.fallen && game.score >= 100),
      });
    }
    return out;
  },
};

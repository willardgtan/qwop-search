# qwop-search

**QWOP's 100 metres in 37.10 seconds**, on Bennett Foddy's original game, by a search built on [Wesley Liao's trained agents](https://github.com/Wesleyliao/QWOP-RL).

By Chuck Tanner, with code written by Claude (Anthropic's AI).

https://github.com/user-attachments/assets/f5d19549-0ce7-4fc2-9064-779ad9e48f61

| | Time |
|---|---|
| This project, replayed in a local copy of the game | **37.10 s** |
| This project, run live on foddy.net | **37.27 s** |
| Wesley Liao's agent, the starting point | 47.34 s |

## What this is, and what it isn't

- A **search plans every key press ahead of time**. A script then replays the plan in the real game, in step with the game's updates.
- It is **not an AI reacting live**, and not a person playing. Wesley's agent does react live, so the two times aren't the same kind of result.
- The physics, track, clock and starting position are the game's own, unchanged.
- For a neural network that does react live, with no plan, see [qwop-brain](https://github.com/willardgtan/qwop-brain).
- It isn't an official record and hasn't been submitted anywhere. It's the fastest documented run I could find on the original game. If you know of a faster one, please open an issue.

## Check it yourself

You need [Node](https://nodejs.org) 20 or newer, and git.

```bash
npm install
npm run setup                        # gets the game page from Wesley's repo, and a browser to run it in
npm run check -- races/1113.json
```

The checker replays the race four times through the game's own update function and prints what the game reports:

```
races/1113.json: 1112 key states
  replay 1: FINISHED, 100 m, game clock 37.1 s, 1113 updates
  ...
  RESULT: 37.10 s, finished 4 of 4 replays
```

To watch it on the real site, open <https://foddy.net/legacy/Athletics.html>, paste [`live/replay-1118.js`](live/replay-1118.js) into the browser console and keep the tab visible. (As always, read a script before you paste it into a console.)

The game's results screen shows the time divided by 10, so this run appears there as "3.7 seconds".

## How it works

Wesley's agent already knew the hard part, which is running without falling over. It looks at the runner and picks one key. This project gives it time to think:

1. **Rewind.** [`sim.js`](src/sim.js) steps the game's physics directly, several hundred times faster than real time, and can save and restore any moment.
2. **Try many futures.** At each moment, [`search.js`](src/search.js) tries dozens of short key sequences. A trained agent plays each one forward for 2 to 4 seconds.
3. **Keep the best few,** move them forward 2 or 3 updates, and repeat until the finish.
4. **Borrow strides.** When the runner is in a position seen in an earlier fast race, the search also tries the keys that followed there.
5. **Branch off the best races.** [`run.mjs`](src/run.mjs) runs many searches at once. Most take a fast race, jump to a point partway through, and look for a quicker way to finish.
6. **Trim the finish.** [`polish.mjs`](src/polish.mjs) tries thousands of small edits to the last few seconds.
7. **Retrain.** [`train/`](train) teaches one of Wesley's agents from the fast races, and it joins the mix.

### What helped

These were small tests, so treat them as hints:

- **Borrowed strides** won 5 of 6 side-by-side tests, and were used in most of the record-breaking runs.
- **Keeping different running styles** (at most two runners of each) did as well or better in 4 of 4 tests: 2 wins and 2 ties.
- **Retraining** wasn't a clear win. The second retrained agent tied the first, 3 to 3.
- **Looking for a faster stride** from the middle of the race found nothing better than the one it already had.

### Progress

| Updates | Time | File |
|---|---|---|
| 1237 | 41.23 s | [`races/1237.json`](races/1237.json) |
| 1180 | 39.33 s | [`races/1180.json`](races/1180.json) |
| 1154 | 38.47 s | [`races/1154.json`](races/1154.json) |
| 1139 | 37.97 s | [`races/1139.json`](races/1139.json) |
| 1118 | 37.27 s | [`races/1118.json`](races/1118.json) |
| 1113 | 37.10 s | [`races/1113.json`](races/1113.json) |

All except the 37.10 s race were also run live on foddy.net. The game makes 30 updates a second, so time is updates divided by 30. Under 37 seconds takes 1109 updates or fewer.

## Try to beat it

```bash
npm start -- 8                                # run 8 searches at once; Ctrl+C to stop
npm run polish -- races/1113.json 120         # spend 2 minutes trimming the finish
node live/make.mjs races/1118.json            # make a live replay script from any race
```

New races are saved in `results/`, and later searches build on them. Each search uses about one processor thread and can take from under a minute to an hour or more.

To retrain an agent (needs Python with PyTorch and NumPy):

```bash
node train/collect.mjs races/*.json
python train/finetune.py
```

### Race files

A race is a JSON list with one number per game update, saying which keys are down: Q = 1, W = 2, O = 4, P = 8, added together. So `9` is Q and P.

A race counts if the checker reports a finish: 100 m, landed, not fallen. The game has two slightly different starting states after a reset, and some races only work from one of them. That's why the checker does four replays (`1237.json` finishes 2 of 4).

## Credits

- **[Wesley Liao](https://github.com/Wesleyliao/QWOP-RL)** trained the agents this is built on, and [wrote about how](https://towardsdatascience.com/achieving-human-level-performance-in-qwop-using-reinforcement-learning-and-imitation-learning-81b0a9bbac96). They're included with his permission. See [CREDITS.md](CREDITS.md) for which files are his.
- **Bennett Foddy** made [QWOP](https://foddy.net). The game isn't included here. Setup downloads the copy in Wesley's repo.

## License

The code and race files are under the [MIT License](LICENSE). It covers everything here **except the `brains/` folder**: those are Wesley Liao's agents and two retrained from them, included with his permission. Please check with Wesley before reusing them. QWOP belongs to Bennett Foddy.

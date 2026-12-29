# Whose work is what

| File | Origin |
|---|---|
| `brains/a.json` | Wesley Liao's agent, `FastDQN_2hr_500000_steps`. Converted to JSON, otherwise unchanged |
| `brains/b.json` | Wesley Liao's agent, `FastDQN_2hr`. Converted to JSON, otherwise unchanged |
| `brains/d.json`, `brains/e.json` | `a.json`, retrained in this project on races found by the search |
| `src/`, `train/`, `live/`, `races/` | This project |
| QWOP itself | Bennett Foddy. Not included. `npm run setup` downloads the copy in Wesley's repo |

Wesley's agents come from [QWOP-RL](https://github.com/Wesleyliao/QWOP-RL) and are included with his permission, given to Chuck Tanner in December 2026. If you want to reuse them, please credit Wesley and check with him.

The MIT License in this repo covers `src/`, `train/`, `live/` and `races/`. It does not cover anything in `brains/`.

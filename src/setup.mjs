// First-time setup: gets the game page from Wesley Liao's public QWOP-RL repo and builds a local copy.
// Only page wiring changes: we keep a handle on the game object and drop two on-page timers. The physics is untouched.
import fs from 'fs';
import { execFileSync } from 'child_process';

if (!fs.existsSync('QWOP-RL')) execFileSync('git', ['clone', '-c', 'core.autocrlf=false', '--depth', '1', 'https://github.com/Wesleyliao/QWOP-RL'], { stdio: 'inherit' });
const from = 'QWOP-RL/game/';
let code = fs.readFileSync(from + 'QWOP2.min.js', 'utf8').replace(/\r\n/g, '\n');
const replace = (a, b, start = 0) => {
  const i = code.indexOf(a, start);
  if (i < 0) throw new Error('The game file has changed. Could not find: ' + a);
  code = code.slice(0, i) + b + code.slice(i + a.length);
};
replace('(d.__name__ = !0),', '(d.__name__ = !0),(window.__G=null),(window.__L=l),', code.indexOf('(i.Main = d)'));
replace('ready: function() {\n        var t = window.document.getElementById("gameContent"),', 'ready: function() {\n        window.__G=this;var t = window.document.getElementById("gameContent"),');
replace('var timerInterval = setInterval(timerFunction, 30);', '');
replace('var actionsInterval = setInterval(actionsFunction, 30);', '');

fs.mkdirSync('game', { recursive: true });
fs.writeFileSync('game/Q.js', code);
for (const d of ['assets', 'lib']) fs.cpSync(from + d, 'game/' + d, { recursive: true });
fs.writeFileSync(
  'game/index.html',
  '<html><body><div id="gameContent"><div id="window1"></div></div><span id="timer"></span><span id="actions"></span></body><script src="./lib/howler.js"></script><script src="./Q.js"></script></html>',
);
console.log('Local game built.');

// node logic.test.js
const a = require('assert'), L = require('./logic.js');
const now = new Date(2026, 11, 22, 15).getTime();
a.equal(L.elapsed({ acc: 60, since: now - 5000 }, now), 65);
a.equal(L.elapsed({ acc: 60, since: null }, now), 60);
a.equal(L.elapsed(null, now), 0);
a.deepEqual([45, 3599, 3600, 4800, 7500].map(L.fmt), ['45 s', '1h', '1h', '1h20', '2h05']);
a.deepEqual([59, 3661].map(L.clock), ['00:59', '1:01:01']);
for (const d of [7, 30, 90]) {
  const b = L.buckets(d, now);
  a.equal(b[0].from, L.dayStart(now, 1 - d)); a.equal(b.at(-1).to, L.dayStart(now, 1));
  b.slice(1).forEach((x, i) => a.equal(x.from, b[i].to));
}
const at = n => ({ at: L.dayStart(now, -n) + 1 });
a.equal(L.streak([at(0), at(1), at(1), at(3)], now), 2);
a.equal(L.streak([at(1), at(2)], now), 2);   // ainda não estudou hoje: a sequência não zera
a.equal(L.streak([at(2)], now), 0);
const cal = L.month([at(0), at(2), at(2), at(5)], now, 0), st = n => cal.days[n - 1].state;
a.deepEqual([cal.pad, cal.days.length, cal.days[19].list.length], [2, 31, 2]);   // 1/12/2026 é terça
a.deepEqual([16, 17, 18, 20, 21, 22, 23].map(st), ['before', 'yes', 'no', 'yes', 'no', 'yes', 'future']);
a.equal(L.month([at(3)], now, 0).days[21].state, 'today');
a.deepEqual([L.month([], now, -10).days.length, L.month([], now, -12).first], [28, new Date(2025, 11, 1).getTime()]);
a.equal(L.progress({ level: 3, subs: [{ level: 0 }, { level: 3 }] }), .5);
a.equal(L.progress({ level: 3, subs: [] }), 1);
// Cópia: ida e volta idêntica, e arquivo estranho nunca entra.
const T = { id: 'a', subject: 'M', name: 'Funções', color: '#6c78ff', made: 1, level: 0, subs: [{ id: 'a1', name: 'Log', shade: 5, level: 3 }] }, Z = { id: 't1', topicId: 'a', subId: null, sec: 65, at: now };
const back = L.readBackup(L.makeBackup([T], [Z], now));
a.deepEqual(back, { at: now, topics: [T], sessions: [Z] });
for (const bad of ['', 'oi', 'null', '[]', '{"app":"outro","topics":[],"sessions":[]}', '{"app":"estudos","topics":{}}']) a.throws(() => L.readBackup(bad));
const odd = L.readBackup(JSON.stringify({ app: 'estudos', topics: [null, { id: '../x', name: 'n' }, { id: '__proto__', name: 'n' }, { ...T, color: '"><img>', level: 99, subs: 'x' }], sessions: [{ ...Z, sec: -1 }, { ...Z, sec: 'x' }, { ...Z, at: null }, 3] }));
a.deepEqual([odd.topics, odd.sessions], [[{ ...T, color: L.COLORS[0], level: 0, subs: [] }], []]);
// Texto legível em todos os tons, das cores prontas e de extremos escolhidos pelo usuário.
for (const c of [...L.COLORS, '#000000', '#ffffff', '#808080', '#ff0000', '#00ff00']) {
  for (const i of L.STEPS.keys()) { const g = L.shade(c, i), k = L.ink(...g); g.forEach(x => a.ok(L.contrast(k, x) >= 3, `${c} tom ${i}: ${L.contrast(k, x)}`)); }
}
a.match(L.shade('"><script>', 0)[0], /^#[0-9a-f]{6}$/);
// Céu: o texto precisa ser legível em todos os minutos do dia, inclusive no pôr do sol.
let worst = [99];
for (let m = 0; m < 1440; m++) {
  const s = L.sky(new Date(2026, 11, 22, 0, m).getTime());
  a.ok(s.night >= 0 && s.night <= 1);
  for (const bg of [s.top, L.blend(s.top, s.low, .45)]) { const c = L.contrast(s.ink, bg); if (c < worst[0]) worst = [c, (m / 60).toFixed(2), bg, s.ink]; }
}
a.ok(worst[0] >= 3, 'pior contraste do céu: ' + worst);
const moon = (h, m = 0) => L.sky(new Date(2026, 11, 22, h, m).getTime()).moon;
a.deepEqual([moon(0), moon(5), moon(5, 30), moon(6), moon(12), moon(17, 30), moon(18), moon(18, 30), moon(23)], [1, 1, .5, 0, 0, 0, .5, 1, 1]);
const night = h => L.sky(new Date(2026, 11, 22, h).getTime()).night;
a.equal(night(12), 0); a.equal(night(22), 1); a.ok(night(16) < night(17) && night(17) < night(18));
console.log('ok, pior contraste do céu:', worst.join(' '));

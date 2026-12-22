// Regras puras do app, sem DOM: a página usa como globais e o teste importa no Node.
const LEVELS = ['A começar', 'Aprendendo', 'Praticando', 'Dominado'];
const COLORS = ['#6c78ff', '#ff9f3f', '#1a5598', '#ef5558', '#2fb98a', '#f2b705', '#b0449c', '#4a9fe0'];
// Quanto cada tom de subtópico puxa a cor do tópico para o branco (+) ou para o escuro (-).
const STEPS = [.66, .46, .24, .04, -.18, -.38];

const hex = c => /^#[0-9a-f]{6}$/i.test(c) ? c : COLORS[0];
const rgb = c => [1, 3, 5].map(i => parseInt(hex(c).slice(i, i + 2), 16));
const toHex = v => '#' + v.map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
const blend = (a, b, k) => { const to = rgb(b); return toHex(rgb(a).map((n, i) => n + (to[i] - n) * k)); };
const mix = (c, amount) => blend(c, amount > 0 ? '#ffffff' : '#14122b', Math.abs(amount));
const lum = c => rgb(c).map(n => (n /= 255) <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
  .reduce((s, n, i) => s + n * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
function ink(...bgs) {
  const worst = c => Math.min(...bgs.map(b => contrast(c, b)));
  return worst('#1d1a16') >= worst('#ffffff') ? '#1d1a16' : '#ffffff';
}
// Subtópico = degradê entre dois tons vizinhos da cor do tópico.
const shade = (c, i) => { const s = STEPS[i] ?? STEPS[3]; return [mix(c, s), mix(c, s - .16)]; };

// Céu por hora local: [hora, cor de cima, cor de baixo, quanto de noite há (0 a 1)].
const SKY = [
  [0, '#141335', '#3a3a80', 1], [4.75, '#141335', '#3a3a80', 1], [5.5, '#54408c', '#f0957a', .6], [7, '#ffc936', '#ffe68f', 0],
  [15, '#ffc936', '#ffe68f', 0], [16.5, '#ffab45', '#ffd98c', .2], [17.5, '#f58a55', '#ffb877', .4], [18.25, '#54408c', '#e57c66', .7],
  [19.25, '#141335', '#3a3a80', 1], [24, '#141335', '#3a3a80', 1],
];
function sky(ms) {
  const d = new Date(ms), h = d.getHours() + d.getMinutes() / 60, i = SKY.findIndex(s => s[0] > h), p = SKY[i - 1], q = SKY[i], k = (h - p[0]) / (q[0] - p[0]);
  const top = blend(p[1], q[1], k), low = blend(p[2], q[2], k);
  // O texto ocupa a metade de cima do céu.
  // moon: 0 = só o sol, 1 = só a lua; no meio, um desce enquanto o outro sobe (5h às 6h e 17h30 às 18h30).
  const moon = h < 12 ? Math.min(1, Math.max(0, 6 - h)) : Math.min(1, Math.max(0, h - 17.5));
  return { top, low, moon, morning: h < 12, night: p[3] + (q[3] - p[3]) * k, ink: ink(top, blend(top, low, .45)) };
}

// Quem sai desce para a direita e encolhe; quem entra vem da esquerda. away: 0 = no centro, 1 = escondido atrás do livro.
const place = (away, side) => `translate(${195 + 130 * away * side} ${136 + 170 * away ** 2.2}) scale(${1 - .5 * away}) translate(-195 -136)`;

const elapsed = (t, now) => t ? t.acc + (t.since ? Math.max(0, now - t.since) / 1000 : 0) : 0;

function fmt(sec) {
  if (sec < 60) return Math.round(sec) + ' s';
  const m = Math.round(sec / 60), h = Math.floor(m / 60);
  return h ? h + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min';
}
const clock = sec => {
  const s = Math.floor(sec), p = n => String(n).padStart(2, '0');
  return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60);
};

// Dia local; somar com setDate evita erro em mudança de horário de verão.
const dayStart = (ms, add = 0) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + add); return d.getTime(); };
const dayKey = ms => { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

function buckets(days, now) {
  const step = days > 31 ? 7 : 1, out = [];
  for (let end = 1; end > 1 - days; end -= step) out.unshift({ from: dayStart(now, Math.max(end - step, 1 - days)), to: dayStart(now, end) });
  return out;
}
function streak(sessions, now) {
  const on = new Set(sessions.map(s => dayKey(s.at)));
  let i = on.has(dayKey(now)) ? 0 : -1, n = 0;
  while (on.has(dayKey(dayStart(now, i - n)))) n++;
  return n;
}
// Dias de um mês (add: 0 = atual, -1 = anterior). Hoje sem estudo ainda não conta como falta, nem os dias antes do primeiro registro.
function month(sessions, now, add) {
  const d = new Date(now), first = new Date(d.getFullYear(), d.getMonth() + add, 1), today = dayStart(now), days = [];
  const began = sessions.length ? dayStart(Math.min(...sessions.map(s => s.at))) : Infinity;
  for (let day = new Date(first); day.getMonth() === first.getMonth(); day.setDate(day.getDate() + 1)) {
    const from = day.getTime(), key = dayKey(from), list = sessions.filter(s => dayKey(s.at) === key);
    days.push({ key, from, list, state: list.length ? 'yes' : from > today ? 'future' : from === today ? 'today' : from < began ? 'before' : 'no' });
  }
  return { first: first.getTime(), pad: first.getDay(), days };
}
// Progresso de 0 a 1: média dos subtópicos, ou o nível do próprio tópico quando não há nenhum.
const progress = t => t.subs.length ? t.subs.reduce((s, x) => s + x.level, 0) / t.subs.length / 3 : t.level / 3;

// Cópia dos dados. O arquivo pode vir de qualquer lugar: só passa o que tem o formato certo, sempre com os campos na mesma ordem.
const okId = v => typeof v === 'string' && /^[a-z0-9][\w-]{0,39}$/i.test(v);
const okText = v => typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null;
const pick = (v, max) => Number.isInteger(v) && v >= 0 && v <= max ? v : 0;
const clean = {
  topics: t => okId(t?.id) && okText(t.name) && { id: t.id, subject: okText(t.subject) || 'Sem matéria', name: okText(t.name), color: hex(t.color), made: Number(t.made) || 0, level: pick(t.level, 3),
    subs: (Array.isArray(t.subs) ? t.subs : []).filter(s => okId(s?.id) && okText(s.name)).map(s => ({ id: s.id, name: okText(s.name), shade: pick(s.shade, 5), level: pick(s.level, 3) })) },
  sessions: s => okId(s?.id) && okId(s.topicId) && s.sec > 0 && s.sec < 1e7 && s.at > 0 && s.at < 8e15 && { id: s.id, topicId: s.topicId, subId: okId(s.subId) ? s.subId : null, sec: Number(s.sec), at: Number(s.at) },
};
const makeBackup = (topics, sessions, now) => JSON.stringify({ app: 'estudos', at: now, topics: topics.map(clean.topics).filter(Boolean), sessions: sessions.map(clean.sessions).filter(Boolean) });
function readBackup(text) {
  const d = JSON.parse(text);
  if (d?.app !== 'estudos' || !Array.isArray(d.topics) || !Array.isArray(d.sessions)) throw new Error('formato');
  return { at: Number(d.at) || 0, topics: d.topics.map(clean.topics).filter(Boolean), sessions: d.sessions.map(clean.sessions).filter(Boolean) };
}

if (typeof module !== 'undefined') module.exports = { blend, sky, place, COLORS, STEPS, shade, ink, contrast, elapsed, fmt, clock, dayKey, dayStart, buckets, streak, month, progress, clean, makeBackup, readBackup };

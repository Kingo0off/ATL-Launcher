'use strict';
/* ====================== утилиты ====================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const enc = encodeURIComponent;
const LOADER_NAMES = { vanilla: 'Vanilla', fabric: 'Fabric', quilt: 'Quilt', forge: 'Forge', neoforge: 'NeoForge' };

/* Звуки интерфейса: синтезируются на лету (Web Audio), готовых файлов нет.
   У каждого стиля свой набор: Windows XP, Windows 98, терминал, Майнкрафт и Aero звучат по-своему.
   Это подражание эпохе, а не настоящие записи. Выключаются в настройках. */
let AC = null, NZ = null;
const sfxOn = () => (S.theme || {}).sound !== 'off';
function tone(t, f1, f2, dur, type, vol) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, vol, freq, q) {
  if (!NZ) { NZ = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = NZ.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = NZ; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(AC.destination); src.start(t); src.stop(t + dur + 0.02);
}
/* колокольчик: основной тон и два обертона, быстро затухает */
function bell(t, f, dur, vol) { tone(t, f, f, dur, 'sine', vol); tone(t, f * 2.76, f * 2.76, dur * 0.5, 'sine', vol * 0.35); tone(t, f * 5.4, f * 5.4, dur * 0.25, 'sine', vol * 0.12); }
const seq = (t, notes, step, dur, type, vol) => notes.forEach((f, i) => tone(t + i * step, f, f, dur, type, vol));
const SFX_SETS = {
  '': {
    click: t => tone(t, 520, 380, 0.06, 'triangle', 0.05),
    tick: t => tone(t, 940, 820, 0.035, 'sine', 0.03),
    confirm: t => { tone(t, 660, 660, 0.07, 'sine', 0.045); tone(t + 0.07, 880, 880, 0.09, 'sine', 0.045); },
    toggle: t => tone(t, 700, 480, 0.05, 'square', 0.022),
    play: t => { tone(t, 300, 900, 0.22, 'sine', 0.055); tone(t + 0.03, 450, 1350, 0.2, 'triangle', 0.025); },
    open: t => tone(t, 420, 620, 0.08, 'sine', 0.03),
    ok: t => seq(t, [523, 659, 784], 0.07, 0.12, 'sine', 0.045),
    error: t => tone(t, 220, 150, 0.2, 'sawtooth', 0.03),
  },
  xp: {
    click: t => { noise(t, 0.025, 0.12, 2200, 1.2); tone(t, 1800, 1400, 0.02, 'sine', 0.02); },
    tick: t => noise(t, 0.014, 0.08, 3200, 1.5),
    confirm: t => bell(t, 1318, 0.4, 0.05),
    toggle: t => { noise(t, 0.02, 0.09, 2500, 1.2); tone(t, 900, 700, 0.03, 'sine', 0.02); },
    play: t => { seq(t, [622, 784, 932, 1245], 0.11, 0.35, 'sine', 0.04); tone(t, 311, 311, 0.7, 'sine', 0.03); },
    open: t => { noise(t, 0.04, 0.07, 1500, 0.8); tone(t, 700, 1000, 0.06, 'sine', 0.025); },
    ok: t => { bell(t, 1175, 0.35, 0.045); bell(t + 0.12, 1568, 0.45, 0.045); },
    error: t => { tone(t, 311, 300, 0.28, 'triangle', 0.055); tone(t, 392, 380, 0.28, 'triangle', 0.045); },
  },
  win98: {
    click: t => { tone(t, 1300, 1000, 0.016, 'square', 0.03); noise(t, 0.012, 0.06, 2500, 1); },
    tick: t => tone(t, 1800, 1700, 0.01, 'square', 0.02),
    confirm: t => seq(t, [784, 1047], 0.05, 0.07, 'square', 0.025),
    toggle: t => tone(t, 600, 600, 0.02, 'square', 0.025),
    play: t => { [262, 330, 392, 523].forEach(f => tone(t, f, f, 0.6, 'sine', 0.024)); bell(t + 0.18, 1047, 0.5, 0.03); },
    open: t => { noise(t, 0.04, 0.06, 1200, 0.8); tone(t, 500, 800, 0.05, 'square', 0.015); },
    ok: t => { seq(t, [523, 659, 784, 1047], 0.08, 0.09, 'square', 0.028); [523, 659, 784, 1047].forEach(f => tone(t + 0.34, f, f, 0.35, 'sine', 0.025)); },
    error: t => { tone(t, 220, 200, 0.3, 'sawtooth', 0.04); tone(t, 233, 210, 0.3, 'sawtooth', 0.035); },
  },
  terminal: {
    click: t => tone(t, 1200, 1200, 0.025, 'square', 0.025),
    tick: t => tone(t, 2000, 2000, 0.012, 'square', 0.02),
    confirm: t => seq(t, [880, 1320], 0.055, 0.05, 'square', 0.025),
    toggle: t => tone(t, 700, 700, 0.02, 'square', 0.022),
    play: t => seq(t, [600, 800, 1000, 1400], 0.05, 0.05, 'square', 0.025),
    open: t => tone(t, 500, 900, 0.06, 'square', 0.02),
    ok: t => seq(t, [1000, 1000], 0.1, 0.06, 'square', 0.025),
    error: t => { tone(t, 160, 160, 0.28, 'square', 0.03); tone(t, 150, 150, 0.28, 'square', 0.025); },
  },
  minecraft: {
    click: t => { tone(t, 180, 110, 0.06, 'triangle', 0.07); noise(t, 0.03, 0.07, 900, 0.7); },
    tick: t => { tone(t, 220, 160, 0.04, 'triangle', 0.045); noise(t, 0.02, 0.04, 1100, 0.7); },
    confirm: t => { tone(t, 250, 150, 0.07, 'triangle', 0.06); bell(t + 0.02, 880, 0.15, 0.04); },
    toggle: t => tone(t, 300, 200, 0.04, 'triangle', 0.05),
    play: t => seq(t, [523, 659, 784, 1047], 0.09, 0.14, 'sine', 0.045),
    open: t => { tone(t, 120, 230, 0.14, 'sawtooth', 0.02); noise(t, 0.08, 0.04, 700, 0.6); },
    ok: t => bell(t, 1500, 0.22, 0.05),
    error: t => { noise(t, 0.14, 0.07, 500, 0.6); tone(t, 200, 90, 0.12, 'square', 0.03); },
  },
  aero: {
    click: t => bell(t, 1400, 0.12, 0.035),
    tick: t => bell(t, 2000, 0.06, 0.022),
    confirm: t => { bell(t, 1046, 0.22, 0.035); bell(t + 0.06, 1568, 0.25, 0.035); },
    toggle: t => bell(t, 1200, 0.08, 0.03),
    play: t => { tone(t, 400, 1600, 0.35, 'sine', 0.03); bell(t + 0.15, 1568, 0.3, 0.03); bell(t + 0.22, 2093, 0.35, 0.025); },
    open: t => tone(t, 500, 900, 0.12, 'sine', 0.022),
    ok: t => seq(t, [1046, 1318, 1568], 0.08, 0.3, 'sine', 0.032),
    error: t => { bell(t, 330, 0.3, 0.05); bell(t + 0.02, 311, 0.3, 0.04); },
  },
  gameboy: {
    click: t => tone(t, 1046, 1046, 0.04, 'square', 0.025),
    tick: t => tone(t, 1568, 1568, 0.02, 'square', 0.018),
    confirm: t => seq(t, [1046, 1568], 0.06, 0.07, 'square', 0.025),
    toggle: t => tone(t, 784, 784, 0.03, 'square', 0.022),
    play: t => seq(t, [523, 784, 1046, 1568, 2093], 0.07, 0.09, 'square', 0.025),
    open: t => tone(t, 400, 800, 0.07, 'square', 0.02),
    ok: t => seq(t, [1046, 1318, 1568, 2093], 0.06, 0.08, 'square', 0.024),
    error: t => seq(t, [392, 262], 0.12, 0.14, 'square', 0.03),
  },
  cyberpunk: {
    click: t => { tone(t, 1600, 600, 0.05, 'sawtooth', 0.02); noise(t, 0.03, 0.05, 4000, 2); },
    tick: t => tone(t, 2400, 2000, 0.02, 'square', 0.015),
    confirm: t => { tone(t, 400, 1200, 0.1, 'sawtooth', 0.025); tone(t + 0.08, 1200, 1200, 0.08, 'square', 0.02); },
    toggle: t => tone(t, 900, 300, 0.06, 'sawtooth', 0.02),
    play: t => { tone(t, 80, 600, 0.4, 'sawtooth', 0.04); tone(t + 0.05, 160, 1200, 0.35, 'square', 0.02); noise(t, 0.3, 0.05, 3000, 1); },
    open: t => tone(t, 300, 1400, 0.1, 'sawtooth', 0.015),
    ok: t => seq(t, [660, 990, 1320], 0.06, 0.1, 'sawtooth', 0.022),
    error: t => { tone(t, 120, 60, 0.3, 'sawtooth', 0.05); noise(t, 0.2, 0.06, 800, 1); },
  },
  vapor: {
    click: t => bell(t, 659, 0.3, 0.035),
    tick: t => bell(t, 988, 0.12, 0.02),
    confirm: t => { bell(t, 523, 0.5, 0.035); bell(t + 0.08, 784, 0.6, 0.03); },
    toggle: t => bell(t, 740, 0.2, 0.03),
    play: t => [392, 494, 587, 740].forEach((f, i) => bell(t + i * 0.1, f, 0.9, 0.03)),
    open: t => tone(t, 300, 500, 0.25, 'sine', 0.02),
    ok: t => seq(t, [523, 659, 784, 988], 0.1, 0.5, 'sine', 0.03),
    error: t => { bell(t, 220, 0.6, 0.05); bell(t + 0.03, 208, 0.6, 0.04); },
  },
  paper: {
    click: t => { noise(t, 0.04, 0.09, 1800, 0.6); tone(t, 140, 90, 0.04, 'triangle', 0.04); },
    tick: t => noise(t, 0.02, 0.06, 2600, 0.8),
    confirm: t => { noise(t, 0.05, 0.08, 1500, 0.6); tone(t + 0.04, 220, 160, 0.08, 'triangle', 0.05); },
    toggle: t => { noise(t, 0.03, 0.07, 2000, 0.7); tone(t, 180, 120, 0.04, 'triangle', 0.035); },
    play: t => { noise(t, 0.25, 0.06, 1200, 0.5); tone(t + 0.1, 130, 100, 0.12, 'triangle', 0.06); },
    open: t => noise(t, 0.12, 0.06, 1000, 0.5),
    ok: t => { bell(t, 1760, 0.35, 0.04); },
    error: t => { noise(t, 0.2, 0.07, 700, 0.5); tone(t, 150, 90, 0.15, 'triangle', 0.04); },
  },
  notebook: {
    click: t => { tone(t, 900, 700, 0.03, 'triangle', 0.035); noise(t, 0.025, 0.06, 3000, 1); },
    tick: t => noise(t, 0.015, 0.05, 3500, 1.2),
    confirm: t => { tone(t, 700, 1000, 0.05, 'triangle', 0.035); tone(t + 0.06, 1000, 1300, 0.06, 'triangle', 0.035); },
    toggle: t => tone(t, 800, 600, 0.04, 'triangle', 0.03),
    play: t => { noise(t, 0.2, 0.05, 2500, 0.8); seq(t + 0.05, [660, 880, 1100], 0.07, 0.1, 'triangle', 0.035); },
    open: t => noise(t, 0.08, 0.05, 2200, 0.7),
    ok: t => seq(t, [880, 1100, 1320], 0.06, 0.1, 'triangle', 0.035),
    error: t => { tone(t, 300, 180, 0.15, 'triangle', 0.045); noise(t, 0.1, 0.05, 1500, 0.8); },
  },
};
function sfx(name) {
  try {
    if (!sfxOn()) return;
    const set = SFX_SETS[document.documentElement.dataset.style || ''] || SFX_SETS[''];
    if (!set[name]) return;
    if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; AC = new C(); }
    if (AC.state === 'suspended') AC.resume();
    set[name](AC.currentTime + 0.005);
  } catch { /* звук необязателен */ }
}
function sfxFor(el) {
  if (el.disabled) return '';
  if (el.matches('.btn.play, .card-play:not(.stop)') || el.dataset.act === 'play') return 'play';
  if (el.matches('.sw input, input[type=checkbox]')) return 'toggle';
  if (el.matches('.btn.primary')) return 'confirm';
  if (el.matches('.rail-btn, .tab, .seg button, .pg, .tag, .preset, .vsel-btn, .vsel-menu button, .set-nav button, .card')) return 'tick';
  return 'click';
}
document.addEventListener('click', e => {
  const el = e.target.closest('button, a[data-act], [data-act], label.sw');
  if (!el || el.dataset.act === 'sound-toggle') return;
  const n = sfxFor(el); if (n) sfx(n);
}, true);

function setOffline(v) { $('#offline').hidden = !v; }

async function request(url, opts) {
  let r;
  try { r = await fetch(url, opts); } catch (e) { setOffline(true); throw new Error(tr("Нет связи с лаунчером. Возможно, он был закрыт — запусти его снова.","There is no connection with the launcher. It may have been closed - open it again.")); }
  setOffline(false);
  let j = {};
  try { j = await r.json(); } catch (e) { /* пустой ответ */ }
  if (!r.ok) throw new Error(j.error || `${tr("Ошибка ","Error ")}${r.status}`);
  return j;
}
const api = (name, body) => request('api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
const apiGet = (name, params) => request('api/' + name + (params ? '?' + new URLSearchParams(params) : ''));
async function upload(kind, query, file) {
  return request('upload/' + kind + '?' + new URLSearchParams({ ...query, name: file.name }), { method: 'POST', body: file });
}

const plural = (n, a, b, c) => { if (S.theme?.lang === 'en') return n === 1 ? a : c; const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) ? b : c; };
function fmtDur(s) {
  if (!s) return '—';
  if (s < 60) return tr("меньше минуты","less than a minute");
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return h ? `${h}${tr(" ч"," h")}${m ? ` ${m}${tr(" мин"," min")}` : ''}` : `${m}${tr(" мин"," min")}`;
}
function fmtAgo(ts) {
  if (!ts) return tr("Ещё не запускали","Haven't launched yet");
  const d = Date.now() / 1000 - ts;
  if (d < 90) return tr("Только что","Just now");
  if (d < 3600) return `${Math.floor(d / 60)}${tr(" мин назад"," min ago")}`;
  if (d < 86400) return `${Math.floor(d / 3600)}${tr(" ч назад"," hours ago")}`;
  const days = Math.floor(d / 86400);
  if (days === 1) return tr("Вчера","Yesterday");
  if (days < 14) return `${days} ${plural(days, tr("день","day"), tr("дня","day"), tr("дней","days"))}${tr(" назад"," ago")}`;
  return new Date(ts * 1000).toLocaleDateString(S.theme?.lang === 'en' ? 'en-US' : 'ru-RU');
}
function fmtSize(b) {
  if (b < 1024) return b + ' Б';
  if (b < 1 << 20) return Math.round(b / 1024) + ' КБ';
  if (b < 1 << 30) return (b / (1 << 20)).toFixed(b < 10 << 20 ? 1 : 0).replace('.', ',') + ' МБ';
  return (b / (1 << 30)).toFixed(1).replace('.', ',') + ' ГБ';
}
function fmtNum(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + ' млн';
  if (n >= 1e3) return Math.round(n / 1e3) + ' тыс.';
  return String(n);
}

/* ====================== иконки ====================== */
const IC = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  play: '<polygon points="7 3.5 20 12 7 20.5 7 3.5" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
  terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  server: '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
  more: '<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>',
  back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v14"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  shirt: '<path d="M20.4 5.6 16 3a4 4 0 0 1-8 0L3.6 5.6a1 1 0 0 0-.5 1.2l1 3.2a1 1 0 0 0 1 .7H7v9a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-9h1.9a1 1 0 0 0 1-.7l1-3.2a1 1 0 0 0-.5-1.2z"/>',
  news: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6Z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
};
const ic = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3l12 7v12l-12 7L4 22V10z" fill="#9b7cff"/><path d="M16 3l12 7-12 7L4 10z" fill="#d4c7ff"/><path d="M16 17v12L4 22V10z" fill="#5b3fd6"/></svg>';

/* ====================== пиксельные значки ====================== */
const PALETTES = [
  ['#2b2250', '#1a1636', '#b79cff', '#7c5cf0', '#efe8ff'], ['#10343a', '#0b2226', '#5fe0c4', '#2aa58f', '#d6fff5'],
  ['#40230f', '#26140a', '#ffb35c', '#e0792b', '#fff0d9'], ['#14301c', '#0c1d11', '#7be08a', '#3aa653', '#e3ffe5'],
  ['#3a1523', '#240c15', '#ff7b9c', '#d83d6a', '#ffe3ea'], ['#14213f', '#0c1428', '#6fa8ff', '#3a6fe0', '#e3eeff'],
  ['#3a3414', '#242008', '#ffd95c', '#d9a81f', '#fff6cf'], ['#1f2a33', '#12191f', '#9fb8c9', '#62808f', '#e8f2f8'],
  ['#2f1740', '#1c0d27', '#e48bff', '#b24ad8', '#fbe6ff'], ['#392010', '#22120a', '#d4a373', '#a0693a', '#f6e6d4'],
];
function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pal = seed => PALETTES[Math.floor(rng('p' + seed)() * PALETTES.length)];
const palVars = p => `--p-bg:${p[0]};--p-bg2:${p[1]};--p-glow:${p[2]}`;
function art(seed) {
  const r = rng(seed), p = pal(seed);
  let cells = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      const edge = x === 0 || y === 0 || y === 7;
      if (r() < (edge ? 0.58 : 0.2)) continue;
      const v = r(), col = v < 0.5 ? p[2] : v < 0.82 ? p[3] : p[4];
      cells += `<rect x="${x}" y="${y}" width="1" height="1" fill="${col}"/><rect x="${7 - x}" y="${y}" width="1" height="1" fill="${col}"/>`;
    }
  }
  return `<svg class="pix" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">${cells}</svg>`;
}

/* ---- значки сборок: набор, цвет или своя картинка ---- */
const PIX_SEEDS = Array.from({ length: 60 }, (_, i) => 'v' + (i + 1));
const iconVars = it => palVars(pal(it.icon_seed));
function iconArt(it, preview) {
  if (it.icon === 'custom') return `<img class="pix pix-img" src="${preview || `api/insticon?key=${enc(it.key)}&v=${it.icon_v || 0}`}" alt="" data-seed="${esc(it.icon_seed)}">`;
  return art(it.icon_seed);
}
/* Своя картинка: вписываем целиком в 256×256 в окне, на сервер уходит готовый PNG. */
async function squareIcon(file, width=256, height=256, crop=false) {
  const url = await new Promise((ok,no)=>{
    const reader=new FileReader();
    reader.onload=()=>ok(reader.result);
    reader.onerror=()=>no(reader.error);
    reader.readAsDataURL(file);
  });
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(tr("Не удалось прочитать картинку","Couldn't read the picture"))); i.src = url; });
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h) throw new Error(tr("Пустая картинка","Blank picture"));
  const scale=(crop?Math.max:Math.min)(width/w,height/h);
  const c=document.createElement('canvas');
  c.width=width;c.height=height;
  const ctx=c.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,(width-w*scale)/2,(height-h*scale)/2,w*scale,h*scale);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
  if (!blob) throw new Error(tr("Не удалось обработать картинку","Failed to process the image"));
  return { blob, data: c.toDataURL('image/png') };
}
function renderIconPicker() {
  const c = S.ic, prev = $('#s-icon');
  if (!prev) return;
  prev.style.cssText = `width:72px;height:72px;border-radius:18px;${iconVars(c)}`;
  prev.innerHTML = iconArt(c, c.preview);
  const box = $('#icon-picker');
  box.hidden = !c.open;
  if (!c.open) { box.innerHTML = ''; return; }
  const seeds = PIX_SEEDS.includes(c.icon_seed) ? PIX_SEEDS : [c.icon_seed, ...PIX_SEEDS];
  box.innerHTML = `<div class="glyph-grid">${seeds.map(sd => `<button type="button" class="gl ${c.icon === '' && c.icon_seed === sd ? 'on' : ''}" style="${palVars(pal(sd))}" data-act="icon-seed" data-s="${esc(sd)}" aria-pressed="${c.icon === '' && c.icon_seed === sd}${tr("\" title=\"Выбрать значок\">","\" title=\"Select icon\">")}${art(sd)}</button>`).join('')}</div>`;
}

/* ====================== состояние ====================== */
const S = {
  st: null, tasks: {}, prog: {}, nid: 0,
  lib: { q: '', sort: 'recent', filter: 'all' },
  br: null, mods: null, modq: '', logTimer: null, vp: null, seed: null,
};
const route = () => {
  const h = (location.hash || '#/library').slice(2).split('/');
  return { name: h[0] || 'library', key: h[1] ? decodeURIComponent(h[1]) : null, tab: h[2] || 'overview' };
};
const go = path => { location.hash = '#/' + path; };
const goInst = (key, tab) => go(`i/${enc(key)}${tab ? '/' + tab : ''}`);
const getItem = key => S.st.instances.find(i => i.key === key);
const locals = () => S.st.instances.filter(i => i.kind === 'local');
const curAccount = () => S.st.accounts.find(a => a.uuid === S.st.selected) || S.st.accounts[0] || null;
async function refresh() {
  S.st = await apiGet('state');
  const th = S.st.settings && S.st.settings.theme && typeof S.st.settings.theme === 'object' ? S.st.settings.theme : {};
  if (JSON.stringify(th) !== S.themeApplied) { S.themeApplied = JSON.stringify(th); S.theme = th; applyTheme(th); }
}

/* Custom dropdown uses the original select as the source of truth. */
let atlSelectOpen = null;
function closeAtlSelect(restoreFocus = false) {
  if (!atlSelectOpen) return;
  const {select, menu, observer} = atlSelectOpen; atlSelectOpen = null;
  observer.disconnect(); menu.remove(); select.setAttribute('aria-expanded','false');
  if (restoreFocus && select.isConnected) select.focus();
}
function atlSelectPlacement(rect, viewportWidth, viewportHeight) {
  const margin=8,gap=6,below=Math.max(0,viewportHeight-rect.bottom-gap-margin),above=Math.max(0,rect.top-gap-margin);
  const down=below>=160||below>=above, available=down?below:above;
  const width=Math.min(Math.max(rect.width,160),Math.max(1,viewportWidth-2*margin));
  return {down,width,left:Math.max(margin,Math.min(rect.left,viewportWidth-margin-width)),maxHeight:Math.max(1,Math.min(320,available))};
}
function openAtlSelect(select) {
  if (select.disabled || select.multiple || select.size > 1) return;
  if (atlSelectOpen?.select === select) { closeAtlSelect(true); return; }
  closeAtlSelect();
  const menu=document.createElement('div');menu.className='atl-select-menu';menu.setAttribute('role','listbox');
  const label=select.getAttribute('aria-label')||select.labels?.[0]?.textContent?.trim();
  if(label)menu.setAttribute('aria-label',label);
  let group=null;const options=[...select.options];
  options.forEach((option,index)=>{
    const parent=option.parentElement, g=parent?.tagName==='OPTGROUP'?parent:null;
    if(option.hidden || g?.hidden)return;
    if(g && g!==group){group=g;const heading=document.createElement('div');heading.className='atl-select-group';heading.textContent=g.label;menu.append(heading);}
    if(!g)group=null;
    const item=document.createElement('button');item.type='button';item.className='atl-select-option';item.setAttribute('role','option');
    item.textContent=option.textContent;item.disabled=option.disabled||!!g?.disabled;item.dataset.index=String(index);
    item.setAttribute('aria-selected',String(index===select.selectedIndex));if(index===select.selectedIndex)item.classList.add('on');
    item.addEventListener('click',()=>{
      if(item.disabled||option.disabled||g?.disabled||!select.isConnected)return;
      const changed=select.selectedIndex!==index;select.selectedIndex=index;closeAtlSelect(true);
      if(changed){select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
    });
    menu.append(item);
  });
  const rect=select.getBoundingClientRect(),pos=atlSelectPlacement(rect,innerWidth,innerHeight);
  menu.style.width=pos.width+'px';menu.style.left=pos.left+'px';menu.style.maxHeight=pos.maxHeight+'px';menu.style.visibility='hidden';
  document.body.append(menu);
  const height=menu.getBoundingClientRect().height;
  menu.style.top=(pos.down?rect.bottom+6:Math.max(8,rect.top-height-6))+'px';menu.style.visibility='';
  select.setAttribute('aria-haspopup','listbox');select.setAttribute('aria-expanded','true');
  const observer=new MutationObserver(()=>{if(!select.isConnected)closeAtlSelect();});
  observer.observe(document.body,{childList:true,subtree:true});
  atlSelectOpen={select,menu,observer};
  const selected=menu.querySelector('[aria-selected="true"]:not(:disabled)')||menu.querySelector('button:not(:disabled)');
  if(selected){selected.focus({preventScroll:true});selected.scrollIntoView({block:'nearest'});}
}
document.addEventListener('pointerdown',e=>{
  const select=e.target.closest?.('select');
  if(select&&!select.disabled&&!select.multiple&&select.size<=1){e.preventDefault();e.stopPropagation();openAtlSelect(select);return;}
  if(atlSelectOpen&&!atlSelectOpen.menu.contains(e.target))closeAtlSelect();
},true);
// Some WebView2 versions open a native list on mouse click even after pointerdown.
document.addEventListener('mousedown',e=>{const s=e.target.closest?.('select');if(s&&!s.disabled&&!s.multiple&&s.size<=1)e.preventDefault();},true);
document.addEventListener('click',e=>{const s=e.target.closest?.('select');if(s&&!s.disabled&&!s.multiple&&s.size<=1){e.preventDefault();e.stopPropagation();}},true);
document.addEventListener('keydown',e=>{
  if(atlSelectOpen){
    const {select,menu}=atlSelectOpen;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeAtlSelect(true);return;}
    if(e.key==='Tab'){closeAtlSelect(true);return;}
    const buttons=[...menu.querySelectorAll('button:not(:disabled)')], at=buttons.indexOf(document.activeElement);
    let next=-1;
    if(e.key==='ArrowDown')next=Math.min(buttons.length-1,at+1);
    else if(e.key==='ArrowUp')next=at<0?buttons.length-1:Math.max(0,at-1);
    else if(e.key==='Home')next=0;else if(e.key==='End')next=buttons.length-1;
    else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key!==' '){const key=e.key.toLocaleLowerCase();next=buttons.findIndex((b,i)=>i>at&&b.textContent.trim().toLocaleLowerCase().startsWith(key));if(next<0)next=buttons.findIndex(b=>b.textContent.trim().toLocaleLowerCase().startsWith(key));}
    if(next>=0&&buttons[next]){e.preventDefault();e.stopPropagation();buttons[next].focus({preventScroll:true});buttons[next].scrollIntoView({block:'nearest'});}
    return;
  }
  const s=e.target.closest?.('select');if(s&&!s.disabled&&!s.multiple&&s.size<=1&&['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();openAtlSelect(s);}
},true);
document.addEventListener('scroll',e=>{if(atlSelectOpen&&!atlSelectOpen.menu.contains(e.target))closeAtlSelect();},true);
window.addEventListener('resize',()=>closeAtlSelect());

/* ====================== всплывающие элементы ====================== */
function toast(text, kind = 'info') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  if (kind === 'ok') sfx('ok'); else if (kind === 'error') sfx('error');
  el.innerHTML = `<span>${esc(text)}${tr("</span><button aria-label=\"Закрыть\">","</span><button aria-label=\"Close\">")}${ic('x', 15)}</button>`;
  const box = $('#toasts');
  box.append(el);
  while (box.childElementCount > 4) box.firstChild.remove();
  const kill = () => { if (el.classList.contains('leaving')) return; el.classList.add('leaving'); setTimeout(() => el.remove(), 300); };
  $('button', el).onclick = kill;
  setTimeout(kill, kind === 'error' ? 10000 : 5000);
}

function modal({ title, body, foot = '', wide = false, onMount }) {
  closeModal();
  sfx('open');
  const root = $('#modal-root');
  root.innerHTML = `<div class="backdrop" data-act="modal-bg"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-head"><h2>${esc(title)}${tr("</h2><button class=\"btn ghost sq\" data-act=\"modal-close\" aria-label=\"Закрыть\">","</h2><button class=\"btn ghost sq\" data-act=\"modal-close\" aria-label=\"Close\">")}${ic('x')}</button></div>
    <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div></div>`;
  const first = $('input:not([type=checkbox]):not([type=file]), select, textarea', root);
  if (first) first.focus();
  if (onMount) onMount($('.modal', root));
  return $('.modal', root);
}
function closeModal() { $('#modal-root').innerHTML = ''; if (S.msPoll) { clearInterval(S.msPoll); S.msPoll = null; } }
function closePop() { $('#pop-root').innerHTML = ''; }
function popAt(anchor, html, { right = false, up = false } = {}) {
  closePop();
  const root = $('#pop-root');
  root.innerHTML = `<div class="pop" style="visibility:hidden">${html}</div>`;
  const pop = $('.pop', root), a = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  let left = right ? a.right - pw : a.left, top = up ? a.top - ph - 8 : a.bottom + 8;
  left = Math.max(8, Math.min(left, innerWidth - pw - 8));
  top = Math.max(8, Math.min(top, innerHeight - ph - 8));
  pop.style.cssText = `left:${left}px;top:${top}px`;
  return pop;
}
function confirmBox({ title, text, ok = tr("Подтвердить","Confirm"), danger = false }) {
  return new Promise(resolve => {
    modal({
      title, body: `<p>${text}</p>`,
      foot: `${tr("<button class=\"btn\" data-act=\"modal-close\">Отмена</button><button class=\"btn ","<button class=\"btn\" data-act=\"modal-close\">Cancel</button><button class=\"btn ")}${danger ? 'danger' : 'primary'}" id="cb-ok">${esc(ok)}</button>`,
      onMount: m => { $('#cb-ok', m).onclick = () => { closeModal(); resolve(true); }; },
    });
    const bg = $('#modal-root .backdrop');
    const watch = new MutationObserver(() => { if (!$('#modal-root .backdrop')) { watch.disconnect(); resolve(false); } });
    watch.observe($('#modal-root'), { childList: true });
    void bg;
  });
}
function askText({ title, label, value = '', maxLength=60, ok = tr("Готово","Ready") }) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    modal({
      title, body: `<label class="fld"><span>${esc(label)}</span><input type="text" id="at-in" value="${esc(value)}" maxlength="${maxLength}"></label>`,
      foot: `${tr("<button class=\"btn\" data-act=\"modal-close\">Отмена</button><button class=\"btn primary\" id=\"at-ok\">","<button class=\"btn\" data-act=\"modal-close\">Cancel</button><button class=\"btn primary\" id=\"at-ok\">")}${esc(ok)}</button>`,
      onMount: m => {
        const go_ = () => { const v = $('#at-in', m).value.trim(); if (v) { finish(v); closeModal(); } };
        $('#at-ok', m).onclick = go_;
        $('#at-in', m).onkeydown = e => { if (e.key === 'Enter') go_(); };
        $('#at-in', m).select();
      },
    });
    new MutationObserver((_, o) => { if (!$('#modal-root .backdrop')) { o.disconnect(); finish(null); } }).observe($('#modal-root'), { childList: true });
  });
}

/* ====================== аватары ====================== */
// Keep recent textures in memory so routine rail updates do not repeatedly fetch the profile.
const avatarTextures = new Map();
function avatar(acc, cls = '') {
  const skin = acc.type === 'ely' ? `https://skinsystem.ely.by/skins/${enc(acc.name)}.png` : `api/skinurl?uuid=${enc(acc.uuid)}`;
  return `<div class="avatar ${cls}" data-skin="${esc(skin)}"><span>${esc((acc.name || '?')[0].toUpperCase())}</span></div>`;
}
function avatarImage(src) {
  const entry = avatarTextures.get(src), now = Date.now();
  if (entry && entry.until > now) return entry.promise;
  const next = { until: now + 180000 };
  next.promise = new Promise((resolve, reject) => {
    const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('Skin unavailable')); img.src = src;
  }).catch(err => { if (avatarTextures.get(src) === next) avatarTextures.delete(src); throw err; });
  avatarTextures.set(src, next);
  return next.promise;
}
function invalidateAvatar(uuid) {
  avatarTextures.delete(`api/skinurl?uuid=${enc(uuid)}`);
}
function hydrateAvatars(root = document) {
  $$('.avatar[data-skin]', root).forEach(el => {
    if (el.dataset.done) return;
    el.dataset.done = '1'; const src = el.dataset.skin;
    avatarImage(src).then(img => {
      if (!el.isConnected || el.dataset.skin !== src) return;
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 8;
      const c = canvas.getContext('2d'); if (!c) return;
      c.imageSmoothingEnabled = false;
      c.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8);
      c.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8);
      el.prepend(canvas); el.classList.add('has-skin');
    }).catch(() => { delete el.dataset.done; });
  });
}
document.addEventListener('error', e => {
  const t = e.target;
  if (t.tagName === 'IMG' && t.dataset.seed) { const w = document.createElement('span'); w.innerHTML = art(t.dataset.seed); t.replaceWith(w.firstChild); }
}, true);

/* ====================== общие куски разметки ====================== */
const loaderChip = it => { const t = it.loader?.type || 'vanilla'; return `<span class="chip ld ld-${esc(t)}">${esc(LOADER_NAMES[t] || t)}</span>`; };
const chips = it => `<div class="chips"><span class="chip">Minecraft ${esc(it.mc_version || '?')}</span>${loaderChip(it)}</div>`;

function playBtn(it, size = '') {
  const k = esc(it.key);
  if (it.phase === 'running') return `<button class="btn stop ${size}" data-act="stop" data-key="${k}">${ic('stop')}${tr(" Остановить</button>"," Stop</button>")}`;
  if (it.phase === 'preparing') return `<button class="btn play ${size}${tr("\" disabled><span class=\"spin\"></span> Подготовка…</button>","\" disabled><span class=\"spin\"></span> Preparation…</button>")}`;
  return `<button class="btn play ${size}" data-act="play" data-key="${k}">${ic('play')} ${tr('Играть', 'Play')}</button>`;
}

/* ====================== рейка ====================== */
function renderRail(r) {
  const acc = curAccount();
  const running = S.st.instances.some(i => i.phase === 'running' || i.phase === 'preparing');
  const item = (name, icon, label, on) => `<button class="rail-btn ${on ? 'on' : ''}" data-act="nav" data-to="${name}" title="${label}">${ic(icon, 22)}<span>${label}</span>${name === 'library' && running ? tr("<i class=\"dot run\" title=\"Игра запущена\"></i>","<i class=\"dot run\" title=\"The game has started\"></i>") : name === 'news' && newsUnread() ? tr("<i class=\"dot\" title=\"Есть новости\"></i>","<i class=\"dot\" title=\"There is news\"></i>") : name === 'settings' && S.upd && S.upd.available ? tr("<i class=\"dot\" title=\"Есть обновление\"></i>","<i class=\"dot\" title=\"There is an update\"></i>") : ''}</button>`;
  $('#rail').innerHTML = `${LOGO}
    ${item('library', 'grid', tr('Библиотека', 'Library'), r.name === 'library' || r.name === 'i')}
    ${item('discover', 'compass', tr('Обзор', 'Discover'), r.name === 'discover')}
    ${item('shots', 'image', tr('Снимки', 'Screenshots'), r.name === 'shots')}
    ${item('skins', 'shirt', tr('Скины', 'Skins'), r.name === 'skins')}
    ${item('network', 'globe', tr('Сеть', 'Network'), ['network','friends'].includes(r.name))}
    ${item('news', 'news', tr('Новости', 'News'), r.name === 'news')}
    ${item('settings', 'sliders', tr('Настройки', 'Settings'), r.name === 'settings')}${tr("\n    <div class=\"grow\"></div>\n    <button class=\"rail-btn support\" data-act=\"open-url\" data-url=\"https://boosty.to/kingo0offf\" title=\"Поддержать проект на Boosty\">","\n    <div class=\"grow\"></div>\n    <button class=\"rail-btn support\" data-act=\"open-url\" data-url=\"https://boosty.to/kingo0offf\" title=\"Support the project on Boosty\">")}${ic('heart', 22)}${tr("<span>Поддержать</span></button>\n    <button class=\"acct-btn ","<span>Support</span></button>\n    <button class=\"acct-btn ")}${acc ? '' : 'no-acct'}" data-act="acct-menu" title="${acc ? esc(acc.name) : tr("Добавить аккаунт","Add account")}">${acc ? avatar(acc) : ic('user', 22)}</button>`;
  hydrateAvatars($('#rail'));
}

/* ====================== библиотека ====================== */
function libItems() {
  let a = [...S.st.instances];
  const { q, sort, filter } = S.lib;
  if (filter !== 'all') a = a.filter(i => i.kind === filter);
  if (q) { const s = q.toLowerCase(); a = a.filter(i => `${i.name} ${i.mc_version} ${i.loader_label}`.toLowerCase().includes(s)); }
  const by = {
    recent: (x, y) => (y.last_played - x.last_played) || x.name.localeCompare(y.name),
    name: (x, y) => x.name.localeCompare(y.name),
    time: (x, y) => y.playtime_s - x.playtime_s || x.name.localeCompare(y.name),
  };
  return a.sort(by[sort]);
}
function cardHTML(it) {
  const k = esc(it.key), running = it.phase === 'running', prep = it.phase === 'preparing';
  const tag = '';

  const live = running ? tr("<span class=\"live\">Запущена</span>","<span class=\"live\">Launched</span>") : prep ? tr("<span class=\"live prep\">Готовится</span>","<span class=\"live prep\">Getting ready</span>") : '';
  const meta = fmtAgo(it.last_played);
  const btn = running
    ? `<button class="card-play stop always" data-act="stop" data-key="${k}${tr("\" title=\"Остановить\">","\" title=\"Stop\">")}${ic('stop', 18)}</button>`
    : prep ? '' : `<button class="card-play" data-act="play" data-key="${k}" title="${tr('Играть', 'Play')}">${ic('play', 20)}</button>`;
  return `<article class="card" style="${iconVars(it)}" data-act="open" data-key="${k}" tabindex="0" role="link" aria-label="${esc(it.name)}">
    <div class="card-art">${coverArt(it)}${tag}${live}${btn}</div>
    <div class="card-body"><h3 title="${esc(it.name)}">${esc(it.name)}</h3>${chips(it)}<div class="meta">${ic('clock', 13)}${esc(meta)}</div></div></article>`;
}
function gridHTML() {
  const a = libItems();
  if (!S.st.instances.length) {
    return `<div class="empty">${art('empty-state')}${tr("<h3>Здесь появятся твои сборки</h3><p>Создай первую или импортируй готовую с Modrinth.</p>\n      <div style=\"margin-top:18px;display:flex;gap:10px;justify-content:center\"><button class=\"btn primary\" data-act=\"create\">","<h3>Your instances will appear here</h3><p>Create your first one or import one from Modrinth.</p>\n      <div style=\"margin-top:18px;display:flex;gap:10px;justify-content:center\"><button class=\"btn primary\" data-act=\"create\">")}${ic('plus')}${tr(" Новая сборка</button><button class=\"btn\" data-act=\"nav\" data-to=\"discover\">"," New instance</button><button class=\"btn\" data-act=\"nav\" data-to=\"discover\">")}${ic('compass')}${tr(" Найти сборку</button></div></div>"," Find modpacks</button></div></div>")}`;
  }
  if (!a.length) return `<div class="empty"><h3>${tr("Ничего не нашлось","No results")}</h3><p>${tr("Попробуй другой запрос или смени фильтр.","Try a different search or filter.")}</p></div>`;
  return `<div class="grid">${a.map(cardHTML).join('')}${!S.lib.q ? `<button class="card new-card" data-act="create">${ic('plus', 26)}${tr("Новая сборка</button>","New instance</button>")}` : ''}</div>`;
}
function heroHTML() {
  if (!curAccount()) {
    return `<section class="onboard"><div><h2>${tr("Начни с аккаунта","Get started with an account")}</h2><p>${tr("Для запуска сборок выбери Microsoft или Ely.by.","Choose Microsoft or Ely.by to launch your instances.")}</p></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" data-act="ms-login">${tr("Войти через Microsoft","Sign in with Microsoft")}</button><button class="btn" data-act="ely-login">${tr('Войти через Ely.by','Sign in with Ely.by')}</button></div></section>`;
  }
  if (S.lib.q) return '';
  const it = [...S.st.instances].filter(i => i.last_played).sort((a, b) => b.last_played - a.last_played)[0];
  if (!it) return '';
  return `<section class="hero" style="${iconVars(it)}"><div>${iconArt(it)}${tr("</div>\n    <div><div class=\"over\">Продолжить</div><h2>","</div>\n    <div><div class=\"over\">Continue</div><h2>")}${esc(it.name)}</h2>${chips(it)}</div>${playBtn(it, 'lg')}</section>`;
}
function libraryHTML() {
  const n = S.st.instances.length;
  return `${tr("<div class=\"page\"><div class=\"page-head\"><div><h1>Библиотека</h1><p class=\"sub\">","<div class=\"page\"><div class=\"page-head\"><div><h1>Library</h1><p class=\"sub\">")}${n ? `${n} ${plural(n, tr("сборка","instance"), tr("сборки","instances"), tr("сборок","instances"))}` : tr("Пока пусто","Empty for now")}</p></div>
    <div class="head-actions"><button class="btn" data-act="import">${ic('download')}${tr(" Импорт</button><button class=\"btn primary\" data-act=\"create\">"," Import</button><button class=\"btn primary\" data-act=\"create\">")}${ic('plus')}${tr(" Новая сборка</button></div></div>\n    <div id=\"hero\">"," New instance</button></div></div>\n    <div id=\"hero\">")}${heroHTML()}</div>
    <div class="toolbar"><div class="search">${ic('search', 16)}<input type="search" id="lib-q" placeholder="${tr("Поиск по сборкам","Search instances")}" value="${esc(S.lib.q)}${tr("\" autocomplete=\"off\"></div>\n      <select id=\"lib-sort\" aria-label=\"Сортировка\">","\" autocomplete=\"off\"></div>\n      <select id=\"lib-sort\" aria-label=\"Sorting\">")}${[['recent', tr("Недавние","Recent")], ['name', tr("По имени","By name")], ['time', tr("По времени игры","By game time")]].map(([k, t]) => `<option value="${k}" ${S.lib.sort === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div id="grid">${gridHTML()}</div></div>`;
}

/* ====================== страница сборки ====================== */
function instActions(it) {
  return `${playBtn(it, 'lg')}<button class="btn sq" data-act="inst-folder" data-key="${esc(it.key)}${tr("\" title=\"Открыть папку\">","\" title=\"Open folder\">")}${ic('folder')}</button>
    ${it.kind === 'local' ? `<button class="btn sq" data-act="inst-menu" data-key="${esc(it.key)}${tr("\" title=\"Ещё\">","\" title=\"More\">")}${ic('more')}</button>` : ''}`;
}
function renderInstance(r) {
  const it = getItem(r.key);
  if (!it) {
    $('#view').innerHTML = `<div class="page"><button class="back" data-act="nav" data-to="library">${ic('back')}${tr(" Библиотека</button><div class=\"empty\"><h3>Сборка не найдена</h3><p>Возможно, её удалили или сервер сборок сейчас недоступен.</p></div></div>"," Library</button><div class=\"empty\"><h3>Instance not found</h3><p>It may have been removed or the instance server is currently unavailable.</p></div></div>")}`;
    return;
  }
  const tabs = it.kind === 'local'
    ? [['overview', tr("Обзор","Overview")], ['mods', tr("Моды","Mods")], ['shaders', tr('Шейдеры','Shaders')], ['add', tr("Добавить","Add")], ['worlds', tr("Миры","Worlds")], ['log', tr("Журнал","Console")], ['doctor','ATL Doctor'], ['settings', tr("Настройки","Settings")]]
    : [['overview', tr("Обзор","Overview")], ['mods', tr("Моды","Mods")], ['worlds', tr("Миры","Worlds")], ['log', tr("Журнал","Console")]];
  const tab = tabs.some(t => t[0] === r.tab) ? r.tab : 'overview';
  $('#view').innerHTML = `<div class="page" style="${iconVars(it)}">
    <button class="back" data-act="nav" data-to="library">${ic('back')}${tr(" Библиотека</button>\n    <div class=\"inst-head\"><div class=\"inst-icon\">"," Library</button>\n    <div class=\"inst-head\"><div class=\"inst-icon\">")}${iconArt(it)}</div>
      <div class="inst-title"><h1>${esc(it.name)}</h1>${chips(it)}</div><div class="inst-actions" id="inst-actions">${instActions(it)}</div></div>
    <div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button class="tab ${k === tab ? 'on' : ''}" role="tab" data-act="tab" data-tab="${k}">${t}${k === 'mods' && it.kind === 'local' ? `<span class="n">${it.mods}</span>` : ''}</button>`).join('')}</div>
    <div id="tabbody"></div></div>`;
  loadTab(it, tab);
}
function loadTab(it, tab) {
  stopLog();
  const el = $('#tabbody');
  if (!el) return;
  const fn = { overview: tabOverview, mods: tabMods, shaders: tabShaders, add: tabAdd, worlds: tabWorlds, log: tabLog, doctor: tabDoctor, settings: tabSettings }[tab];
  Promise.resolve(fn(it, el)).catch(e => { el.innerHTML = `<div class="note warn">${esc(e.message)}</div>`; });
}

async function tabOverview(it, el) {
  const [m, w] = await Promise.all([api('mods.list', { key: it.key }), api('worlds.list', { key: it.key })]);
  if (!$('#tabbody')) return;
  const on = m.mods.filter(x => x.enabled).length;
  const ram = it.kind === 'local' ? (it.ram_mb ? `${it.ram_mb}${tr(" МБ"," MB")}` : `${tr("Общая, ","General, ")}${S.st.settings.ram_mb}${tr(" МБ"," MB")}`) : tr("Общая","General");
  const vanilla = (it.loader?.type || 'vanilla') === 'vanilla';
  el.innerHTML = `
    ${!curAccount() ? `${tr("<div class=\"note\">Чтобы играть, <a href=\"#\" data-act=\"acct-menu\">добавь аккаунт</a> Microsoft или Ely.by.</div>","<div class=\"note\">To play, <a href=\"#\" data-act=\"acct-menu\">add a Microsoft or Ely.by account</a>.</div>")}` : ''}
    ${it.kind === 'local' && vanilla && m.mods.length ? tr("<div class=\"note warn\">В сборке есть моды, но загрузчик не выбран — они не заработают. Выбери Fabric, Quilt, Forge или NeoForge на вкладке «Настройки».</div>","<div class=\"note warn\">The instance contains mods, but the loader is not selected - they will not work. Select Fabric, Quilt, Forge or NeoForge from the Settings tab.</div>") : ''}${tr("\n    <div class=\"stats\">\n      <div class=\"stat\"><span>Последний запуск</span><b>","\n    <div class=\"stats\">\n      <div class=\"stat\"><span>Last run</span><b>")}${esc(fmtAgo(it.last_played))}${tr("</b></div>\n      <div class=\"stat\"><span>Время в игре</span><b>","</b></div>\n      <div class=\"stat\"><span>Time in game</span><b>")}${esc(fmtDur(it.playtime_s))}${tr("</b></div>\n      <div class=\"stat\"><span>Моды</span><b>","</b></div>\n      <div class=\"stat\"><span>Mods</span><b>")}${m.mods.length ? `${on}${tr(" из "," of ")}${m.mods.length}` : tr("нет","No")}${tr("</b></div>\n      <div class=\"stat\"><span>Миры</span><b>","</b></div>\n      <div class=\"stat\"><span>Worlds</span><b>")}${w.worlds.length || tr("нет","No")}${tr("</b></div></div>\n    <div class=\"cols\"><section class=\"panel\"><h2 class=\"sec\">Сведения</h2><dl class=\"kv\">\n        <dt>Minecraft</dt><dd>","</b></div></div>\n    <div class=\"cols\"><section class=\"panel\"><h2 class=\"sec\">Details</h2><dl class=\"kv\">\n        <dt>Minecraft</dt><dd>")}${esc(it.mc_version)}${tr("</dd><span></span>\n        <dt>Загрузчик</dt><dd>","</dd><span></span>\n        <dt>Loader</dt><dd>")}${esc(it.loader_label)}${tr("</dd><span></span>\n        <dt>Память</dt><dd>","</dd><span></span>\n        <dt>Memory</dt><dd>")}${esc(ram)}</dd><span></span>
        ${it.java_args ? `${tr("<dt>Аргументы JVM</dt><dd>","<dt>JVM Arguments</dt><dd>")}${esc(it.java_args)}</dd><span></span>` : ''}${tr("\n        <dt>Папка игры</dt><dd>Миры, моды, настройки</dd><button class=\"btn sm\" data-act=\"inst-folder\" data-key=\"","\n        <dt>Game folder</dt><dd>Worlds, mods, settings</dd><button class=\"btn sm\" data-act=\"inst-folder\" data-key=\"")}${esc(it.key)}${tr("\">Открыть</button></dl></section>\n      <section class=\"panel\"><h2 class=\"sec\">Действия</h2><div class=\"action-list\">\n        ","\">Open</button></dl></section>\n      <section class=\"panel\"><h2 class=\"sec\">Actions</h2><div class=\"action-list\">\n        ")}${it.kind === 'local' ? `<button class="btn" data-act="inst-export" data-key="${esc(it.key)}">${ic('upload')}${tr(" Экспорт сборки</button>\n          <button class=\"btn\" data-act=\"inst-dup\" data-key=\""," Export instance</button>\n          <button class=\"btn\" data-act=\"inst-dup\" data-key=\"")}${esc(it.key)}">${ic('copy')}${tr(" Сделать копию</button>"," Make a copy</button>")}` : `<button class="btn" data-act="inst-folder" data-key="${esc(it.key)}">${ic('folder')}${tr(" Открыть папку</button>"," Open folder</button>")}`}
        <button class="btn" data-act="tab" data-tab="log">${ic('terminal')}${tr(" Журнал игры</button></div></section></div>"," Game console</button></div></section></div>")}`;
}

/* ---- моды ---- */
async function tabShaders(it, el) {
  const {shaders} = await api('shaders.list', {key:it.key});
  if (!el.isConnected) return;
  S.shaders = {key:it.key, shaders};
  el.innerHTML = `<div id="br-list">
    <div class="log-bar atl-shader-bar">
      <div class="search">${ic('search',16)}<input type="search" id="shader-q" placeholder="${tr('Поиск по шейдерам','Search shaders')}" autocomplete="off"></div>
      <button class="btn" data-act="open-sub" data-key="${esc(it.key)}" data-sub="shaderpacks">${ic('folder',16)} ${tr('Открыть папку','Open folder')}</button>
      <button class="btn primary" data-act="shader-browse" data-key="${esc(it.key)}">${ic('plus',16)} ${tr('Найти шейдеры','Browse shaders')}</button>
    </div>
    <div class="list" id="shader-list"></div></div><div id="br-detail" hidden></div>`;
  drawShaders();
}
function drawShaders() {
  const box = $('#shader-list');
  if (!box || !S.shaders) return;
  const q = $('#shader-q').value.trim().toLowerCase();
  const rows = S.shaders.shaders.filter(m=>(m.name+' '+m.file).toLowerCase().includes(q));
  if (!rows.length) {
    box.innerHTML = `<div class="empty">${art('shaderpacks')}<h3>${q?tr('Ничего не нашлось','No results'):tr('Шейдеров пока нет','No shaders yet')}</h3>
      <p>${q?'':tr('Найди шейдеры в каталоге или положи ZIP-файл в папку shaderpacks.','Browse shaders or place a ZIP file in shaderpacks.')}</p></div>`;
    return;
  }
  box.innerHTML = rows.map(m=>`<div class="row mod-row" role="link" tabindex="0" data-act="shader-open" data-file="${esc(m.file)}">
    <div class="row-ico">${m.icon_url?`<img src="${esc(m.icon_url)}" alt="" loading="lazy" data-seed="${esc(m.name)}">`:art(m.name)}</div>
    <div class="row-main"><b>${esc(m.name)}${m.version?`<span class="ver">${esc(m.version)}</span>`:''}</b><small>${esc(m.file)}</small></div>
    <span class="hint">${m.folder?tr('Папка','Folder'):esc(fmtSize(m.size))}</span></div>`).join('');
}
async function tabMods(it, el) {
  const d = await api('mods.list', { key: it.key });
  if (!$('#tabbody')) return;
  S.mods = { ...d, key: it.key, local: it.kind === 'local' };
  S.modq = '';
  el.innerHTML = `
    <div id="br-list"><div class="log-bar"><div class="search" style="flex:1;min-width:200px">${ic('search', 16)}${tr("<input type=\"search\" id=\"mod-q\" placeholder=\"Фильтр по названию\" autocomplete=\"off\"></div>\n      ","<input type=\"search\" id=\"mod-q\" placeholder=\"Filter by title\" autocomplete=\"off\"></div>\n      ")}${d.readonly ? '' : `<button class="btn" data-act="mods-check">${ic('refresh')}${tr(" Проверить обновления</button><span id=\"upd-all\"></span>\n        <button class=\"btn primary\" data-act=\"mods-add\">"," Check for updates</button><span id=\"upd-all\"></span>\n        <button class=\"btn primary\" data-act=\"mods-add\">")}${ic('plus')}${tr(" Добавить .jar</button><input type=\"file\" id=\"file-mod\" accept=\".jar\" multiple hidden>"," Add .jar</button><input type=\"file\" id=\"file-mod\" accept=\".jar\" multiple hidden>")}`}</div>
    <div class="list" id="modlist"></div></div><div id="br-detail" hidden></div>`;
  drawMods();
}
function drawMods() {
  const box = $('#modlist');
  if (!box || !S.mods) return;
  const s = S.modq.toLowerCase(), M = S.mods;
  const rows = M.mods.filter(m => !s || `${m.name} ${m.file}`.toLowerCase().includes(s));
  const upd = new Set(M.updates || []);
  const n = M.updates?.length || 0;
  const ua = $('#upd-all');
  if (ua) ua.innerHTML = n ? `${tr("<button class=\"btn play sm\" data-act=\"mods-update-all\">Обновить все (","<button class=\"btn play sm\" data-act=\"mods-update-all\">Update all (")}${n})</button>` : '';
  if (!M.mods.length) {
    box.innerHTML = `<div class="empty">${art('no-mods')}${tr("<h3>Модов пока нет</h3><p>","<h3>No mods yet</h3><p>")}${M.readonly ? tr("В этой сборке нет модов.","There are no mods in this instance.") : tr("Перетащи сюда .jar-файлы или найди моды на вкладке «Добавить».","Drag and drop .jar files here or find mods in the Add tab.")}</p></div>`;
    return;
  }
  if (!rows.length) { box.innerHTML = `<div class="empty"><h3>${tr("Ничего не нашлось","No results")}</h3></div>`; return; }
  box.innerHTML = rows.map(m => {
    const icon = m.icon ? `<img src="api/modicon?key=${enc(M.key)}&file=${enc(m.file)}" alt="" data-seed="${esc(m.name)}">`
      : m.icon_url ? `<img src="${esc(m.icon_url)}" alt="" loading="lazy" data-seed="${esc(m.name)}">` : art(m.name);
    return `<div class="row mod-row ${m.enabled ? '' : 'off'}" data-act="mod-open" data-file="${esc(m.file)}${tr("\" tabindex=\"0\" role=\"link\" aria-label=\"Открыть ","\" tabindex=\"0\" role=\"link\" aria-label=\"Open ")}${esc(m.name)}"><div class="row-ico">${icon}</div>
      <div class="row-main"><b>${esc(m.name)}${m.version ? `<span class="ver">${esc(m.version)}</span>` : ''}${upd.has(m.file) ? tr("<span class=\"upd\">есть обновление</span>","<span class=\"upd\">there is an update</span>") : ''}</b><small>${esc(m.file)}${m.description ? ' — ' + esc(m.description) : ''}</small></div>
      ${upd.has(m.file) ? `<button class="btn sm play" data-act="mod-update" data-file="${esc(m.file)}${tr("\">Обновить</button>","\">Update</button>")}` : ''}
      ${M.local ? `<label class="sw" title="${m.enabled ? tr("Выключить","Disable") : tr("Включить","Enable")}"><input type="checkbox" data-act="mod-toggle" data-file="${esc(m.file)}" ${m.enabled ? 'checked' : ''}><i></i></label>
      <button class="btn ghost sq" data-act="mod-delete" data-file="${esc(m.file)}${tr("\" title=\"Удалить\">","\" title=\"Delete\">")}${ic('trash')}</button>` : ''}</div>`;
  }).join('');
}

/* ---- миры ---- */
async function tabWorlds(it, el) {
  const d = await api('worlds.list', { key: it.key });
  if (!$('#tabbody')) return;
  el.innerHTML = `<div class="log-bar"><div class="grow">${d.worlds.length ? `${d.worlds.length} ${plural(d.worlds.length, tr("мир","world"), tr("мира","worlds"), tr("миров","worlds"))}` : ''}</div><button class="btn" data-act="open-sub" data-key="${esc(it.key)}" data-sub="saves">${ic('folder')}${tr(" Папка сохранений</button></div>\n    <div class=\"list\">"," Save folder</button></div>\n    <div class=\"list\">")}${d.worlds.length ? d.worlds.map(w => `<div class="row"><div class="row-ico">${ic('globe', 22)}</div>
      <div class="row-main"><b>${esc(w.name)}</b><small>${esc(fmtSize(w.size))}${tr(", играли ",", played ")}${esc(fmtAgo(w.modified).toLowerCase())}</small></div>
      <button class="btn sm" data-act="world-backup" data-key="${esc(it.key)}" data-name="${esc(w.name)}${tr("\">Резервная копия</button>\n      ","\">Backup</button>\n      ")}${it.kind === 'local' ? `<button class="btn ghost sq" data-act="world-delete" data-key="${esc(it.key)}" data-name="${esc(w.name)}${tr("\" title=\"Удалить мир\">","\" title=\"Delete world\">")}${ic('trash')}</button>` : ''}</div>`).join('')
      : `<div class="empty">${art('no-worlds')}${tr("<h3>Миров пока нет</h3><p>Они появятся после первого запуска игры.</p></div>","<h3>There are no worlds yet</h3><p>They will appear after the first launch of the game.</p></div>")}`}</div>`;
}

/* ---- журнал ---- */
function stopLog() { if (S.logTimer) { clearInterval(S.logTimer); S.logTimer = null; } }
const logClass = l => /\b(ERROR|FATAL|Exception|ОШИБКА)\b|^Caused by/.test(l) ? 'l-err' : /\bWARN/.test(l) ? 'l-warn' : (!l.startsWith('[') && !/^\s|^at /.test(l) && l.length) ? 'l-info' : '';
async function tabLog(it, el) {
  el.innerHTML = `${tr("<div class=\"log-bar\"><div class=\"grow\" id=\"log-src\"></div><label class=\"chk\" style=\"margin:0\"><input type=\"checkbox\" id=\"log-follow\" checked> Следить</label>\n    <button class=\"btn sm\" data-act=\"log-copy\">","<div class=\"log-bar\"><div class=\"grow\" id=\"log-src\"></div><label class=\"chk\" style=\"margin:0\"><input type=\"checkbox\" id=\"log-follow\" checked> Track</label>\n    <button class=\"btn sm\" data-act=\"log-copy\">")}${ic('copy', 15)}${tr(" Копировать</button></div><div class=\"log\" id=\"logbox\" tabindex=\"0\" aria-live=\"off\"></div>"," Copy</button></div><div class=\"log\" id=\"logbox\" tabindex=\"0\" aria-live=\"off\"></div>")}`;
  const box = $('#logbox'), src = $('#log-src');
  const add = lines => {
    for (const l of lines) { const d = document.createElement('div'); d.className = logClass(l); d.textContent = l || ' '; box.append(d); }
    while (box.childElementCount > 3500) box.firstChild.remove();
    if ($('#log-follow')?.checked) box.scrollTop = box.scrollHeight;
  };
  if (S.tasks[it.key]) {
    let since = 0;
    const pull = async () => {
      if (!$('#logbox')) return stopLog();
      const d = await api('log', { key: it.key, since });
      since = d.next;
      add(d.lines);
      src.textContent = d.phase === 'running' ? tr("Игра запущена, журнал обновляется","The game is running, the console is being updated") : d.phase === 'preparing' ? tr("Идёт подготовка к запуску","Preparations for launch are underway") : tr("Журнал последнего запуска","Last run log");
    };
    await pull();
    S.logTimer = setInterval(() => pull().catch(() => { }), 800);
  } else {
    const d = await api('latest_log', { key: it.key });
    src.textContent = d.lines.length ? tr("Файл logs/latest.log с прошлого запуска","Logs/latest.log file from last run") : '';
    if (d.lines.length) add(d.lines); else box.innerHTML = tr("<div class=\"l-info\">Журнал появится после запуска игры.</div>","<div class=\"l-info\">The log will appear after starting the game.</div>");
  }
}

/* ---- настройки сборки ---- */
async function tabSettings(it, el) {
  S.ic = { key: it.key, icon: it.icon === 'custom' ? 'custom' : '', icon_seed: it.icon_seed, icon_v: it.icon_v || 0, preview: '', open: false };
  el.innerHTML = `${tr("<div class=\"form-narrow\"><section class=\"panel\">\n    <label class=\"fld\"><span>Название</span><input type=\"text\" id=\"s-name\" value=\"","<div class=\"form-narrow\"><section class=\"panel\">\n    <label class=\"fld\"><span>Name</span><input type=\"text\" id=\"s-name\" value=\"")}${esc(it.name)}${tr("\" maxlength=\"60\"></label>\n    <div class=\"fld\"><span>Значок</span><div class=\"icon-pick\"><div class=\"inst-icon\" id=\"s-icon\"></div>\n      <div class=\"icon-side\"><div style=\"display:flex;gap:8px;flex-wrap:wrap\"><button class=\"btn sm\" data-act=\"icon-toggle\">Выбрать значок</button><button class=\"btn sm\" data-act=\"icon-upload\">","\" maxlength=\"60\"></label>\n    <div class=\"fld\"><span>Icon</span><div class=\"icon-pick\"><div class=\"inst-icon\" id=\"s-icon\"></div>\n      <div class=\"icon-side\"><div style=\"display:flex;gap:8px;flex-wrap:wrap\"><button class=\"btn sm\" data-act=\"icon-toggle\">Select icon</button><button class=\"btn sm\" data-act=\"icon-upload\">")}${ic('upload', 15)}${tr(" Своя картинка</button></div><input type=\"file\" id=\"icon-file\" accept=\"image/*\" hidden><p class=\"hint\">Любые пропорции, без обрезки. Можно перетащить файл сюда.</p></div></div>\n      <div id=\"icon-picker\" hidden></div></div>\n    <div id=\"vp\"></div>\n    <div class=\"fld\"><span>Память, МБ</span><input type=\"number\" id=\"s-ram\" min=\"0\" step=\"256\" value=\""," Your own picture</button></div><input type=\"file\" id=\"icon-file\" accept=\"image/*\" hidden><p class=\"hint\">Any aspect ratio, no cropping. Drop an image here.</p></div></div>\n      <div id=\"icon-picker\" hidden></div></div>\n    <div id=\"vp\"></div>\n    <div class=\"fld\"><span>Memory, MB</span><input type=\"number\" id=\"s-ram\" min=\"0\" step=\"256\" value=\"")}${it.ram_mb || ''}${tr("\" placeholder=\"Общая: ","\" placeholder=\"General: ")}${S.st.settings.ram_mb}">
      <div class="ram-presets">${[2048, 4096, 6144, 8192].map(v => `<button class="btn sm" data-act="ram-preset" data-v="${v}">${v / 1024}${tr(" ГБ</button>"," GB</button>")}`).join('')}${tr("<button class=\"btn sm ghost\" data-act=\"ram-preset\" data-v=\"\">Общая</button></div></div>\n    <label class=\"fld\"><span>Аргументы JVM</span><input type=\"text\" id=\"s-jvm\" value=\"","<button class=\"btn sm ghost\" data-act=\"ram-preset\" data-v=\"\">General</button></div></div>\n    <label class=\"fld\"><span>JVM Arguments</span><input type=\"text\" id=\"s-jvm\" value=\"")}${esc(it.java_args)}${tr("\" placeholder=\"например, -XX:+UseG1GC\"></label>\n    <label class=\"fld\"><span>Описание</span><textarea id=\"s-notes\" maxlength=\"500\">","\" placeholder=\"for example -XX:+UseG1GC\"></label>\n    <label class=\"fld\"><span>Description</span><textarea id=\"s-notes\" maxlength=\"500\">")}${esc(it.notes)}</textarea></label>
    <div style="display:flex;justify-content:flex-end"><button class="btn primary" data-act="save-settings" data-id="${esc(it.id)}${tr("\">Сохранить</button></div></section>\n    <section class=\"danger-zone\"><div><h2 class=\"sec\" style=\"margin:0\">Удалить сборку</h2><p>Вместе с мирами, модами и настройками. Это нельзя отменить.</p></div><button class=\"btn danger\" data-act=\"inst-delete\" data-key=\"","\">Save</button></div></section>\n    <section class=\"danger-zone\"><div><h2 class=\"sec\" style=\"margin:0\">Delete instance</h2><p>Along with worlds, mods and settings. This cannot be undone.</p></div><button class=\"btn danger\" data-act=\"inst-delete\" data-key=\"")}${esc(it.key)}">${ic('trash')}${tr(" Удалить</button></section></div>"," Delete</button></section></div>")}`;
  $('.danger-zone',el).insertAdjacentHTML('beforebegin',coverPanel(it));
  $('#icon-file').onchange=e=>A['icon-change'](e.target);
  versionPicker($('#vp',el), { mc: it.mc_version, loader: it.loader }, $('[data-act="save-settings"]',el));
  renderIconPicker();
}

/* ====================== выбор версий ====================== */
function versionPicker(root, init, submit) {
  const st = { mc: init.mc || '', type: init.loader?.type || 'fabric', lv: init.loader?.version || '', snap: false };
  root.innerHTML = `${tr("<label class=\"fld\"><span>Версия Minecraft</span><select id=\"vp-mc\"><option>Загружаю…</option></select><input type=\"text\" id=\"vp-mc-m\" placeholder=\"Например, 1.20.1\" hidden><small id=\"vp-mc-hint\"></small></label>\n    <label class=\"chk\"><input type=\"checkbox\" id=\"vp-snap\"> Показывать снапшоты</label>\n    <div class=\"fld\"><span>Загрузчик модов</span><div class=\"seg\" id=\"vp-ld\">","<label class=\"fld\"><span>Minecraft version</span><select id=\"vp-mc\"><option>Loading...</option></select><input type=\"text\" id=\"vp-mc-m\" placeholder=\"For example, 1.20.1\" hidden><small id=\"vp-mc-hint\"></small></label>\n    <label class=\"chk\"><input type=\"checkbox\" id=\"vp-snap\"> Show snapshots</label>\n    <div class=\"fld\"><span>Mod Loader</span><div class=\"seg\" id=\"vp-ld\">")}${['vanilla', 'fabric', 'quilt', 'forge', 'neoforge'].map(k => `<button type="button" data-ld="${k}" class="${k === st.type ? 'on' : ''}">${LOADER_NAMES[k]}</button>`).join('')}${tr("</div></div>\n    <label class=\"fld\" id=\"vp-lv-wrap\"><span>Версия загрузчика</span><select id=\"vp-lv\"></select><input type=\"text\" id=\"vp-lv-m\" placeholder=\"Введи версию вручную\" hidden><small id=\"vp-hint\"></small><button type=\"button\" class=\"btn sm\" id=\"vp-retry\" hidden>Попробовать снова</button></label>","</div></div>\n    <label class=\"fld\" id=\"vp-lv-wrap\"><span>Mod loader version</span><select id=\"vp-lv\"></select><input type=\"text\" id=\"vp-lv-m\" placeholder=\"Enter version manually\" hidden><small id=\"vp-hint\"></small><button type=\"button\" class=\"btn sm\" id=\"vp-retry\" hidden>Try again</button></label>")}`;
  const mcSel = $('#vp-mc', root), mcMan = $('#vp-mc-m', root), mcHint = $('#vp-mc-hint', root);
  const lvSel = $('#vp-lv', root), man = $('#vp-lv-m', root), hint = $('#vp-hint', root), retry = $('#vp-retry', root);
  let seq = 0, mcSeq = 0, loadingMC = false, loadingLV = false, manualTimer;
  const incomplete = () => loadingMC || loadingLV || !st.mc ||
    (['forge','neoforge'].includes(st.type) && !st.lv);
  function updateSubmit() {
    submit.disabled = incomplete();
  }
  async function loadLV() {
    clearTimeout(manualTimer);
    if (loadingMC) return;
    const my = ++seq;
    man.hidden = true; lvSel.hidden = false; retry.hidden = true; hint.textContent = ''; hint.className = '';
    $('#vp-lv-wrap', root).hidden = st.type === 'vanilla';
    loadingLV = false;
    if (st.type === 'vanilla') { st.lv = ''; updateSubmit(); return; }
    if (!st.mc) { st.lv = ''; updateSubmit(); lvSel.innerHTML = tr("<option value=\"\">Сначала укажи версию Minecraft</option>","<option value=\"\">First specify your Minecraft version</option>"); lvSel.disabled = true; return; }
    loadingLV = true;
    updateSubmit();
    lvSel.innerHTML = tr("<option>Загружаю…</option>","<option>Loading...</option>"); lvSel.disabled = true;
    try {
      const d = await Promise.race([
        api('meta.loader_versions', { kind: st.type, mc: st.mc }),
        new Promise((_, reject) => setTimeout(() => reject(new Error(tr("Сервер версий не ответил. Проверь интернет и попробуй снова.","The version server did not respond. Check the internet and try again."))), 30000))
      ]);
      if (my !== seq) return;
      const auto = st.type === 'fabric' || st.type === 'quilt';
      const list = d.versions;
      if (!list.length) throw new Error(`${tr("Для Minecraft ","For Minecraft ")}${st.mc}${tr(" нет версий "," no versions ")}${LOADER_NAMES[st.type]}${tr(". Выбери другую версию игры или загрузчик.",". Choose a different game version or loader.")}`);
      lvSel.innerHTML = (auto ? tr("<option value=\"\">Последняя (рекомендуется)</option>","<option value=\"\">Latest (recommended)</option>") : '') + list.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
      lvSel.value = st.lv && list.includes(st.lv) ? st.lv : (auto ? '' : list[0]);
      if (st.type === 'forge' && st.lv && st.lv !== lvSel.value) {
        hint.textContent = tr('Выбрана совместимая версия. Нажми «Сохранить», чтобы закрепить её.',
          'A compatible version is selected. Save to keep it for this instance.');
      }
      st.lv = lvSel.value; lvSel.disabled = false;
    } catch (e) {
      if (my !== seq) return;
      lvSel.hidden = true; man.hidden = false; man.value = st.lv;
      hint.textContent = e.message; hint.className = 'err-text'; retry.hidden = false;
    } finally {
      if (my === seq) { loadingLV = false; updateSubmit(); }
    }
  }
  async function loadMC() {
    const current = ++mcSeq;
    ++seq;
    clearTimeout(manualTimer);
    loadingMC = true;
    mcSel.disabled = mcMan.disabled = lvSel.disabled = man.disabled = true;
    updateSubmit();
    try {
      const d = await api('meta.mc_versions', { snapshots: st.snap });
      if (current !== mcSeq) return;
      const list = d.versions.includes(st.mc) || !st.mc ? d.versions : [st.mc, ...d.versions];
      mcSel.innerHTML = list.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
      if (!st.mc) st.mc = list[0];
      mcSel.value = st.mc; mcSel.hidden = false; mcMan.hidden = true; mcHint.textContent = '';
    } catch (e) {
      if (current !== mcSeq) return;
      // список недоступен (нет сети?) — даём ввести версию руками, чтобы лаунчер не вставал
      mcSel.hidden = true; mcMan.hidden = false; mcMan.value = st.mc;
      mcHint.textContent = `${tr("Не удалось загрузить список версий: ","Failed to load version list: ")}${e.message.replace(/[.\s]+$/, '')}${tr(". Введи версию вручную.",". Enter the version manually.")}`; mcHint.className = 'err-text';
    }
    loadingMC = false;
    mcSel.disabled = mcMan.disabled = man.disabled = false;
    loadLV();
  }
  retry.onclick = () => loadLV();
  function changeMC(mc, manual) {
    if (st.mc === mc) return;
    st.mc = mc;
    st.lv = man.value = '';
    ++seq;
    lvSel.disabled = true;
    man.hidden = true;
    loadingLV = true;
    updateSubmit();
    clearTimeout(manualTimer);
    if (manual) manualTimer = setTimeout(loadLV, 500);
    else loadLV();
  }
  mcSel.onchange = () => changeMC(mcSel.value, false);
  mcMan.oninput = () => changeMC(mcMan.value.trim(), true);
  lvSel.onchange = () => { st.lv = lvSel.value; updateSubmit(); };
  man.oninput = () => { st.lv = man.value.trim(); updateSubmit(); };
  $('#vp-snap', root).onchange = e => { st.snap = e.target.checked; loadMC(); };
  $('#vp-ld', root).onclick = e => {
    const b = e.target.closest('[data-ld]'); if (!b) return;
    st.type = b.dataset.ld; st.lv = '';
    $$('#vp-ld button', root).forEach(x => x.classList.toggle('on', x === b));
    loadLV();
  };
  loadMC();
  submit.readVersions = () => {
    if (incomplete()) {
      throw new Error(tr('Дождись загрузки и выбери версию.', 'Wait for the list to load and select a version.'));
    }
    return { mc_version: st.mc, loader: { type: st.type, version: st.type === 'vanilla' ? '' : st.lv } };
  };
}

/* ====================== создание и импорт ====================== */
function openCreate(tab = 'new') {
  modal({
    title: tr("Новая сборка","New instance"), wide: true,
    body: `<div class="seg" style="margin-bottom:18px" id="cr-tabs"><button data-ct="new" class="${tab === 'new' ? 'on' : ''}${tr("\">Создать</button><button data-ct=\"import\" class=\"","\">Create</button><button data-ct=\"import\" class=\"")}${tab === 'import' ? 'on' : ''}${tr("\">Импорт из файла</button></div><div id=\"cr-body\"></div>","\">Import from file</button></div><div id=\"cr-body\"></div>")}`,
    onMount: m => {
      $('#cr-tabs', m).onclick = e => { const b = e.target.closest('[data-ct]'); if (b) { $$('#cr-tabs button', m).forEach(x => x.classList.toggle('on', x === b)); drawCreate(b.dataset.ct); } };
      drawCreate(tab);
    },
  });
}
function drawCreate(tab) {
  const body = $('#cr-body');
  if (tab === 'import') {
    body.innerHTML = `${tr("<div class=\"dropzone\" id=\"imp-zone\"><p style=\"margin-bottom:12px\">Выбери или перетащи файл сборки</p><button class=\"btn primary\" data-act=\"imp-pick\">","<div class=\"dropzone\" id=\"imp-zone\"><p style=\"margin-bottom:12px\">Select or drag an instance file</p><button class=\"btn primary\" data-act=\"imp-pick\">")}${ic('download')}${tr(" Выбрать файл</button>\n      <input type=\"file\" id=\"imp-file\" accept=\".mrpack,.zip\" hidden><p class=\"hint\" style=\"margin-top:14px\">.mrpack с Modrinth, экспорт ATL Launcher или .zip из Prism / MultiMC</p></div>"," Select file</button>\n      <input type=\"file\" id=\"imp-file\" accept=\".mrpack,.zip\" hidden><p class=\"hint\" style=\"margin-top:14px\">.mrpack from Modrinth, ATL Launcher export or .zip from Prism/MultiMC</p></div>")}`;
    return;
  }
  body.innerHTML = `${tr("<label class=\"fld\"><span>Название</span><input type=\"text\" id=\"cr-name\" placeholder=\"Например, Выживание\" maxlength=\"60\"></label>\n    <div id=\"vp\"></div>\n    <details class=\"adv\"><summary>Дополнительно</summary><div class=\"two\"><label class=\"fld\"><span>Память, МБ</span><input type=\"number\" id=\"cr-ram\" min=\"0\" step=\"256\" placeholder=\"Общая\"></label>\n    <label class=\"fld\"><span>Аргументы JVM</span><input type=\"text\" id=\"cr-jvm\"></label></div></details>\n    <div class=\"modal-foot\" style=\"padding:6px 0 10px\"><button class=\"btn\" data-act=\"modal-close\">Отмена</button><button class=\"btn primary\" data-act=\"create-go\">Создать</button></div>","<label class=\"fld\"><span>Name</span><input type=\"text\" id=\"cr-name\" placeholder=\"For example, Survival\" maxlength=\"60\"></label>\n    <div id=\"vp\"></div>\n    <details class=\"adv\"><summary>Additionally</summary><div class=\"two\"><label class=\"fld\"><span>Memory, MB</span><input type=\"number\" id=\"cr-ram\" min=\"0\" step=\"256\" placeholder=\"General\"></label>\n    <label class=\"fld\"><span>JVM Arguments</span><input type=\"text\" id=\"cr-jvm\"></label></div></details>\n    <div class=\"modal-foot\" style=\"padding:6px 0 10px\"><button class=\"btn\" data-act=\"modal-close\">Cancel</button><button class=\"btn primary\" data-act=\"create-go\">Create</button></div>")}`;
  versionPicker($('#vp',body), { mc: '', loader: { type: 'fabric', version: '' } }, $('[data-act="create-go"]',body));
  $('#cr-name').focus();
}
async function importFile(file) {
  if (!file) return;
  closeModal();
  toast(`${tr("Импортирую «","Importing \"")}${file.name}»…`);
  try {
    const d = await upload('import', {}, file);
    await refresh();
    toast(`${tr("Сборка «","Instance \"")}${d.instance.name}${tr("» добавлена","» added")}`, 'ok');
    goInst(d.instance.key);
  } catch (e) { toast(e.message, 'error'); }
}

/* ====================== обзор Modrinth ====================== */
function discoverHTML() {
  return `${tr("<div class=\"page\"><div class=\"page-head\"><div><h1>Обзор</h1><p class=\"sub\">Моды, шейдеры, ресурспаки и готовые сборки с Modrinth и CurseForge</p></div></div><div id=\"browse\"></div></div>","<div class=\"page\"><div class=\"page-head\"><div><h1>Review</h1><p class=\"sub\">Mods, shaders, resource packs and ready-made instances from Modrinth and CurseForge</p></div></div><div id=\"browse\"></div></div>")}`;
}
/* Теги Modrinth: подпись по-русски, значение для поиска по-английски */
const BR_TAGS = {
  mod: [['adventure', 'Приключения'], ['optimization', 'Оптимизация'], ['technology', 'Технологии'], ['magic', 'Магия'], ['worldgen', 'Генерация мира'], ['mobs', 'Мобы'], ['decoration', 'Декор'], ['equipment', 'Снаряжение'], ['food', 'Еда'], ['storage', 'Хранение'], ['transportation', 'Транспорт'], ['utility', 'Утилиты'], ['library', 'Библиотеки'], ['management', 'Управление'], ['social', 'Социальное'], ['economy', 'Экономика'], ['game-mechanics', 'Механики'], ['minigame', 'Мини-игры'], ['cursed', 'Проклятое']],
  resourcepack: [['combat', 'Бой'], ['decoration', 'Декор'], ['modded', 'Для модов'], ['realistic', 'Реализм'], ['simplistic', 'Минимализм'], ['themed', 'Тематические'], ['tweaks', 'Твики'], ['utility', 'Утилиты'], ['vanilla-like', 'Как ваниль'], ['cursed', 'Проклятое']],
  shader: [['cartoon', 'Мультяшные'], ['fantasy', 'Фэнтези'], ['realistic', 'Реалистичные'], ['semi-realistic', 'Полуреалистичные'], ['vanilla-like', 'Как ваниль'], ['cursed', 'Проклятое']],
  modpack: [['adventure', 'Приключения'], ['challenging', 'Сложные'], ['combat', 'Бой'], ['kitchen-sink', 'Всё и сразу'], ['lightweight', 'Лёгкие'], ['magic', 'Магия'], ['multiplayer', 'Мультиплеер'], ['optimization', 'Оптимизация'], ['quests', 'Квесты'], ['technology', 'Технологии']],
};
// Только тематические категории CurseForge: дополнения к отдельным модам не показываем.
const CF_TAGS = {
  mod: [
    ['Adventure and RPG', 'Приключения'], ['Performance', 'Оптимизация'], ['Technology', 'Технологии'],
    ['Magic', 'Магия'], ['World Gen', 'Генерация мира'], ['Mobs', 'Мобы'], ['Cosmetic', 'Декор'],
    ['Armor, Tools, and Weapons', 'Снаряжение'], ['Food', 'Еда'], ['Storage', 'Хранение'],
    ['Player Transport', 'Транспорт'], ['Utility & QoL', 'Утилиты'], ['API and Library', 'Библиотеки'],
    ['Server Utility', 'Для серверов'], ['Redstone', 'Редстоун'], ['Map and Information', 'Карты и информация'],
    ['Farming', 'Фермерство'], ['Structures', 'Структуры'], ['Biomes', 'Биомы']
  ],
  resourcepack: [
    ['Mod Support', 'Для модов'], ['Photo Realistic', 'Реализм'], ['Traditional', 'Как ваниль'],
    ['Animated', 'Анимированные'], ['Medieval', 'Средневековье'], ['Modern', 'Современные'],
    ['Steampunk', 'Стимпанк'], ['Font Packs', 'Шрифты'], ['Data Packs', 'Датапаки'], ['Miscellaneous', 'Разное']
  ],
  shader: [['Fantasy', 'Фэнтези'], ['Realistic', 'Реалистичные'], ['Vanilla', 'Как ваниль']],
  modpack: [
    ['Adventure and RPG', 'Приключения'], ['Expert', 'Сложные'], ['Combat / PvP', 'Бой'],
    ['Small / Light', 'Лёгкие'], ['Magic', 'Магия'], ['Multiplayer', 'Мультиплеер'],
    ['Quests', 'Квесты'], ['Tech', 'Технологии'], ['Exploration', 'Исследования'], ['Mini Game', 'Мини-игры']
  ]
};
function cfTagList(type, categories) {
  const byName = new Map(categories.map(c => [String(c.name).trim().toLowerCase(), String(c.id)]));
  return (CF_TAGS[type] || []).flatMap(([name, label]) => {
    const id = byName.get(name.toLowerCase());
    return id ? [[id, label]] : [];
  });
}
const LIMITS = [5, 10, 15, 20, 50, 100];
function drawLimit(open) {
  const B = S.br, box = $('#br-lim'); if (!B || !box) return;
  box.innerHTML = `<button type="button" class="vsel-btn" data-act="lim-toggle" aria-haspopup="listbox" aria-expanded="${!!open}${tr("\">Вид: <b>","\">View: <b>")}${B.limit}</b><svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>`
    + (open ? `<div class="vsel-menu" role="listbox">${LIMITS.map(n => `<button type="button" role="option" class="${n === B.limit ? 'on' : ''}" data-act="lim-set" data-n="${n}">${n}</button>`).join('')}</div>` : '');
}
function drawTags() {
  const B = S.br, box = $('#br-tags'), btn = $('#br-tagbtn');
  if (!B || !box) return;
  const list = B.src === 'modrinth' ? BR_TAGS[B.type] || [] : (B.cfTags?.[B.type] || []);
  if (btn) {
    btn.hidden = B.src === 'modrinth' && !list.length;
    btn.setAttribute('aria-expanded', !!B.tagsOpen);
    btn.innerHTML = `${tr("Теги","Tags")}${B.tags.size ? ` <b class="cnt">${B.tags.size}</b>` : ''}<svg class="ic" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${B.tagsOpen ? 'm18 15-6-6-6 6' : 'm6 9 6 6 6-6'}"/></svg>`;
  }
  const clear = B.tags.size ? `<button type="button" class="tag clear" data-act="br-tags-clear">${ic('x', 13)}${tr(" Сбросить ("," Reset (")}${B.tags.size})</button>` : '';
  box.classList.toggle('panel-open', !!(list.length && B.tagsOpen));
  if (!list.length || (!B.tagsOpen && !B.tags.size)) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  if (B.tagsOpen) box.innerHTML = list.map(([k, t]) => `<button type="button" class="tag ${B.tags.has(k) ? 'on' : ''}" data-act="br-tag" data-t="${esc(k)}" aria-pressed="${B.tags.has(k)}">${esc(loc(t))}</button>`).join('') + clear;
  else box.innerHTML = list.filter(([k]) => B.tags.has(k)).map(([k, t]) => `<button type="button" class="tag on" data-act="br-tag" data-t="${esc(k)}${tr("\" title=\"Убрать тег\">","\" title=\"Remove tag\">")}${esc(loc(t))} ${ic('x', 11)}</button>`).join('') + clear;
}
/* md-begin */
/* Описание мода приходит в Markdown. Весь текст сначала экранируется, потом разрешаются только свои теги,
   а ссылки и картинки только https. Так чужое описание не может ничего выполнить. */
const safeHttps = u => /^https:\/\/[^\s"'<>]+$/i.test(u);
function mdInline(t) {
  const keep = [];
  const hold = h => '\u0002' + (keep.push(h) - 1) + '\u0002';
  t = t.replace(/`([^`\n]+)`/g, (_, c) => hold(`<code>${c}</code>`));
  t = t.replace(/!\[([^\]]*)\]\(\s*(\S+?)(?:\s+&quot;[^)]*?&quot;)?\s*\)/g, (m, alt, u) => safeHttps(u) ? hold(`<img src="${u}" alt="${alt}" loading="lazy">`) : '');
  t = t.replace(/\[([^\]]+)\]\(\s*(\S+?)(?:\s+&quot;[^)]*?&quot;)?\s*\)/g, (m, txt, u) => safeHttps(u) ? `<a href="#" data-act="open-link" data-url="${u}">${txt}</a>` : txt);
  t = t.replace(/\*\*(.+?)\*\*|__(.+?)__/g, (m, a, b) => `<strong>${a || b}</strong>`);
  t = t.replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>');
  t = t.replace(/(^|[^\w])_(?!\s)(.+?)_(?!\w)/g, '$1<em>$2</em>');
  t = t.replace(/~~(.+?)~~/g, '<del>$1</del>');
  return t.replace(/\u0002(\d+)\u0002/g, (_, i) => keep[+i]);
}
function mdHtml(src) {
  let s = String(src || '').replace(/\r\n?/g, '\n');
  const blocks = [];
  s = s.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, c) => '\n\u0001' + (blocks.push(`<pre><code>${esc(c.replace(/\n$/, ''))}</code></pre>`) - 1) + '\u0001\n');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<img\b[^>]*>/gi, tag => { const m = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag); return m && safeHttps(m[1]) ? `![](${m[1]})` : ''; });
  s = s.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n${'#'.repeat(+n)} ${t.replace(/<[^>]*>/g, '').trim()}\n\n`);
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(?:p|div|li|tr|details|summary|center|ul|ol|table|blockquote)>/gi, '\n\n');
  s = s.replace(/<\/?[a-zA-Z][^>]*>/g, '');
  s = esc(s);
  const lines = s.split('\n'), out = [];
  let i = 0, para = [];
  const flush = () => { if (para.length) { out.push(`<p>${mdInline(para.join(' '))}</p>`); para = []; } };
  const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  const item = /^\s*([-*+]|\d+[.)])\s+/;
  while (i < lines.length) {
    const t = lines[i].trim();
    let m;
    if (!t) { flush(); i++; continue; }
    if ((m = /^\u0001(\d+)\u0001$/.exec(t))) { flush(); out.push(blocks[+m[1]]); i++; continue; }
    if ((m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(t))) { flush(); out.push(`<h${m[1].length}>${mdInline(m[2])}</h${m[1].length}>`); i++; continue; }
    if (/^([-*_])(\s*\1){2,}$/.test(t)) { flush(); out.push('<hr>'); i++; continue; }
    if (/^&gt;/.test(t)) { flush(); const q = []; while (i < lines.length && /^\s*&gt;/.test(lines[i])) q.push(lines[i++].replace(/^\s*&gt;\s?/, '')); out.push(`<blockquote>${mdInline(q.join(' '))}</blockquote>`); continue; }
    if (item.test(lines[i])) {
      flush(); const ord = /^\d/.test(t), items = [];
      while (i < lines.length && item.test(lines[i])) items.push(lines[i++].replace(item, ''));
      const tag = ord ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map(x => `<li>${mdInline(x)}</li>`).join('')}</${tag}>`); continue;
    }
    if (t.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      flush(); const head = cells(lines[i]); i += 2; const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(cells(lines[i++]));
      out.push(`<div class="tbl"><table><thead><tr>${head.map(c => `<th>${mdInline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${mdInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    para.push(t); i++;
  }
  flush();
  return out.join('');
}
/* md-end */
/* html-begin */
/* Описание на CurseForge приходит как HTML. Разбираем его в «неживом» документе (DOMParser: скрипты не запускаются,
   картинки не грузятся), потом заново собираем строку только из разрешённых тегов. Из атрибутов остаются
   только https-адреса у ссылок и картинок, всё остальное (onclick, style, iframe, формы) выбрасывается. */
const HTML_OK = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a', 'img', 'sub', 'sup']);
const HTML_DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'link', 'meta', 'svg', 'math', 'video', 'audio', 'canvas', 'noscript', 'template', 'head', 'title']);
function htmlSafe(src) {
  let doc;
  try { doc = new DOMParser().parseFromString(String(src || ''), 'text/html'); } catch { return ''; }
  const walk = (node, depth) => {
    if (depth > 60) return '';
    let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { out += esc(n.nodeValue); continue; }
      if (n.nodeType !== 1) continue;
      const t = n.tagName.toLowerCase();
      if (HTML_DROP.has(t)) continue;
      const inner = walk(n, depth + 1);
      if (!HTML_OK.has(t)) { out += inner; continue; }
      if (t === 'br' || t === 'hr') { out += `<${t}>`; continue; }
      if (t === 'img') { const u = n.getAttribute('src') || ''; if (safeHttps(u)) out += `<img src="${esc(u)}" alt="${esc(n.getAttribute('alt') || '')}" loading="lazy">`; continue; }
      if (t === 'a') {
        const u = (n.getAttribute('href') || '').trim();
        out += safeHttps(u) ? `<a href="#" data-act="open-link" data-url="${esc(u)}">${inner}</a>` : inner;
        continue;
      }
      if (t === 'table') { out += `<div class="tbl"><table>${inner}</table></div>`; continue; }
      out += `<${t}>${inner}</${t}>`;
    }
    return out;
  };
  return walk(doc.body, 0);
}
/* html-end */

/* ---- страница мода (Modrinth) ---- */
let _tagRu;
const tagName = c => loc((_tagRu ||= Object.fromEntries(Object.values(BR_TAGS).flat()))[c] || c);
const fmtDate = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(S.theme?.lang === 'en' ? 'en-US' : 'ru-RU', { year: 'numeric', month: 'short', day: 'numeric' }); };
const SIDE = { required: 'нужен', optional: 'по желанию', unsupported: 'не нужен', unknown: '—' };
function openInstalledMod(m, type = 'mod') {
  const M = type === 'shader' ? S.shaders : S.mods, it = M && getItem(M.key);
  if (!M || !it || !$('#br-detail')) return;
  const id = String(m.project_id || '');
  const source = id.startsWith('cf:') ? 'curseforge' : 'modrinth';
  const known = source === 'curseforge' ? /^cf:\d+$/.test(id) : /^[a-zA-Z0-9_-]+$/.test(id);
  const icon = m.icon ? 'api/modicon?key=' + enc(M.key) + '&file=' + enc(m.file) : (m.icon_url || '');
  const h = { project_id: known ? id : m.file, title: m.name, description: m.description || '', icon_url: icon, downloads: 0, author: '', categories: [] };
  S.br = {
    ctx: M.key, it, src: source, type, mc: it.mc_version || '', loader: it.loader?.type || '',
    installed: new Set([h.project_id]), busy: new Set(), hits: [h], localOnly: !known,
    localDescription: m.description || (type === 'shader' ? tr('Локальный шейдер','Local shader pack') + ' · ' + m.file : '')
  };
  openProject(h);
}
async function openProject(h) {
  const B = S.br, D = B.detail = { h, tab: 'desc', p: null, v: null, err: '', verr: '' };
  try { history.pushState({ brDetail: 1 }, ''); D.pushed = true; } catch { }
  drawDetail();
  $('#br-detail')?.scrollIntoView?.({ block: 'start' });
  if (B.localOnly) {
    D.p = { description: h.description, body: B.localDescription || tr("В файле мода нет описания.","There is no description in the mod file."),
      gallery: [], categories: [], loaders: [], game_versions: [], links: {}, project_type: B.type };
  } else {
    try { const p = await api(B.src + '.project', { id: h.project_id }); if (S.br !== B || B.detail !== D) return; D.p = p; }
    catch (e) { if (S.br !== B || B.detail !== D) return; D.err = e.message; }
  }
  drawDetail();
}
async function loadVersions() {
  const B = S.br, D = B.detail; if (!D || D.v) return;
  try { const d = await api(B.src + '.versions', { id: D.h.project_id, mc: B.mc, loader: B.type === 'mod' ? B.loader : '', type: B.type }); if (B.detail !== D) return; D.v = d.versions; }
  catch (e) { if (B.detail !== D) return; D.verr = e.message; }
  drawDetail();
}
function drawDetail() {
  const B = S.br, D = B && B.detail, box = $('#br-detail'), list = $('#br-list');
  if (!box || !list) return;
  if (!D) { box.hidden = true; box.innerHTML = ''; list.hidden = false; return; }
  list.hidden = true; box.hidden = false;
  const h = D.h, p = D.p, id = h.project_id;
  const done = B.installed.has(id), busy = B.busy.has(id);
  const label = B.type === 'modpack' ? tr("Создать сборку","Create instance") : B.ctx ? tr("Установить","Install") : tr("Установить…","Install…");
  const siteUrl = B.localOnly ? '' : B.src === 'curseforge' ? (h.site_url || (p && p.site_url) || '') : 'https://modrinth.com/project/' + id;
  const btn = h.blocked ? `<button class="btn" data-act="open-url" data-url="${esc(h.site_url)}${tr("\" title=\"Автор запретил установку из сторонних лаунчеров\">","\" title=\"The author has prohibited installation from third-party launchers\">")}${ic('link', 16)}${tr(" Скачать на сайте</button>"," Download on the website</button>")}` : busy ? tr("<button class=\"btn primary\" disabled><span class=\"spin\"></span> Ставлю…</button>","<button class=\"btn primary\" disabled><span class=\"spin\"></span> Installing…</button>")
    : done ? `<button class="btn" disabled>${ic('check', 16)}${tr(" Установлено</button>"," Installed</button>")}`
      : `<button class="btn primary" data-act="br-install" data-pid="${esc(id)}">${ic('download', 16)} ${label}</button>`;
  const chips = ((p && p.categories) || h.categories || []).map(c => `<span class="chip">${esc(tagName(c))}</span>`).join('');
  const tabs = [['desc', tr("Описание","Description")]].concat(p && p.gallery.length ? [['gallery', `${tr("Галерея (","Gallery (")}${p.gallery.length})`]] : [], B.localOnly ? [] : [['versions', tr("Версии","Versions")]]);
  const spin = '<div class="empty"><span class="spin"></span></div>';
  let body = '';
  if (D.tab === 'desc') {
    if (D.err) body = `${tr("<div class=\"empty\"><h3>Не получилось открыть страницу</h3><p>","<div class=\"empty\"><h3>Could not open the page</h3><p>")}${esc(D.err)}</p></div>`;
    else if (!p) body = spin;
    else {
      const link = (u, t) => u ? `<button class="btn sm" data-act="open-link" data-url="${esc(u)}">${ic('link', 13)} ${t}</button>` : '';
      const links = [link(p.links.source, tr("Исходный код","Source code")), link(p.links.issues, tr("Ошибки","Errors")), link(p.links.wiki, tr("Вики","Wiki")), link(p.links.discord, 'Discord')].join('');
      const gv = p.game_versions.slice(-8).reverse();
      body = `<div class="proj-cols"><div class="md panel">${B.localOnly ? tr("<p class=\"hint\">Источник файла неизвестен, поэтому галерея и версии из каталога недоступны.</p>","<p class=\"hint\">The source of the file is unknown, so the gallery and catalog versions are not available.</p>") : ''}${(p.body_html ? htmlSafe(p.body_html) : mdHtml(p.body)) || tr("<p class=\"hint\">У проекта нет описания.</p>","<p class=\"hint\">The project has no description.</p>")}${tr("</div>\n        <aside class=\"proj-side\">\n          <div class=\"panel\"><h4>Совместимость</h4>","</div>\n        <aside class=\"proj-side\">\n          <div class=\"panel\"><h4>Compatibility</h4>")}${p.loaders.length ? `<div class="chips">${p.loaders.map(l => `<span class="chip">${esc(LOADER_NAMES[l] || l)}</span>`).join('')}</div>` : ''}${gv.length ? `<div class="chips" style="margin-top:8px">${gv.map(v => `<span class="chip">${esc(v)}</span>`).join('')}</div>` : ''}
            ${p.project_type === 'mod' && p.client_side ? `${tr("<p class=\"hint\" style=\"margin-top:10px\">Клиент: ","<p class=\"hint\" style=\"margin-top:10px\">Client: ")}${SIDE[p.client_side] || '—'}${tr("<br>Сервер: ","<br>Server: ")}${SIDE[p.server_side] || '—'}</p>` : ''}</div>
          ${links ? `${tr("<div class=\"panel\"><h4>Ссылки</h4><div class=\"chips\">","<div class=\"panel\"><h4>Links</h4><div class=\"chips\">")}${links}</div></div>` : ''}${tr("\n          <div class=\"panel\"><h4>Сведения</h4><p class=\"hint\">","\n          <div class=\"panel\"><h4>Details</h4><p class=\"hint\">")}${p.license ? 'Лицензия: ' + esc(p.license) + '<br>' : ''}${p.published ? 'Создан: ' + esc(fmtDate(p.published)) + '<br>' : ''}${p.updated ? 'Обновлён: ' + esc(fmtDate(p.updated)) : ''}</p></div>
        </aside></div>`;
    }
  } else if (D.tab === 'gallery') {
    body = `<div class="gallery">${p.gallery.map(g => `<figure><button type="button" class="shot" data-act="br-img" data-url="${esc(g.url)}${tr("\" aria-label=\"Открыть: ","\" aria-label=\"Open: ")}${esc(g.title || tr("картинка","picture"))}"><img src="${esc(g.url)}" alt="" loading="lazy"></button>${g.title ? `<figcaption>${esc(g.title)}</figcaption>` : ''}</figure>`).join('')}</div>`;
  } else {
    if (D.verr) body = `${tr("<div class=\"empty\"><h3>Не получилось загрузить версии</h3><p>","<div class=\"empty\"><h3>Failed to download versions</h3><p>")}${esc(D.verr)}</p></div>`;
    else if (!D.v) body = spin;
    else {
      const note = B.ctx ? `${tr("Показаны версии для ","Versions shown for ")}${esc(B.mc)}${B.loader ? ' и ' + esc(LOADER_NAMES[B.loader] || B.loader) : ''}${tr(". Установка берёт последнюю подходящую.",". The installation takes the last suitable one.")}` : tr("Установка берёт последнюю подходящую версию.","The installation takes the latest suitable version.");
      const TYPE = { release: [tr("Релиз","Release"), 'ok'], beta: [tr("Бета","Beta"), 'warn'], alpha: [tr("Альфа","Alpha"), 'bad'] };
      body = `<p class="hint" style="margin-bottom:10px">${note}</p>` + (D.v.length ? `<div class="vers">${D.v.map(v => {
        const t = TYPE[v.version_type] || TYPE.release, gv = v.game_versions.slice(-4);
        return `<details class="ver"><summary><span class="vt ${t[1]}">${t[0]}</span><b>${esc(v.version_number || v.name)}</b><span class="vm">${gv.map(x => `<span class="chip">${esc(x)}</span>`).join('')}${v.game_versions.length > 4 ? `<span class="chip">+${v.game_versions.length - 4}</span>` : ''}${v.loaders.map(l => `<span class="chip">${esc(LOADER_NAMES[l] || l)}</span>`).join('')}</span><span class="vd">${esc(fmtDate(v.date_published))} · ${ic('download', 12)} ${esc(fmtNum(v.downloads))}</span></summary>
          <div class="md vlog">${v.changelog ? mdHtml(v.changelog) : tr("<p class=\"hint\">Описания изменений нет.</p>","<p class=\"hint\">There are no descriptions of changes.</p>")}</div></details>`;
      }).join('')}</div>` : tr("<div class=\"empty\"><h3>Подходящих версий нет</h3><p>Для выбранной версии игры и загрузчика этого проекта нет.</p></div>","<div class=\"empty\"><h3>There are no suitable versions</h3><p>This project does not exist for the selected version of the game and the loader.</p></div>"));
    }
  }
  box.innerHTML = `<button class="btn ghost sm" data-act="br-back">${ic('back', 14)}${tr(" Назад к списку</button>\n    <div class=\"proj-head\"><div class=\"proj-icon\">"," Back to list</button>\n    <div class=\"proj-head\"><div class=\"proj-icon\">")}${h.icon_url ? `<img src="${esc(h.icon_url)}" alt="">` : art(id)}</div>
      <div class="proj-info"><h2>${esc(h.title)}<span class="by">${esc(h.author)}</span></h2><p>${esc((p && p.description) || h.description)}</p>
        <div class="proj-stats">${B.localOnly ? '' : `<span>${ic('download', 14)} ${esc(fmtNum((p && p.downloads) || h.downloads))}${tr(" скачиваний</span>"," downloads</span>")}${p ? `<span>${ic('heart', 14)} ${esc(fmtNum(p.followers))}${tr(" подписчиков</span>"," subscribers</span>")}` : ''}`}</div>
        <div class="chips">${chips}</div></div>
      <div class="proj-act">${btn}${siteUrl ? `<button class="btn ghost sm" data-act="open-url" data-url="${esc(siteUrl)}">${ic('link', 13)}${tr(" На сайте</button>"," On the website</button>")}` : ''}</div></div>
    <div class="seg proj-tabs">${tabs.map(([k, t]) => `<button data-act="br-tab" data-t="${k}" class="${D.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="proj-body">${body}</div>`;
}
function tabAdd(it, el) {
  const type = S.browseShaders === it.key ? 'shader' : 'mod';
  S.browseShaders = null;
  browseInto(el, it, type);
}
function browseInto(el, it, type = 'mod') {
  const B = S.br = {
    ctx: it ? it.key : null, it, src: 'modrinth', type, q: '', sort: 'relevance', mc: it ? it.mc_version : '', loader: it ? (it.loader?.type || '') : '',
    hits: [], total: 0, loading: false, err: '', installed: new Set(), busy: new Set(), seq: 0, page: 0, tags: new Set(), limit: LIMITS.includes(+(S.theme || {}).br_limit) ? +S.theme.br_limit : 20,
  };
  const types = [['mod', tr("Моды","Mods")], ['resourcepack', tr("Ресурспаки","Resource packs")], ['shader', tr("Шейдеры","Shaders")]].concat(it ? [] : [['modpack', tr("Сборки","Modpacks")]]);
  const vanilla = it && (it.loader?.type || 'vanilla') === 'vanilla';
  el.innerHTML = `<div id="br-list"><div class="filters" style="margin-bottom:10px"><div class="seg" id="br-src"><button data-act="br-src" data-s="modrinth" class="on">Modrinth</button><button data-act="br-src" data-s="curseforge">CurseForge</button></div></div>
    <div class="search big">${ic('search', 18)}${tr("<input type=\"search\" id=\"br-q\" placeholder=\"Искать на Modrinth\" autocomplete=\"off\"></div>\n    <div class=\"filters\"><div class=\"seg\" id=\"br-types\">","<input type=\"search\" id=\"br-q\" placeholder=\"Search on Modrinth\" autocomplete=\"off\"></div>\n    <div class=\"filters\"><div class=\"seg\" id=\"br-types\">")}${types.map(([k, t]) => `<button data-act="br-type" data-t="${k}" class="${k === B.type ? 'on' : ''}">${t}</button>`).join('')}</div><span style="flex:1"></span>
      ${it ? `${tr("<span class=\"chip\">для ","<span class=\"chip\">For ")}${esc(it.mc_version)}</span>${loaderChip(it)}`
      : `${tr("<select id=\"br-mc\" aria-label=\"Версия Minecraft\"><option value=\"\">Любая версия</option></select><select id=\"br-ld\" aria-label=\"Загрузчик\"><option value=\"\">Любой загрузчик</option>","<select id=\"br-mc\" aria-label=\"Minecraft version\"><option value=\"\">Any version</option></select><select id=\"br-ld\" aria-label=\"Loader\"><option value=\"\">Any mod loader</option>")}${['fabric', 'quilt', 'forge', 'neoforge'].map(k => `<option value="${k}">${LOADER_NAMES[k]}</option>`).join('')}</select>`}${tr("\n      <button type=\"button\" class=\"vsel-btn\" id=\"br-tagbtn\" data-act=\"br-tags-toggle\" hidden></button><div class=\"vsel\" id=\"br-lim\"></div>\n      <select id=\"br-sort\" aria-label=\"Сортировка\">","\n      <button type=\"button\" class=\"vsel-btn\" id=\"br-tagbtn\" data-act=\"br-tags-toggle\" hidden></button><div class=\"vsel\" id=\"br-lim\"></div>\n      <select id=\"br-sort\" aria-label=\"Sorting\">")}${[['relevance', tr("По релевантности","By relevance")], ['downloads', tr("По загрузкам","By downloads")], ['newest', tr("Новые","New")], ['updated', tr("Обновлённые","Updated")]].map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
    <div class="tags" id="br-tags"></div>
    ${vanilla ? tr("<div class=\"note warn\">У сборки не выбран загрузчик, поэтому моды установить нельзя. Выбери Fabric, Quilt, Forge или NeoForge на вкладке «Настройки». Ресурспаки и шейдеры ставятся и так.</div>","<div class=\"note warn\">The instance does not have a mod loader selected, so mods cannot be installed. Select Fabric, Quilt, Forge or NeoForge from the Settings tab. Resource packs and shaders are installed the same way.</div>") : ''}
    <div class="pager" id="br-pg-top"></div><div class="results" id="br-results"></div><div class="pager" id="br-pg-bot"></div></div><div id="br-detail" hidden></div>`;
  if (it) api('content.installed', { key: it.key }).then(d => { B.installed = new Set(d.project_ids); drawHits(); }).catch(() => { });
  else api('meta.mc_versions', { snapshots: false }).then(d => { $('#br-mc').insertAdjacentHTML('beforeend', d.versions.slice(0, 60).map(v => `<option>${esc(v)}</option>`).join('')); }).catch(() => { });
  if(it && S.optimizeQuery){ $('#br-q').value=B.q=S.optimizeQuery; S.optimizeQuery=''; }
  drawTags();
  drawLimit();
  brSearch(true);
}
async function brSearch(reset) {
  const B = S.br; if (!B) return;
  const my = ++B.seq;
  if (reset) { B.page = 0; B.total = 0; }
  B.hits = [];
  B.loading = true; B.err = ''; drawHits();
  try {
    const d = await api(B.src + '.search', { query: B.q, type: B.type, mc: B.mc, loader: B.type === 'mod' || B.type === 'modpack' ? B.loader : '', sort: B.sort, offset: B.page * brLimit(B), limit: brLimit(B), tags: [...B.tags] });
    if (S.br !== B || my !== B.seq) return;
    B.hits = d.hits; B.total = d.total;
  } catch (e) { if (S.br !== B || my !== B.seq) return; B.err = e.message; }
  B.loading = false; if (S.br === B) drawHits(true);
}
/* страницы: у CurseForge больше 50 за раз не бывает */
const brLimit = B => B.src === 'curseforge' ? Math.min(B.limit, 50) : B.limit;
function pageList(cur, n) {
  const set = new Set([0, n - 1, cur - 1, cur, cur + 1]);
  if (cur < 3) { set.add(1); set.add(2); set.add(3); }
  if (cur > n - 4) { set.add(n - 2); set.add(n - 3); set.add(n - 4); }
  const out = []; let prev = -1;
  for (const i of [...set].filter(i => i >= 0 && i < n).sort((a, b) => a - b)) { if (i - prev > 1) out.push(null); out.push(i); prev = i; }
  return out;
}
function drawPager() {
  const B = S.br; if (!B) return;
  const n = Math.ceil(B.total / brLimit(B)), cur = B.page;
  const html = B.loading || B.err || n < 2 ? '' : `<button type="button" class="pg arrow" data-act="br-page" data-n="${cur - 1}" ${cur === 0 ? 'disabled' : ''}${tr(" aria-label=\"Предыдущая страница\">"," aria-label=\"Previous page\">")}${ic('back', 14)}</button>`
    + pageList(cur, n).map(i => i === null ? '<span class="pg gap">…</span>' : `<button type="button" class="pg ${i === cur ? 'on' : ''}" data-act="br-page" data-n="${i}" ${i === cur ? 'aria-current="page"' : ''}>${i + 1}</button>`).join('')
    + `<button type="button" class="pg arrow next" data-act="br-page" data-n="${cur + 1}" ${cur >= n - 1 ? 'disabled' : ''}${tr(" aria-label=\"Следующая страница\">"," aria-label=\"Next page\">")}${ic('back', 14)}</button>`;
  for (const id of ['#br-pg-top', '#br-pg-bot']) { const b = $(id); if (b) b.innerHTML = html; }
}
function drawHits(animate = false) {
  const B = S.br, box = $('#br-results');
  if (!B || !box) return;
  if (B.err) {
    const key = /ключ API CurseForge/.test(B.err);
    box.innerHTML = `<div class="empty"><h3>${key ? tr("CurseForge пока недоступен","CurseForge is not yet available") : tr("Не получилось загрузить каталог","Failed to load catalog")}</h3><p>${esc(B.err)}</p><div style="margin-top:14px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">${key ? `<button class="btn primary" data-act="nav" data-to="settings">${ic('sliders')}${tr(" Открыть настройки</button><button class=\"btn\" data-act=\"open-url\" data-url=\"https://console.curseforge.com/\">"," Open settings</button><button class=\"btn\" data-act=\"open-url\" data-url=\"https://console.curseforge.com/\">")}${ic('link', 14)}${tr(" Получить ключ</button>"," Get the key</button>")}` : ''}<button class="btn" data-act="br-retry">${ic('refresh')}${tr(" Повторить</button></div></div>"," Repeat</button></div></div>")}`; drawPager(); return; }
  if (!B.hits.length) { box.innerHTML = B.loading ? tr("<div class=\"empty\"><span class=\"spin\"></span><p style=\"margin-top:10px\">Ищу…</p></div>","<div class=\"empty\"><span class=\"spin\"></span><p style=\"margin-top:10px\">Searching…</p></div>") : tr("<div class=\"empty\"><h3>Ничего не найдено</h3><p>Попробуй другой запрос или сбрось фильтры.</p></div>","<div class=\"empty\"><h3>Nothing found</h3><p>Try another request or reset your filters.</p></div>"); drawPager(); return; }
  box.innerHTML = B.hits.map(h => {
    const done = B.installed.has(h.project_id), busy = B.busy.has(h.project_id);
    const label = B.type === 'modpack' ? tr("Создать сборку","Create instance") : B.ctx ? tr("Установить","Install") : tr("Установить…","Install…");
    const btn = h.blocked ? `<button class="btn" data-act="open-url" data-url="${esc(h.site_url)}${tr("\" title=\"Автор запретил установку из сторонних лаунчеров\">","\" title=\"The author has prohibited installation from third-party launchers\">")}${ic('link', 16)}${tr(" Скачать на сайте</button>"," Download on the website</button>")}` : busy ? tr("<button class=\"btn primary\" disabled><span class=\"spin\"></span> Ставлю…</button>","<button class=\"btn primary\" disabled><span class=\"spin\"></span> Installing…</button>")
      : done ? `<button class="btn" disabled>${ic('check', 16)}${tr(" Установлено</button>"," Installed</button>")}`
        : `<button class="btn primary" data-act="br-install" data-pid="${esc(h.project_id)}">${ic('download', 16)} ${label}</button>`;
    const open = ` data-act="br-open" data-pid="${esc(h.project_id)}"`;
    return `<article class="hit"${open}><div class="hit-icon link">${h.icon_url ? `<img src="${esc(h.icon_url)}" alt="" loading="lazy" data-seed="${esc(h.project_id)}">` : art(h.project_id)}</div>
      <div class="hit-main"><h3><a href="#" class="plink"${open}>${esc(h.title)}</a><span class="by">${esc(h.author)}</span></h3><p>${esc(h.description)}</p>
        <div class="chips">${h.categories.map(c => `<span class="chip">${esc(c)}</span>`).join('')}<button class="btn ghost sm site" data-act="open-url" data-url="${B.src === 'curseforge' ? esc(h.site_url) : 'https://modrinth.com/project/' + esc(h.project_id)}">${ic('link', 13)}${tr(" На сайте</button></div></div>\n      <div class=\"hit-side\">"," On the website</button></div></div>\n      <div class=\"hit-side\">")}${btn}<span class="dl">${ic('download', 13)} ${esc(fmtNum(h.downloads))}</span></div></article>`;
  }).join('');
  if (animate) box.querySelectorAll('.hit').forEach((el, i) => { el.style.setProperty('--i', Math.min(i, 14)); el.classList.add('stag'); });
  if (B.detail) drawDetail();
  drawPager();
}
async function installTo(key, h, type) {
  const B = S.br;
  B.busy.add(h.project_id); drawHits();
  try {
    const d = await api(B.src + '.install', { key, project_id: h.project_id, type, title: h.title, icon_url: h.icon_url, site_url: h.site_url || '' });
    const extra = d.installed.length - 1;
    toast(`${tr("Установлено: ","Installed: ")}${h.title}${extra > 0 ? `${tr(" и ещё "," and more ")}${extra} ${plural(extra, tr("зависимость","dependency"), tr("зависимости","dependencies"), tr("зависимостей","dependencies"))}` : ''}`, 'ok');
    if (B.ctx === key) B.installed.add(h.project_id);
    refresh().then(() => { const t = $('.tab .n'); const it = getItem(key); if (t && it) t.textContent = it.mods; });
  } catch (e) { toast(e.message, 'error'); } finally { B.busy.delete(h.project_id); drawHits(); }
}
function chooseInstance(h, type) {
  const list = locals();
  if (!list.length) { toast(tr("Сначала создай сборку, в которую поставить это.","First, create an instance to put this in."), 'error'); return; }
  const bad = i => type === 'mod' && (i.loader?.type || 'vanilla') === 'vanilla';
  const firstOk = list.findIndex(i => !bad(i));
  modal({
    title: `${tr("Установить «","Install \"")}${h.title}»`,
    body: `${firstOk < 0 ? tr("<div class=\"note warn\">Моды работают только с загрузчиком. Ни у одной сборки он не выбран — открой сборку, вкладка «Настройки».</div>","<div class=\"note warn\">Mods only work with the mod loader. It is not selected for any instance - open the instance, “Settings” tab.</div>") : ''}
      <div class="radio-list">${list.map((i, n) => `<label class="${bad(i) ? 'dis' : ''}"><input type="radio" name="inst" value="${esc(i.key)}" ${bad(i) ? 'disabled' : n === firstOk ? 'checked' : ''}><div style="flex:1"><b>${esc(i.name)}</b><div class="hint">Minecraft ${esc(i.mc_version)}, ${esc(i.loader_label)}${bad(i) ? tr(" — нужен загрузчик"," - need a mod loader") : ''}</div></div></label>`).join('')}</div>`,
    foot: `${tr("<button class=\"btn\" data-act=\"modal-close\">Отмена</button><button class=\"btn primary\" id=\"ch-ok\" ","<button class=\"btn\" data-act=\"modal-close\">Cancel</button><button class=\"btn primary\" id=\"ch-ok\" ")}${firstOk < 0 ? 'disabled' : ''}${tr(">Установить</button>",">Install</button>")}`,
    onMount: m => {
      $('#ch-ok', m).onclick = () => {
        const r = $('input[name=inst]:checked', m);
        if (!r) { toast(tr("Выбери сборку, в которую установить","Select the instance to install into"), 'error'); return; }
        closeModal(); installTo(r.value, h, type);
      };
    },
  });
}

/* ====================== скриншоты ====================== */
function shotURL(s) { return `api/shot?key=${enc(s.key)}&file=${enc(s.file)}`; }
function fmtDateTime(ts) { const d = new Date(ts * 1000); return d.toLocaleDateString(S.theme?.lang === 'en' ? 'en-US' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
function shotsHTML() {
  return `${tr("<div class=\"page\"><div class=\"page-head\"><div><h1>Скриншоты</h1><p class=\"sub\" id=\"shots-sub\">Все скриншоты из всех сборок</p></div>\n    <div class=\"head-actions\"><select id=\"shots-filter\" aria-label=\"Сборка\"><option value=\"\">Все сборки</option></select><button class=\"btn\" data-act=\"shots-reload\">","<div class=\"page\"><div class=\"page-head\"><div><h1>Screenshots</h1><p class=\"sub\" id=\"shots-sub\">All screenshots from all instances</p></div>\n    <div class=\"head-actions\"><select id=\"shots-filter\" aria-label=\"Instance\"><option value=\"\">All instances</option></select><button class=\"btn\" data-act=\"shots-reload\">")}${ic('refresh')}${tr(" Обновить</button></div></div><div id=\"shots-box\"></div></div>"," Update</button></div></div><div id=\"shots-box\"></div></div>")}`;
}
async function loadShots() {
  const my = S.shots = { list: null, filter: S.shots?.filter || '', err: '' };
  try { my.list = (await api('shots.list')).shots; } catch (e) { my.err = e.message; }
  drawShots();
}
function shotsVisible() { const L = S.shots.list || []; return S.shots.filter ? L.filter(s => s.key === S.shots.filter) : L; }
function drawShots() {
  const box = $('#shots-box'), T = S.shots;
  if (!box || !T) return;
  const sel = $('#shots-filter');
  if (T.list) {
    const names = new Map(); T.list.forEach(s => names.set(s.key, s.inst));
    sel.innerHTML = '<option value="">Все сборки</option>' + [...names].map(([k, n]) => `<option value="${esc(k)}" ${k === T.filter ? 'selected' : ''}>${esc(n)}</option>`).join('');
    if (T.filter && !names.has(T.filter)) T.filter = '';
  }
  if (T.err) { box.innerHTML = `${tr("<div class=\"empty\"><h3>Не получилось загрузить скриншоты</h3><p>","<div class=\"empty\"><h3>Failed to load screenshots</h3><p>")}${esc(T.err)}</p></div>`; return; }
  if (!T.list) { box.innerHTML = '<div class="empty"><span class="spin"></span></div>'; return; }
  const list = shotsVisible();
  $('#shots-sub').textContent = T.list.length ? `${list.length} ${plural(list.length, tr("скриншот","screenshot"), tr("скриншота","screenshot"), tr("скриншотов","screenshots"))}` : tr("Все скриншоты из всех сборок","All screenshots from all instances");
  if (!list.length) { box.innerHTML = `${tr("<div class=\"empty\"><h3>Пока нет скриншотов</h3><p>Нажми F2 в игре, и снимок появится здесь с названием сборки.</p></div>","<div class=\"empty\"><h3>No screenshots yet</h3><p>Press F2 in game and the snapshot will appear here with the name of the instance.</p></div>")}`; return; }
  box.innerHTML = `<div class="shots-grid">${list.map((s, i) => `<button class="shot" data-act="shot-open" data-i="${i}${tr("\" aria-label=\"Открыть скриншот\"><img src=\"","\" aria-label=\"Open screenshot\"><img src=\"")}${shotURL(s)}" alt="" loading="lazy"><span class="cap"><b>${esc(s.inst)}</b><small>${esc(fmtDateTime(s.mtime))}</small></span></button>`).join('')}</div>`;
}
function shotViewer(i) {
  const list = shotsVisible(); if (!list[i]) return;
  const s = list[i];
  const m = modal({
    title: s.inst, wide: true,
    body: `${tr("<div class=\"viewer\"><button class=\"btn sq nav\" data-act=\"shot-step\" data-d=\"-1\" aria-label=\"Предыдущий\" ","<div class=\"viewer\"><button class=\"btn sq nav\" data-act=\"shot-step\" data-d=\"-1\" aria-label=\"Previous\" ")}${i === 0 ? 'disabled' : ''}>${ic('back')}</button>
      <img src="${shotURL(s)}${tr("\" alt=\"\"><button class=\"btn sq nav fwd\" data-act=\"shot-step\" data-d=\"1\" aria-label=\"Следующий\" ","\" alt=\"\"><button class=\"btn sq nav fwd\" data-act=\"shot-step\" data-d=\"1\" aria-label=\"Next\" ")}${i === list.length - 1 ? 'disabled' : ''}>${ic('back')}</button></div>
      <p class="hint" style="margin-top:12px">${esc(s.file)} · ${esc(fmtDateTime(s.mtime))} · ${esc(fmtSize(s.size))}</p>`,
    foot: `<button class="btn danger" data-act="shot-del">${ic('trash', 16)}${tr("Удалить</button><span style=\"flex:1\"></span><button class=\"btn\" data-act=\"shot-copy\">","Delete</button><span style=\"flex:1\"></span><button class=\"btn\" data-act=\"shot-copy\">")}${ic('copy', 16)}${tr(" Копировать</button>\n      <button class=\"btn\" data-act=\"shot-save\">"," Copy</button>\n      <button class=\"btn\" data-act=\"shot-save\">")}${ic('download', 16)}${tr(" В «Изображения»</button><button class=\"btn\" data-act=\"open-sub\" data-key=\""," In \"Images\"</button><button class=\"btn\" data-act=\"open-sub\" data-key=\"")}${esc(s.key)}" data-sub="screenshots">${ic('folder', 16)}${tr(" Папка</button>"," Folder</button>")}`,
  });
  S.shotIdx = i;
  return m;
}

/* ====================== скины ====================== */
/* Minecraft skin viewer: orthographic cuboids with per-face UVs and outer layers. */
function skin3dFaces(slim, modern, withCape = false) {
  const faces = [], arm = slim ? 3 : 4;
  function cube(part, x0, y0, z0, width, height, depth, u, v, inflate, mirror) {
    const texture = part === 'cape' ? 'cape' : 'skin';
    const x1 = x0 + width + inflate, y1 = y0 + height + inflate, z1 = z0 + depth + inflate;
    x0 -= inflate; y0 -= inflate; z0 -= inflate;
    const p = (x,y,z) => [x,y,z];
    const specs = [
      ['front',[0,0,1],[p(x0,y0,z1),p(x1,y0,z1),p(x0,y1,z1)],[u+depth,v+depth,width,height]],
      ['back',[0,0,-1],[p(x1,y0,z0),p(x0,y0,z0),p(x1,y1,z0)],[u+depth+width+depth,v+depth,width,height]],
      ['right',[-1,0,0],[p(x0,y0,z0),p(x0,y0,z1),p(x0,y1,z0)],[u,v+depth,depth,height]],
      ['left',[1,0,0],[p(x1,y0,z1),p(x1,y0,z0),p(x1,y1,z1)],[u+depth+width,v+depth,depth,height]],
      ['top',[0,-1,0],[p(x0,y0,z0),p(x1,y0,z0),p(x0,y0,z1)],[u+depth,v,width,depth]],
      ['bottom',[0,1,0],[p(x0,y1,z1),p(x1,y1,z1),p(x0,y1,z0)],[u+depth+width,v,width,depth]],
    ];
    for (const [name,normal,points,uv0] of specs) {
      let uv=uv0;
      // A cape is rotated 180° relative to the skin: its outside is the first 10×16 face.
      if (texture === 'cape' && name === 'back') uv=specs[0][3];
      if (texture === 'cape' && name === 'front') uv=specs[1][3];
      if (texture === 'cape' && name === 'right') uv=specs[3][3];
      if (texture === 'cape' && name === 'left') uv=specs[2][3];
      if (mirror && name === 'right') uv=specs[3][3];
      if (mirror && name === 'left') uv=specs[2][3];
      faces.push({part,name,normal,points,uv,mirror:!!mirror,outer:inflate>0,texture});
    }
  }
  // X is screen-right, Y down, Z toward the viewer. Atlas positions use Minecraft's 64px layout.
  cube('head',-4,0,-4,8,8,8,0,0,0,false); cube('head',-4,0,-4,8,8,8,32,0,.5,false);
  cube('body',-4,8,-2,8,12,4,16,16,0,false);
  cube('rightArm',-4-arm,8,-2,arm,12,4,40,16,0,false);
  cube('leftArm',4,8,-2,arm,12,4,modern?32:40,modern?48:16,0,!modern);
  cube('rightLeg',-4,20,-2,4,12,4,0,16,0,false);
  cube('leftLeg',0,20,-2,4,12,4,modern?16:0,modern?48:16,0,!modern);
  if (modern) {
    cube('body',-4,8,-2,8,12,4,16,32,.25,false);
    cube('rightArm',-4-arm,8,-2,arm,12,4,40,32,.25,false);
    cube('leftArm',4,8,-2,arm,12,4,48,48,.25,false);
    cube('rightLeg',-4,20,-2,4,12,4,0,32,.25,false);
    cube('leftLeg',0,20,-2,4,12,4,0,48,.25,false);
  }
  if (withCape) cube('cape',-5,8,-3.15,10,16,1,0,0,0,false);
  return faces;
}
function skin3dRotate([x,y,z], yaw, pitch) {
  const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
  const xx=x*cy+z*sy, zz=-x*sy+z*cy;
  return [xx,y*cp-zz*sp,y*sp+zz*cp];
}
// Model-space joints. Clothing shares its parent's transform, and dragging
// rotates the entire posed model afterwards. Y grows down, Z points forward.
function skinIdlePose(seconds, slim) {
  const phase = seconds * Math.PI / 6;
  const breath = Math.sin(3 * phase);
  const lift = .12 * breath;
  const glance = Math.sin(phase);
  const look = -.32 * glance ** 5;
  function joint(cx, cy, cz, yaw, pitch, roll = 0) {
    const c = Math.cos(roll), s = Math.sin(roll);
    return ([x,y,z], normal = false) => {
      const p = normal ? 0 : 1;
      const [a,b,d] = skin3dRotate([x-p*cx, y-p*cy, z-p*cz], yaw, pitch);
      return [a*c-b*s+p*cx, a*s+b*c+p*(cy-lift), d+p*cz];
    };
  }
  function shoulder(side) {
    const swing = .105 * Math.sin(3 * phase - .65) + .035 * Math.sin(2 * phase);
    return joint(side * (slim ? 5.5 : 6), 9.5, 0, 0, side * swing, -side * (.075 + .047 * breath));
  }
  return {
    body: ([x,y,z], normal) => normal ? [x,y,z] : [x, y-(20-y)*lift/12, z],
    head: joint(0, 8, 0, look, .033 * breath + .09 * look, .07 * look),
    rightArm: shoulder(-1),
    leftArm: shoulder(1),
    cape: joint(0, 8, -2.65, 0, -.16 - .07 * Math.sin(3 * phase - 1) - .025 * Math.sin(5 * phase)),
  };
}

function skinMotion(seconds, slim, mode) {
  if(!mode || mode==='idle')return skinIdlePose(seconds,slim);
  const run=mode==='run', stride=run||mode==='walk';
  const t=seconds*(run?10:5.8), swing=stride?Math.sin(t)*(run ? .92:.56):0;
  const jump=mode==='jump'?Math.max(0,Math.sin(seconds*4)):0;
  const crouch=mode==='crouch' ? .5-.5*Math.cos(seconds*3):0;
  const lean=.46*crouch+(run ? .13:0);
  const rise=jump*3.1+(stride?Math.abs(Math.sin(t))*(run ? .85:.34):0);
  const hipY=32-12*Math.cos(.42*crouch), hipZ=-12*Math.sin(.42*crouch);
  function pivot(y,z,angle,cx=0,roll=0) {
    const c=Math.cos(roll),s=Math.sin(roll);
    return ([x0,y0,z0],normal)=>{
      const p=normal?0:1;
      const [x1,y1,z1]=skin3dRotate([x0-p*cx,y0-y*p,z0-z*p],0,angle);
      return [x1*c-y1*s+cx*p,x1*s+y1*c+y*p,z1+z*p];
    };
  }
  const bend=pivot(20,0,-lean);
  const upper=local=>(point,n)=>{
    const [x,y,z]=bend(local?local(point,n):point,n);
    return n?[x,y,z]:[x,y+hipY-20,z+hipZ];
  };
  const leg=side=>(point,n)=>{
    const [x,y,z]=pivot(20,0,.42*crouch+side*(swing+.28*jump))(point,n);
    return n?[x,y,z]:[x,y+hipY-20,z+hipZ];
  };
  function arm(side){
    const waving=mode==='wave'&&side===-1;
    const angle=waving?2.54:-side*swing+.45*jump+.2*crouch;
    const roll=waving?-.22+.27*Math.sin(7*seconds):-side*(.08+.36*jump);
    return upper(pivot(9.5,0,angle,side*(slim?5.5:6),roll));
  }
  const capeAngle=-.17-.45*Math.abs(swing)-.28*jump-.035*Math.sin(t-.8);
  return {body:upper(),head:upper(pivot(8,0,lean+.035*Math.sin(t))),rightArm:arm(-1),leftArm:arm(1),
    rightLeg:leg(-1),leftLeg:leg(1),cape:upper(pivot(8,-2.65,capeAngle)),
    rise,scale:mode==='jump' ? .82:mode==='wave' ? .85:run ? .91:.96};
}
function skinMotionPicker(cv){
  const host=cv.parentElement;
  if(!host)return;
  host.classList.add('atl-dancer');
  host.insertAdjacentHTML('beforeend',`<select class="atl-motion" aria-label="${tr('Движение скина','Skin animation')}">${
    [['idle','В покое','Idle'],['walk','Ходьба','Walk'],['run','Бег','Run'],['jump','Прыжок','Jump'],['crouch','Приседание','Crouch'],['wave','Приветствие','Wave'],['still','Без движения','Still']]
    .map(([k,ru,en])=>`<option value="${k}">${tr(ru,en)}</option>`).join('')
  }</select>`);
  const sel=host.querySelector('.atl-motion');
  sel.value=window.atlSkinMode||'idle';
  cv._motion=sel.value;
  sel.onchange=()=>{cv._motion=window.atlSkinMode=sel.value;};
}
// Cache decoded texture pixels; all textures come from the local launcher server.
const skin3dPixelCache = new WeakMap();
function skin3dPixels(img) {
  if (skin3dPixelCache.has(img)) return skin3dPixelCache.get(img);
  const c=document.createElement('canvas'); c.width=img.naturalWidth; c.height=img.naturalHeight;
  const g=c.getContext('2d'); g.drawImage(img,0,0);
  const pixels=g.getImageData(0,0,c.width,c.height);
  skin3dPixelCache.set(img,pixels); return pixels;
}
// Render visible faces with a per-pixel depth buffer so transparent outer layers
// cannot be hidden behind another face when the model is turned around.
function skin3dRaster(projected, skin, cape, width, height, k, output, depth) {
  depth.fill(-Infinity);
  const pixel=output.data;
  const ordered=projected.slice().sort((a,b)=>a.depth-b.depth);
  function paint(f) {
    const texture=f.texture==='cape'?cape:skin; if(!texture)return;
    const [a,b,c]=f.points, ax=(b[0]-a[0])*k, ay=(b[1]-a[1])*k, bx=(c[0]-a[0])*k, by=(c[1]-a[1])*k;
    const det=ax*by-ay*bx; if(Math.abs(det)<.00001)return;
    const ox=width/2+a[0]*k, oy=height/2+a[1]*k;
    const xs=[ox,ox+ax,ox+bx,ox+ax+bx], ys=[oy,oy+ay,oy+by,oy+ay+by];
    const minX=Math.max(0,Math.floor(Math.min(...xs))),maxX=Math.min(width-1,Math.ceil(Math.max(...xs)));
    const minY=Math.max(0,Math.floor(Math.min(...ys))),maxY=Math.min(height-1,Math.ceil(Math.max(...ys)));
    const [tx,ty,tw,th]=f.uv;
    const scaleX=f.texture==='cape'?texture.width/64:1,scaleY=f.texture==='cape'?texture.height/32:1,faceWidth=Math.ceil(tw*scaleX);
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++) {
      const dx=x+.5-ox,dy=y+.5-oy, u=(dx*by-dy*bx)/det,v=(ax*dy-ay*dx)/det;
      if(u<0||u>=1||v<0||v>=1)continue;
      const z=a[2]+(b[2]-a[2])*u+(c[2]-a[2])*v, idx=y*width+x;
      if(z<=depth[idx]+.00001)continue;
      const col=Math.floor(u*tw*scaleX);
      const sx=Math.floor(tx*scaleX)+(f.mirror?faceWidth-1-col:col),sy=Math.floor((ty+v*th)*scaleY);
      if(sx<0||sy<0||sx>=texture.width||sy>=texture.height)continue;
      const si=(sy*texture.width+sx)*4, alpha=texture.data[si+3];if(!alpha)continue;
      const di=idx*4,sa=alpha/255,da=pixel[di+3]/255,out=sa+da*(1-sa);
      for(let ch=0;ch<3;ch++)pixel[di+ch]=(texture.data[si+ch]*sa+pixel[di+ch]*da*(1-sa))/out;
      pixel[di+3]=out*255;depth[idx]=z;
    }
  }
  // First render solid skin and cape, then transparent outer clothing.
  ordered.filter(f=>!f.outer).forEach(paint);
  ordered.filter(f=>f.outer).forEach(paint);
}
function drawSkin(canvas, img, slim, k) {
  const width=24*k,height=36*k;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const yaw=canvas._skinYaw??.38,pitch=canvas._skinPitch??-.12;
  const pose=canvas._skinTime == null ? null : skinMotion(canvas._skinTime,slim,canvas._motion);
  const modern=img.naturalHeight>=64, withCape=!!canvas._capeImage;
  let mesh=canvas._skinMesh;
  if (!mesh || mesh.slim!==slim || mesh.modern!==modern || mesh.withCape!==withCape) {
    mesh={slim,modern,withCape,faces:skin3dFaces(slim,modern,withCape)};
    if (pose) canvas._skinMesh=mesh;
  }
  const faces=mesh.faces.map(face=>{
    const move=pose?.[face.part];
    const normal=skin3dRotate(move ? move(face.normal,true) : face.normal,yaw,pitch);
    const points=face.points.map(point=>{
      const [x,y,z]=move ? move(point) : point;
      const scale=pose?.scale??1;
      return skin3dRotate([x*scale,(y-16-(pose?.rise||0))*scale,z*scale],yaw,pitch);
    });
    return {...face,normal,points,depth:(points[1][2]+points[2][2])/2};
  }).filter(face=>face.outer || face.normal[2]>.0001);
  let buffers=canvas._skinBuffers;
  if (!buffers || buffers.width!==width || buffers.height!==height) {
    buffers={width,height,output:ctx.createImageData(width,height),depth:new Float32Array(width*height)};
    if (pose) canvas._skinBuffers=buffers;
  } else buffers.output.data.fill(0);
  const {output,depth}=buffers;
  skin3dRaster(faces,skin3dPixels(img),canvas._capeImage?skin3dPixels(canvas._capeImage):null,width,height,k,output,depth);
  ctx.putImageData(output,0,0);
}
function animateSkin(cv, redraw) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let last = null, elapsed = 0;
  if (!reduced.matches) cv._skinTime = 0;
  function frame(now) {
    if (!cv.isConnected) return;
    requestAnimationFrame(frame);
    if (reduced.matches || cv._motion==='still') {
      if (cv._skinTime != null) { cv._skinTime = null; redraw(); }
      last = null;
      return;
    }
    if (!cv._skinImage || cv._skinDrag || document.hidden) { last = null; return; }
    if (last !== null && now - last < 1000 / 30 - .5) return;
    const bounds = cv.getBoundingClientRect();
    if (!bounds.height || bounds.bottom <= 0 || bounds.top >= innerHeight ||
        (cv.dataset.idle === 'profile' && document.querySelector('#modal-root .backdrop'))) {
      last = null;
      return;
    }
    if (last !== null) elapsed += Math.min(now - last, 100);
    last = now;
    cv._skinTime = elapsed / 1000;
    redraw();
  }
  requestAnimationFrame(frame);
}
const capeImageCache = new Map();
function loadCapeImage(src) {
  if(capeImageCache.has(src))return capeImageCache.get(src);
  const task=new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Cape unavailable'));img.src=src;});
  capeImageCache.set(src,task);task.catch(()=>{if(capeImageCache.get(src)===task)capeImageCache.delete(src)});return task;
}
function hydrateSkins(root = document) {
  $$('canvas[data-skin]', root).forEach(cv => {
    if (!cv._skinControls) {
      cv._skinControls=true; cv.tabIndex=0;
      cv.title=tr('Перетащи, чтобы повернуть модель', 'Drag to rotate the model');
      const redraw=()=>{ if (cv._skinImage) drawSkin(cv,cv._skinImage,cv.dataset.variant==='slim',+cv.dataset.k||6); };
      if (cv.dataset.idle) {skinMotionPicker(cv);animateSkin(cv, redraw);}
      cv.addEventListener('pointerdown', e=>{ if(e.button!==0) return; e.stopPropagation(); cv._skinDrag={id:e.pointerId,x:e.clientX,y:e.clientY}; cv.setPointerCapture(e.pointerId); cv.classList.add('rotating'); });
      cv.addEventListener('pointermove', e=>{ const p=cv._skinDrag; if(!p||p.id!==e.pointerId) return; cv._skinYaw=(cv._skinYaw??.38)+(e.clientX-p.x)*.012; cv._skinPitch=Math.max(-.8,Math.min(.8,(cv._skinPitch??-.12)-(e.clientY-p.y)*.01)); p.x=e.clientX;p.y=e.clientY; redraw(); });
      const end=e=>{ if(cv._skinDrag?.id===e.pointerId){cv._skinDrag=null;cv.classList.remove('rotating');} };
      cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);cv.addEventListener('lostpointercapture',end);
      cv.addEventListener('keydown',e=>{ if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation(); if(e.key==='ArrowLeft')cv._skinYaw=(cv._skinYaw??.38)-.15;if(e.key==='ArrowRight')cv._skinYaw=(cv._skinYaw??.38)+.15;if(e.key==='ArrowUp')cv._skinPitch=Math.min(.8,(cv._skinPitch??-.12)+.1);if(e.key==='ArrowDown')cv._skinPitch=Math.max(-.8,(cv._skinPitch??-.12)-.1);redraw(); });
    }
    const capeSrc=cv.dataset.cape||'';
    if(cv._capeSrc!==capeSrc){
      cv._capeSrc=capeSrc;cv._capeImage=null;
      if(capeSrc)loadCapeImage(capeSrc).then(img=>{if(cv._capeSrc!==capeSrc)return;cv._capeImage=img;if(cv._skinImage)drawSkin(cv,cv._skinImage,cv.dataset.variant==='slim',+cv.dataset.k||6);}).catch(()=>{});
    }
    if (cv.dataset.done === cv.dataset.skin) return;
    cv.dataset.done = cv.dataset.skin;
    const img = new Image(), src=cv.dataset.skin;
    img.onload = () => { if(cv.dataset.skin!==src)return; cv._skinImage=img;cv.classList.remove('bad');drawSkin(cv,img,cv.dataset.variant==='slim',+cv.dataset.k||6); };
    img.onerror = () => { if(cv.dataset.skin===src)cv.classList.add('bad'); };
    img.src=src;
  });
}

function skinAcc() {
  const active = S.st.accounts.find(a => a.uuid === S.st.selected) || S.st.accounts[0];
  if (active?.type === 'ely') return null;
  const ms = S.st.accounts.filter(a => a.type === 'ms');
  return ms.find(a => a.uuid === S.sk?.uuid) || ms.find(a => a.uuid === S.st.selected) || ms[0] || null;
}
function capeTextureUrl(cape) {
  const match=/^https?:\/\/textures\.minecraft\.net\/texture\/([a-f0-9]{32,128})$/i.exec(cape?.url||'');
  return match ? 'api/capetexture?hash='+enc(match[1]) : '';
}
function skinsHTML() {
  return `<div class="page"><div class="page-head"><div><h1>${tr('Скины', 'Skins')}</h1><p class="sub">${tr('Скины и плащи Minecraft · Перетащи модель, чтобы повернуть', 'Minecraft skins and capes · Drag a model to rotate')}</p></div><div class="head-actions"><button class="btn" data-act="skin-lookup">${ic('search', 16)} ${tr('Найти по нику', 'Find by username')}</button><button class="btn primary" data-act="skin-upload">${ic('plus', 16)} ${tr('Загрузить скин', 'Upload skin')}</button><input id="skin-file" type="file" accept="image/png,.png" hidden></div></div><div id="skins-box"><div class="empty"><span class="spin"></span></div></div></div>`;
}
async function loadSkins(full = true) {
  const prev = S.sk || {}, acc = skinAcc();
  const refreshProfile = full || prev.loading || (!!acc && prev.uuid !== acc.uuid);
  const K = S.sk = { uuid: acc?.uuid, list: prev.list || null, profile: refreshProfile ? null : prev.profile, err: '', listErr: '', loading: !!acc && refreshProfile, busy: false };
  drawSkins();
  const jobs = [api('skins.list').then(d => { K.list = d.skins || []; }).catch(e => { K.listErr = e.message; })];
  if (acc && refreshProfile) jobs.push(api('skins.profile', { uuid: acc.uuid }).then(p => { K.profile = p; }).catch(e => { K.err = e.message; }));
  await Promise.all(jobs);
  if (S.sk !== K) return;
  K.loading = false; drawSkins();
}
function skinCard(s) {
  const cape=capeTextureUrl(S.sk?.profile?.capes?.find(c=>c.active));
  return `<article class="skin"><div class="skin-view"><canvas data-cape="${esc(cape)}" data-skin="api/skinimg?id=${esc(s.id)}" data-variant="${s.variant}${tr("\" data-k=\"5\" aria-label=\"Скин ","\" data-k=\"5\" aria-label=\"Skin ")}${esc(s.name)}"></canvas></div>
    <div class="skin-info"><b title="${esc(s.name)}">${esc(s.name)}</b><span class="chip">${s.variant === 'slim' ? tr("Тонкие руки","Slim arms") : tr("Обычные руки","Classic arms")}</span></div>
    <div class="skin-btns"><button class="btn primary sm" data-act="skin-apply" data-id="${esc(s.id)}" ${S.sk.busy ? 'disabled' : ''}${tr(">Надеть</button><button class=\"btn sm sq\" data-act=\"skin-edit\" data-id=\"",">Put on</button><button class=\"btn sm sq\" data-act=\"skin-edit\" data-id=\"")}${esc(s.id)}${tr("\" title=\"Изменить\">","\" title=\"Change\">")}${ic('sliders', 15)}</button></div></article>`;
}
function drawSkins() {
  const box = $('#skins-box'), K = S.sk;
  if (!box || !K) return;
  const accs = S.st.accounts, ms = accs.filter(a => a.type === 'ms'), acc = skinAcc();
  let top;
  if (!acc) {
    const ely = accs.some(a => a.type === 'ely');
    top = ely ? `<div class="panel noacc"><h2 class="sec">Ely.by</h2>
      <p>${tr('Управляй скином на сайте Ely.by. Чтобы изменить скин или плащ Microsoft, переключи аккаунт в меню слева.','Manage this skin on Ely.by. To edit a Microsoft skin or cape, switch accounts using the menu on the left.')}</p>
      <button style="margin-top:14px" class="btn" data-act="open-url" data-url="https://ely.by/skins">${ic('link',15)} ${tr('Скины Ely.by','Ely.by skins')}</button></div>` :
      `<div class="panel noacc"><h2 class="sec">${tr('Войди для управления скином','Sign in to manage your skin')}</h2>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" data-act="ms-login">Microsoft</button><button class="btn" data-act="ely-login">Ely.by</button></div></div>`;
  } else {
    const P = K.profile;
    const activeCape=P?.capes?.find(c=>c.active);
    const capes = P?.capes?.length ? `<div class="capes"><span class="hint">${tr('Плащ','Cape')}</span><div class="cape-grid"><button type="button" class="cape-option ${activeCape?'':'on'}" data-act="cape-set" data-id="" aria-pressed="${!activeCape}" ${K.busy?'disabled':''}><span class="cape-none">×</span><span>${tr('Нет','None')}</span></button>${P.capes.map(c=>{const src=capeTextureUrl(c);return `<button type="button" class="cape-option ${c.active?'on':''}" data-act="cape-set" data-id="${esc(c.id)}" title="${esc(c.alias)}" aria-label="${esc(c.alias)}" aria-pressed="${!!c.active}" ${K.busy?'disabled':''}>${src?`<span class="cape-thumb" style="background-image:url(&quot;${esc(src)}&quot;)"></span>`:'<span class="cape-none">?</span>'}<span class="cape-name">${esc(c.alias)}</span></button>`}).join('')}</div></div>` : '';

    top = `<div class="panel current"><div class="cur-view">${P ? `<canvas data-idle="profile" data-cape="${esc(capeTextureUrl(activeCape))}" data-skin="api/skinurl?uuid=${enc(acc.uuid)}&t=${P.skin_url ? enc(P.skin_url.slice(-12)) : 'x'}" data-variant="${P.variant}${tr("\" data-k=\"9\" aria-label=\"Текущий скин\"></canvas>","\" data-k=\"9\" aria-label=\"Current skin\"></canvas>")}` : (K.loading ? '<span class="spin"></span>' : '')}</div>
      <div class="cur-info"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h2>${esc(acc.name)}</h2>${ms.length > 1 ? `${tr("<select id=\"skin-acc\" aria-label=\"Аккаунт\">","<select id=\"skin-acc\" aria-label=\"Account\">")}${ms.map(a => `<option value="${esc(a.uuid)}" ${a.uuid === acc.uuid ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>` : ''}</div>
        <p class="hint">${K.loading ? tr("Загружаю профиль…","Loading profile...") : P ? (P.skin_url ? `${tr("Сейчас надет скин с ","Currently wearing skin with ")}${P.variant === 'slim' ? tr("тонкими","slim") : tr("обычными","classic")}${tr(" руками"," arms")}` : tr("Сейчас надет стандартный скин","Currently wearing the standard skin")) : ''}</p>
        ${K.err ? `<div class="note warn" style="margin-top:12px">${esc(K.err)}</div>` : ''}${capes}
        ${P ? `<div class="cur-btns"><button class="btn" data-act="skin-save-current" ${P.skin_url ? '' : 'disabled'}>${ic('download', 16)}${tr(" Сохранить в библиотеку</button><button class=\"btn\" data-act=\"skin-reset\" "," Save to library</button><button class=\"btn\" data-act=\"skin-reset\" ")}${P.skin_url ? '' : 'disabled'}${tr(">Сбросить на стандартный</button></div>",">Reset to standard</button></div>")}` : K.err ? `<div class="cur-btns"><button class="btn" data-act="skins-reload">${ic('refresh', 16)}${tr(" Повторить</button></div>"," Repeat</button></div>")}` : ''}</div></div>`;
  }
  const lib = K.listErr ? `<div class="note warn">${esc(K.listErr)} <button class="btn sm" data-act="skins-reload">${tr('Повторить', 'Retry')}</button></div>` : K.list ? (K.list.length ? `<div class="skin-grid">${K.list.map(skinCard).join('')}</div>`
    : `${tr("<div class=\"empty\" style=\"padding:34px 10px\"><h3>Библиотека пуста</h3><p>Загрузи свой .png (64×64), возьми скин любого игрока по нику или сохрани текущий.</p></div>","<div class=\"empty\" style=\"padding:34px 10px\"><h3>The library is empty</h3><p>Upload your .png (64×64), take the skin of any player by nickname or save the current one.</p></div>")}`) : '<div class="empty"><span class="spin"></span></div>';
  box.innerHTML = `${top}${tr("<h2 class=\"sec\" style=\"margin:26px 0 12px\">Моя библиотека</h2>","<h2 class=\"sec\" style=\"margin:26px 0 12px\">My library</h2>")}${lib}${ms.length ? '' : tr("<p class=\"hint\" style=\"margin-top:12px\">Библиотеку можно пополнять и без входа: скины сохранятся и пригодятся позже.</p>","<p class=\"hint\" style=\"margin-top:12px\">You can add to your library without logging in: the skins will be saved and will be useful later.</p>")}`;
  hydrateSkins(box);
}
function skinEdit(id) {
  const s = (S.sk.list || []).find(x => x.id === id); if (!s) return;
  const cape=capeTextureUrl(S.sk?.profile?.capes?.find(c=>c.active));
  modal({
    title: tr("Скин","Skin"),
    body: `<div style="display:flex;gap:20px;align-items:flex-start"><div class="skin-view big"><canvas data-idle="editor" data-cape="${esc(cape)}" data-skin="api/skinimg?id=${esc(s.id)}" data-variant="${s.variant}${tr("\" data-k=\"8\"></canvas></div><div style=\"flex:1\">\n      <label class=\"fld\"><span>Название</span><input type=\"text\" id=\"sk-name\" value=\"","\" data-k=\"8\"></canvas></div><div style=\"flex:1\">\n      <label class=\"fld\"><span>Name</span><input type=\"text\" id=\"sk-name\" value=\"")}${esc(s.name)}${tr("\" maxlength=\"40\"></label>\n      <div class=\"fld\"><span>Руки</span><div class=\"seg\" id=\"sk-var\"><button data-v=\"classic\" class=\"","\" maxlength=\"40\"></label>\n      <div class=\"fld\"><span>Hands</span><div class=\"seg\" id=\"sk-var\"><button data-v=\"classic\" class=\"")}${s.variant === 'classic' ? 'on' : ''}${tr("\">Обычные (Steve)</button><button data-v=\"slim\" class=\"","\">Regular (Steve)</button><button data-v=\"slim\" class=\"")}${s.variant === 'slim' ? 'on' : ''}${tr("\">Тонкие (Alex)</button></div>\n      <small>Если у скина руки выглядят обрезанными или с чёрной полосой, переключи этот вариант.</small></div></div></div>","\">Thin (Alex)</button></div>\n      <small>If a skin's arms look cropped or have a black stripe, switch this option.</small></div></div></div>")}`,
    foot: `<button class="btn danger" id="sk-del">${ic('trash', 16)}${tr("Удалить</button><span style=\"flex:1\"></span><button class=\"btn\" data-act=\"modal-close\">Отмена</button><button class=\"btn primary\" id=\"sk-ok\">Сохранить</button>","Delete</button><span style=\"flex:1\"></span><button class=\"btn\" data-act=\"modal-close\">Cancel</button><button class=\"btn primary\" id=\"sk-ok\">Save</button>")}`,
    onMount: m => {
      hydrateSkins(m);
      let v = s.variant;
      $$('#sk-var button', m).forEach(b => b.onclick = () => { v = b.dataset.v; $$('#sk-var button', m).forEach(x => x.classList.toggle('on', x === b)); const cv = $('canvas', m); cv.dataset.variant = v; cv.dataset.done = ''; hydrateSkins(m); });
      $('#sk-ok', m).onclick = async () => { try { await api('skins.update', { id, name: $('#sk-name', m).value, variant: v }); closeModal(); await loadSkins(false); } catch (e) { toast(e.message, 'error'); } };
      $('#sk-del', m).onclick = async () => { try { await api('skins.delete', { id }); closeModal(); toast(tr("Скин удалён из библиотеки","Skin removed from library"), 'ok'); await loadSkins(false); } catch (e) { toast(e.message, 'error'); } };
    },
  });
}
function skinLookup() {
  modal({
    title: tr("Скин игрока","Player skin"), body: `${tr("<label class=\"fld\"><span>Ник игрока Minecraft</span><input type=\"text\" id=\"sk-nick\" placeholder=\"Например, Notch\" maxlength=\"16\" autocomplete=\"off\"><small>Скин добавится в твою библиотеку, потом его можно надеть.</small></label>","<label class=\"fld\"><span>Minecraft player nickname</span><input type=\"text\" id=\"sk-nick\" placeholder=\"For example, Notch\" maxlength=\"16\" autocomplete=\"off\"><small>The skin will be added to your library, then you can equip it.</small></label>")}`,
    foot: `${tr("<button class=\"btn\" data-act=\"modal-close\">Отмена</button><button class=\"btn primary\" id=\"sk-go\">Найти</button>","<button class=\"btn\" data-act=\"modal-close\">Cancel</button><button class=\"btn primary\" id=\"sk-go\">Find</button>")}`,
    onMount: m => {
      const go = async () => { const b = $('#sk-go', m); b.disabled = true; try { await api('skins.lookup', { nick: $('#sk-nick', m).value }); closeModal(); toast(tr("Скин добавлен в библиотеку","Skin added to library"), 'ok'); await loadSkins(false); } catch (e) { toast(e.message, 'error'); b.disabled = false; } };
      $('#sk-go', m).onclick = go; $('#sk-nick', m).onkeydown = e => { if (e.key === 'Enter') go(); };
    },
  });
}
async function skinRun(fn, okText) {
  const K = S.sk; if (K.busy) return; K.busy = true; K.err = ''; drawSkins();
  try { const p = await fn(); if (p) { const oldSkin = K.profile?.skin_url; K.profile = p; K.uuid = skinAcc()?.uuid; if (K.uuid && oldSkin !== p.skin_url) { invalidateAvatar(K.uuid); renderRail(route()); } } toast(okText, 'ok'); }
  catch (e) { K.err = e.message; toast(e.message, 'error'); }
  K.busy = false; drawSkins();
}

/* ====================== новости (журнал изменений из релизов GitHub) ====================== */
const newsTop = () => S.news && S.news.list && S.news.list[0] ? S.news.list[0].version : '';
const newsUnread = () => { const v = newsTop(); return !!v && v !== (S.theme || {}).news_seen; };
function markNewsSeen() {
  const v = newsTop();
  if (v && v !== (S.theme || {}).news_seen) { setTheme({ ...(S.theme || {}), news_seen: v }); renderRail(route()); }
}
async function loadNews(force) {
  const N = S.news = S.news || { list: null, err: '', loading: false };
  if (N.loading || (N.list && !force)) { if (route().name === 'news') { drawNews(); markNewsSeen(); } return; }
  N.loading = true; N.err = '';
  if (route().name === 'news') drawNews();
  try { N.list = (await api('app.news')).news || []; } catch (e) { N.err = e.message; }
  N.loading = false;
  if (route().name === 'news') { drawNews(); markNewsSeen(); } else renderRail(route());
}
function newsDate(d) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); if (!m) return ''; return `${+m[3]} ${[tr("января","January"), tr("февраля","February"), tr("марта","March"), tr("апреля","April"), tr("мая","May"), tr("июня","June"), tr("июля","July"), tr("августа","August"), tr("сентября","September"), tr("октября","October"), tr("ноября","November"), tr("декабря","December")][+m[2] - 1]} ${m[1]}`; }
function newsHTML() { return `${tr("<div class=\"page\"><div class=\"page-head\"><div><h1>Новости</h1><p class=\"sub\">Что нового в ATL Launcher: изменения в каждой версии</p></div><div class=\"head-actions\"><button class=\"btn\" data-act=\"news-reload\">","<div class=\"page\"><div class=\"page-head\"><div><h1>News</h1><p class=\"sub\">What's new in ATL Launcher: changes in each version</p></div><div class=\"head-actions\"><button class=\"btn\" data-act=\"news-reload\">")}${ic('refresh', 15)}${tr(" Обновить</button></div></div><article class=\"panel\" style=\"border:2px solid var(--accent);padding:24px;margin:20px 0\"><h2 class=\"sec\" style=\"font-size:24px\">"," Update</button></div></div><article class=\"panel\" style=\"border:2px solid var(--accent);padding:24px;margin:20px 0\"><h2 class=\"sec\" style=\"font-size:24px\">")}${tr("Вход через Microsoft доступен","Microsoft sign-in is available")}</h2><p style="font-size:18px;line-height:1.6">${tr("Mojang одобрили приложение ATL Launcher. Войди через Microsoft, чтобы запускать Minecraft. Твои сохранённые сборки и миры останутся на месте.","Mojang has approved ATL Launcher. Sign in with Microsoft to play Minecraft. Your saved instances and worlds remain available.")}</p></article><div id="news-list"></div></div>`; }
function drawNews() {
  const box = $('#news-list'), N = S.news; if (!box || !N) return;
  if (N.loading && !N.list) { box.innerHTML = tr("<div class=\"empty\"><span class=\"spin\"></span><p style=\"margin-top:12px\">Загружаю новости…</p></div>","<div class=\"empty\"><span class=\"spin\"></span><p style=\"margin-top:12px\">Loading news...</p></div>"); return; }
  if (N.err && !N.list) { box.innerHTML = `${tr("<div class=\"empty\"><h3>Не удалось загрузить новости</h3><p>","<div class=\"empty\"><h3>Failed to load news</h3><p>")}${esc(N.err)}</p></div>`; return; }
  if (!N.list || !N.list.length) { box.innerHTML = tr("<div class=\"empty\"><h3>Пока ничего нет</h3><p>Здесь будут появляться описания обновлений.</p></div>","<div class=\"empty\"><h3>There's nothing yet</h3><p>Update descriptions will appear here.</p></div>"); return; }
  const cur = S.st.version;
  box.innerHTML = N.list.map((n, i) => {
    const lines = String(n.body || '').split('\n'), fi = lines.findIndex(l => l.trim()), isFix = fi >= 0 && /^\s*hotfix\b/i.test(lines[fi]);
    if (isFix) lines[fi] = lines[fi].replace(/^\s*hotfix\s*[:\-–—]?\s*/i, '');
    const fixTag = isFix ? '<span class="news-tag fix">Hotfix</span> ' : '';
    const tag = fixTag + (n.version === cur ? tr("<span class=\"news-tag cur\">У тебя эта версия</span>","<span class=\"news-tag cur\">You have this version</span>") : i === 0 && newerVer(n.version, cur) ? tr("<span class=\"news-tag new\">Новая</span>","<span class=\"news-tag new\">New</span>") : '');
    return `<article class="panel news-item"><h2 class="sec">ATL Launcher ${esc(n.version)} ${tag}</h2>${n.date ? `<p class="news-date">${esc(newsDate(n.date))}</p>` : ''}<div class="md">${mdHtml(lines.join('\n')) || tr("<p class=\"hint\">Описания нет.</p>","<p class=\"hint\">No description.</p>")}</div>${n.url ? `<p style="margin-top:12px"><button class="btn ghost sm" data-act="open-link" data-url="${esc(n.url)}">${ic('link', 13)}${tr(" Открыть на GitHub</button></p>"," Open on GitHub</button></p>")}` : ''}</article>`;
  }).join('');
}
const newerVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };

/* ====================== настройки приложения ====================== */
/* ====================== тема оформления ====================== */
const THEMES = {
  slate: { name: 'Сланец', accent: '#9b7cff', play: '#ffcf5a', bg: '#0f1117' },
  ocean: { name: 'Океан', accent: '#38bdf8', play: '#fbbf24', bg: '#0b141c' },
  forest: { name: 'Лес', accent: '#4ade80', play: '#f59e0b', bg: '#0e1511' },
  sunset: { name: 'Закат', accent: '#fb7185', play: '#fdba74', bg: '#1a1014' },
  sakura: { name: 'Сакура', accent: '#f472b6', play: '#fde047', bg: '#171018' },
  graphite: { name: 'Графит', accent: '#d4d4d8', play: '#facc15', bg: '#121212' },
  light: { name: 'Светлая', accent: '#6d4aff', play: '#f59e0b', bg: '#f4f5fa', text: '#1b1e2b' },
};
/* Стили меняют не только цвета, но и шрифты, рамки, объём и украшения. Сами стили описаны в app.css: html[data-style="..."] */
const STYLES = {
  '': { name: 'Стандартный', emoji: '🟣', bg: '#0f1117', accent: '#9b7cff', play: '#ffcf5a', desc: 'Современный тёмный вид ATL Launcher' },
  xp: { name: 'Windows XP', emoji: '🪟', bg: '#ece9d8', accent: '#245edb', play: '#3c9f2d', desc: 'Синие заголовки, бежевые окна, зелёная кнопка «Пуск»' },
  win98: { name: 'Windows 98', emoji: '💾', bg: '#008080', accent: '#000080', play: '#c0c0c0', desc: 'Серые объёмные кнопки, бирюзовый рабочий стол' },
  terminal: { name: 'Терминал', emoji: '🖥️', bg: '#020a04', accent: '#33ff66', play: '#ffb000', desc: 'Зелёные буквы на чёрном, строки развёртки как у старого монитора' },
  minecraft: { name: 'Майнкрафт', emoji: '⛏️', bg: '#3b2a1a', accent: '#5d9b3a', play: '#3c8527', desc: 'Каменные кнопки, блок земли с травой' },
  aero: { name: 'Aero', emoji: '🫧', bg: '#7ab6e8', accent: '#1e90ff', play: '#3cb043', desc: 'Стеклянные панели с размытием, голубое небо' },
  gameboy: { name: 'Game Boy', emoji: '', bg: '#8bac0f', accent: '#0f380f', play: '#306230', desc: 'Четыре оттенка зелёного, как на экране старой консоли' },
  cyberpunk: { name: 'Киберпанк', emoji: '', bg: '#0a0a12', accent: '#fcee0a', play: '#ff2a6d', desc: 'Неон, срезанные углы и жёлтые акценты' },
  vapor: { name: 'Вейпорвейв', emoji: '', bg: '#5a1f9a', accent: '#ff71ce', play: '#01cdfe', desc: 'Розово-фиолетовый закат, сетка и закатное солнце' },
  paper: { name: 'Газета', emoji: '', bg: '#efe7d3', accent: '#b3261e', play: '#1a1a1a', desc: 'Старая бумага, засечки и чёрная печать' },
  notebook: { name: 'Тетрадь', emoji: '', bg: '#fbfaf2', accent: '#2457c5', play: '#3aa655', desc: 'Тетрадь в клетку, синяя ручка и маркер' },
};
const EVENTS = {
  winter: { name: 'Зима', emoji: '❄️', desc: 'Тихий снегопад и ледяные блики по углам' },
  spring: { name: 'Весна', emoji: '🌸', desc: 'Лепестки сакуры и тёплое свечение' },
  summer: { name: 'Лето', emoji: '☀️', desc: 'Золотистые светлячки и солнечные блики' },
  autumn: { name: 'Осень', emoji: '🍂', desc: 'Кружащиеся осенние листья' },
  newyear: { name: 'Новый год', emoji: '🎄', from: [12, 15], to: [1, 10], desc: 'Снег, гирлянда сверху и золотые искры' },
  halloween: { name: 'Хэллоуин', emoji: '🎃', from: [10, 20], to: [11, 2], desc: 'Туман, искры и летучие мыши' },
  valentine: { name: 'День влюблённых', emoji: '💗', from: [2, 10], to: [2, 15], desc: 'Парящие сердечки и розовое свечение' },
};
const inRange = (e, d) => { const v = (d.getMonth() + 1) * 100 + d.getDate(), a = e.from[0] * 100 + e.from[1], b = e.to[0] * 100 + e.to[1]; return a <= b ? v >= a && v <= b : v >= a || v <= b; };
const currentHoliday = (d = new Date()) => Object.entries(EVENTS).find(([, e]) => e.from && inRange(e, d))?.[0] || '';
function currentSeason(d = new Date()) {
  const month = d.getMonth() + 1;
  return month === 12 || month <= 2 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn';
}
const SEASON_NAMES = { winter: 'Зима', spring: 'Весна', summer: 'Лето', autumn: 'Осень' };
/* '' — без эффектов, 'auto' — по датам (праздник, иначе сезон), либо конкретный эффект */
function activeEvents(t, d = new Date()) {
  const e = t?.event || '';
  if (t?.style) return [];  // эффекты работают только со стандартным стилем
  if (e === 'auto') return [currentHoliday(d) || currentSeason(d)];
  return EVENTS[e] ? [e] : [];
}
const THEME_VARS = ['--bg', '--rail', '--s1', '--s2', '--s3', '--line', '--line-soft', '--line-hi', '--text', '--muted', '--faint', '--accent', '--accent-2', '--accent-bg', '--accent-ink', '--play', '--play-2', '--play-ink'];
const hex2rgb = h => { h = String(h).replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
const rgb2hex = c => '#' + c.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
const mixc = (a, b, t) => { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lumOf = h => { const [r, g, b] = hex2rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
function themeBase(t) {
 return { ...THEMES.slate, ...(t && THEMES[t.preset] ? THEMES[t.preset] : {}), ...(t || {}) }; }
function applyTheme(t) {
  applyFx(t);
  const root = document.documentElement;
  if (t && t.style && STYLES[t.style]) root.dataset.style = t.style; else delete root.dataset.style;
  THEME_VARS.forEach(k => root.style.removeProperty(k));
  root.style.colorScheme = '';
  if (!t || !['preset', 'accent', 'play', 'bg', 'text'].some(k => t[k])) return;
  const c = themeBase(t), light = lumOf(c.bg) > .45, cc = light ? '#000000' : '#ffffff';
  const text = c.text || (light ? '#1b1e2b' : '#e9eaf2');
  const set = (k, v) => root.style.setProperty(k, v);
  set('--bg', c.bg);
  set('--rail', mixc(c.bg, '#000000', light ? .06 : .35));
  set('--s1', mixc(c.bg, cc, light ? .03 : .04));
  set('--s2', mixc(c.bg, cc, light ? .06 : .08));
  set('--s3', mixc(c.bg, cc, light ? .1 : .15));
  set('--line', mixc(c.bg, cc, light ? .14 : .17));
  set('--line-soft', mixc(c.bg, cc, light ? .08 : .11));
  set('--line-hi', mixc(c.bg, cc, light ? .22 : .26));
  set('--text', text);
  set('--muted', mixc(text, c.bg, .42));
  set('--faint', mixc(text, c.bg, .62));
  set('--accent', c.accent);
  set('--accent-2', mixc(c.accent, light ? '#000000' : '#ffffff', light ? .25 : .35));
  const [r, g, b] = hex2rgb(c.accent);
  set('--accent-bg', `rgba(${r}, ${g}, ${b}, .14)`);
  set('--accent-ink', lumOf(c.accent) > .4 ? '#10131c' : '#ffffff');
  set('--play', c.play);
  set('--play-2', mixc(c.play, '#000000', .12));
  set('--play-ink', lumOf(c.play) > .4 ? '#2b1d00' : '#ffffff');
  root.style.colorScheme = light ? 'light' : 'dark';
}
/* ====================== сезоны и праздники (canvas) ====================== */
const FX = { id: '', raf: 0, cv: null, ctx: null, w: 0, h: 0, dpr: 1, p: [], t: 0, last: 0, sp: {}, glow: null, bats: [], nextBat: 4, fog: [], anchors: [] };
const fxR = (a, b) => a + Math.random() * (b - a);
function fxSprite(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); return c; }
function fxDot(size, rgb, soft = 1) {
  return fxSprite(size, (g, s) => { const r = s / 2, gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(Math.max(.05, .35 * soft), `rgba(${rgb},.55)`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
}
function fxPetal(c1, c2) {
  return fxSprite(48, (g, s) => { g.translate(s / 2, s / 2); const gr = g.createLinearGradient(0, -18, 0, 18); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, 18); g.bezierCurveTo(-17, 8, -16, -14, -3, -18); g.quadraticCurveTo(0, -12, 3, -18); g.bezierCurveTo(16, -14, 17, 8, 0, 18); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -8); g.stroke(); });
}
function fxLeaf(c1, c2) {
  const pts = [[0, -1], [.17, -.62], [.4, -.72], [.34, -.28], [.78, -.5], [.6, -.06], [.95, .04], [.55, .34], [.6, .6], [.14, .48], [.07, .78], [0, .92]];
  return fxSprite(64, (g, s) => { g.translate(s / 2, s / 2); g.scale(s * .46, s * .46); const gr = g.createLinearGradient(0, -1, 0, 1); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); for (let i = pts.length - 1; i >= 0; i--) g.lineTo(-pts[i][0], pts[i][1]); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(80,25,0,.45)'; g.lineWidth = .05; g.beginPath(); g.moveTo(0, .92); g.lineTo(0, -.7); g.moveTo(0, .35); g.lineTo(.5, -.1); g.moveTo(0, .35); g.lineTo(-.5, -.1); g.moveTo(0, .0); g.lineTo(.38, -.4); g.moveTo(0, 0); g.lineTo(-.38, -.4); g.stroke(); });
}
function fxHeart(rgb, blur) {
  return fxSprite(96, (g, s) => { g.filter = blur ? `blur(${blur}px)` : 'none'; g.translate(s / 2, s / 2 + 4); const gr = g.createRadialGradient(-8, -14, 2, 0, 0, 40); gr.addColorStop(0, `rgba(${rgb},.95)`); gr.addColorStop(1, `rgba(${rgb},.55)`); g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(-46, 0, -30, -34, 0, -14); g.bezierCurveTo(30, -34, 46, 0, 0, 30); g.fill(); });
}
function fxSetup() {
  const id = FX.id, w = FX.w, h = FX.h, k = Math.max(.45, Math.min(1.6, w * h / 1.0e6)), sp = FX.sp = {}, P = FX.p = [];
  FX.bats = []; FX.fog = []; FX.nextBat = fxR(3, 7);
  const add = (n, f) => { for (let i = 0; i < Math.round(n * k); i++) P.push(f(i)); };
  const snow = (n1, n2, n3) => {
    sp.flake = fxDot(32, '255,255,255', .8); sp.soft = fxDot(64, '225,240,255', 1.6);
    add(n1, () => ({ k: 'far', x: fxR(0, w), y: fxR(0, h), s: fxR(2, 3.6), vy: fxR(14, 26), amp: fxR(6, 14), f: fxR(.3, .8), ph: fxR(0, 6.3), a: fxR(.35, .6) }));
    add(n2, () => ({ k: 'mid', x: fxR(0, w), y: fxR(0, h), s: fxR(4, 7), vy: fxR(28, 46), amp: fxR(10, 22), f: fxR(.3, .7), ph: fxR(0, 6.3), a: fxR(.5, .75) }));
    add(n3, () => ({ k: 'near', x: fxR(0, w), y: fxR(0, h), s: fxR(16, 30), vy: fxR(60, 95), amp: fxR(14, 30), f: fxR(.2, .5), ph: fxR(0, 6.3), a: fxR(.16, .3) }));
  };
  if (id === 'winter') snow(70, 38, 10);
  else if (id === 'newyear') {
    snow(48, 26, 7);
    sp.gold = fxDot(40, '255,214,120', 1);
    add(24, () => ({ k: 'spark', x: fxR(0, w), y: fxR(0, h), s: fxR(5, 12), vy: fxR(-14, 10), amp: fxR(6, 18), f: fxR(.3, .9), ph: fxR(0, 6.3), tw: fxR(.8, 2), a: 1 }));
    const n = Math.max(4, Math.round(w / 170)); FX.anchors = Array.from({ length: n + 1 }, (_, i) => w * i / n);
  } else if (id === 'spring') {
    sp.pet = [fxPetal('#fff0f6', '#ffc2da'), fxPetal('#ffd9e8', '#ff9fc6'), fxPetal('#ffffff', '#ffd6e6')];
    add(26, i => ({ k: 'petal', x: fxR(-40, w), y: fxR(-20, h), s: fxR(11, 20), vy: fxR(24, 42), vr: fxR(-1.4, 1.4), r: fxR(0, 6.3), ph: fxR(0, 6.3), f: fxR(.7, 1.6), amp: fxR(14, 34), spr: i % 3, a: fxR(.7, .95) }));
  } else if (id === 'summer') {
    sp.fly = fxDot(48, '255,214,110', 1); sp.dust = fxDot(24, '255,240,200', .8);
    add(40, () => ({ k: 'fly', x: fxR(0, w), y: fxR(0, h), s: fxR(10, 26), ax: fxR(20, 70), ay: fxR(14, 46), fx: fxR(.08, .22), fy: fxR(.1, .26), ph: fxR(0, 6.3), tw: fxR(.5, 1.6), a: 1 }));
    add(22, () => ({ k: 'dust', x: fxR(0, w), y: fxR(0, h), s: fxR(3, 6), ax: fxR(10, 30), ay: fxR(8, 24), fx: fxR(.06, .16), fy: fxR(.06, .18), ph: fxR(0, 6.3), tw: fxR(.4, 1), a: .7 }));
  } else if (id === 'autumn') {
    sp.leaf = [fxLeaf('#ffb347', '#e8741f'), fxLeaf('#ffd45e', '#e0a31a'), fxLeaf('#e0472f', '#a52414'), fxLeaf('#ff8f3d', '#c24a12')];
    add(22, i => ({ k: 'leaf', x: fxR(-20, w), y: fxR(-40, h), s: fxR(16, 28), vy: fxR(30, 58), amp: fxR(26, 70), f: fxR(.4, .95), ph: fxR(0, 6.3), vr: fxR(-.6, .6), r: fxR(0, 6.3), spr: i % 4, a: fxR(.6, .82) }));
  } else if (id === 'halloween') {
    sp.fog = fxSprite(256, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(210,190,255,.5)'); gr.addColorStop(1, 'rgba(210,190,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
    sp.o = fxDot(32, '255,150,50', 1); sp.v = fxDot(32, '170,110,255', 1);
    for (let i = 0; i < 7; i++) FX.fog.push({ x: fxR(-200, w), y: h - fxR(10, 140), s: fxR(380, 760), vx: fxR(6, 16) * (Math.random() < .5 ? -1 : 1), a: fxR(.22, .4), ph: fxR(0, 6.3) });
    add(22, i => ({ k: 'ember', x: fxR(0, w), y: fxR(h * .3, h), s: fxR(5, 12), vy: fxR(-34, -14), amp: fxR(8, 22), f: fxR(.4, 1), ph: fxR(0, 6.3), tw: fxR(1, 2.4), c: i % 3 ? 'o' : 'v', a: 1 }));
  } else if (id === 'valentine') {
    sp.hb = [fxHeart('255,92,140', 4), fxHeart('255,120,170', 3), fxHeart('230,50,100', 5)]; sp.hs = fxHeart('255,150,185', 0);
    add(22, i => ({ k: 'heartb', x: fxR(0, w), y: fxR(0, h + 60), s: fxR(22, 64), vy: fxR(-40, -16), amp: fxR(10, 30), f: fxR(.25, .6), ph: fxR(0, 6.3), spr: i % 3, a: fxR(.12, .32) }));
    add(7, () => ({ k: 'hearts', x: fxR(0, w), y: fxR(0, h + 60), s: fxR(9, 16), vy: fxR(-34, -18), amp: fxR(8, 20), f: fxR(.3, .7), ph: fxR(0, 6.3), a: fxR(.35, .6) }));
  }
  fxMakeGlow();
}
function fxMakeGlow() {
  const w = FX.w, h = FX.h, id = FX.id, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const blob = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
  const m = Math.max(w, h);
  if (id === 'winter' || id === 'newyear') { blob(0, 0, m * .5, 'rgba(150,205,255,A)', .2); blob(w, h, m * .5, 'rgba(170,215,255,A)', .16); if (id === 'newyear') blob(w / 2, 0, m * .4, 'rgba(255,200,110,A)', .08); }
  else if (id === 'spring') { blob(w, h, m * .55, 'rgba(255,190,150,A)', .2); blob(w * .1, 0, m * .45, 'rgba(255,190,220,A)', .12); }
  else if (id === 'summer') { blob(w, 0, m * .7, 'rgba(255,214,130,A)', .3); blob(w * .78, h * .12, m * .18, 'rgba(255,240,200,A)', .16); }
  else if (id === 'autumn') { blob(0, h, m * .5, 'rgba(255,140,60,A)', .14); blob(w, 0, m * .45, 'rgba(255,190,80,A)', .1); }
  else if (id === 'halloween') { blob(w * .15, h, m * .5, 'rgba(255,120,40,A)', .16); blob(w * .85, h, m * .5, 'rgba(140,80,230,A)', .18); }
  else if (id === 'valentine') { blob(0, h, m * .5, 'rgba(255,60,110,A)', .18); blob(w, h, m * .5, 'rgba(255,90,150,A)', .16); blob(w / 2, 0, m * .4, 'rgba(255,130,170,A)', .07); }
  FX.glow = c;
}
function fxBat(g, b, t) {
  const s = b.s, flap = Math.sin(t * 14 + b.ph) * .55 + .25; g.save(); g.translate(b.x, b.y); g.scale(b.dir, 1);
  g.fillStyle = 'rgba(52,30,84,.92)'; g.strokeStyle = 'rgba(255,150,70,.55)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(0, 0, s * .12, s * .2, 0, 0, 6.3); g.fill();
  for (const side of [-1, 1]) { g.save(); g.scale(side, 1); g.rotate(-flap * .5);
    g.beginPath(); g.moveTo(s * .08, -s * .05); g.quadraticCurveTo(s * .4, -s * (.5 + flap * .4), s * .72, -s * (.1 + flap * .2)); g.quadraticCurveTo(s * .6, s * .02, s * .5, s * .08); g.quadraticCurveTo(s * .4, s * .0, s * .3, s * .12); g.quadraticCurveTo(s * .2, s * .02, s * .08, s * .16); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  g.beginPath(); g.moveTo(-s * .08, -s * .16); g.lineTo(-s * .05, -s * .3); g.lineTo(0, -s * .2); g.lineTo(s * .05, -s * .3); g.lineTo(s * .08, -s * .16); g.fill(); g.restore();
}
function fxGarland(g, t) {
  const cols = ['255,90,90', '255,211,77', '90,209,122', '90,176,255'], A = FX.anchors; let n = 0;
  g.strokeStyle = 'rgba(130,140,160,.55)'; g.lineWidth = 1.4; g.lineCap = 'round';
  for (let i = 0; i < A.length - 1; i++) {
    const x0 = A[i], x1 = A[i + 1], sag = 20; g.beginPath();
    for (let u = 0; u <= 1.001; u += .05) { const x = x0 + (x1 - x0) * u, y = 4 + sag * 4 * u * (1 - u); u ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    const bulbs = Math.max(3, Math.round((x1 - x0) / 36));
    for (let b = 1; b < bulbs; b++) {
      const u = b / bulbs, x = x0 + (x1 - x0) * u, y = 4 + sag * 4 * u * (1 - u), col = cols[n % 4], tw = .6 + .4 * Math.sin(t * 2.2 + n * 1.7); n++;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = tw * .55; g.drawImage(FX.sp.gold2 || (FX.sp.gold2 = fxDot(48, '255,255,255', 1)), x - 14, y - 6, 28, 28);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = .5 + tw * .5; g.fillStyle = `rgba(${col},1)`;
      g.beginPath(); g.ellipse(x, y + 7, 3.4, 5.2, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(90,95,110,.8)'; g.fillRect(x - 1.8, y + 1, 3.6, 2.4);
    }
  }
  g.globalAlpha = 1;
}
function fxFrame(now) {
  const g = FX.ctx; if (!g) return;
  const dt = Math.min(.05, FX.last ? (now - FX.last) / 1000 : .016); FX.last = now; FX.t += dt; const t = FX.t, w = FX.w, h = FX.h, id = FX.id;
  g.setTransform(FX.dpr, 0, 0, FX.dpr, 0, 0); g.clearRect(0, 0, w, h);
  g.globalAlpha = id === 'summer' ? .85 + Math.sin(t * .6) * .1 : 1; if (FX.glow) g.drawImage(FX.glow, 0, 0); g.globalAlpha = 1;
  if (id === 'halloween') for (const f of FX.fog) {
    f.x += f.vx * dt; if (f.vx > 0 && f.x > w + f.s / 2) f.x = -f.s / 2; if (f.vx < 0 && f.x < -f.s / 2) f.x = w + f.s / 2;
    g.globalAlpha = f.a * (.8 + .2 * Math.sin(t * .4 + f.ph)); g.drawImage(FX.sp.fog, f.x - f.s / 2, f.y - f.s * .22, f.s, f.s * .44);
  }
  g.globalAlpha = 1;
  for (const p of FX.p) {
    if (p.k === 'far' || p.k === 'mid' || p.k === 'near') {
      p.y += p.vy * dt; const x = p.x + Math.sin(t * p.f + p.ph) * p.amp; if (p.y > h + 30) { p.y = -30; p.x = fxR(0, w); }
      g.globalAlpha = p.a; g.drawImage(p.k === 'near' ? FX.sp.soft : FX.sp.flake, x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    } else if (p.k === 'spark') {
      p.y += p.vy * dt; if (p.y < -20) p.y = h + 20; else if (p.y > h + 20) p.y = -20; const x = p.x + Math.sin(t * p.f + p.ph) * p.amp, tw = Math.max(0, Math.sin(t * p.tw + p.ph));
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = tw * .8; g.drawImage(FX.sp.gold, x - p.s, p.y - p.s, p.s * 2, p.s * 2); g.globalCompositeOperation = 'source-over';
    } else if (p.k === 'petal') {
      p.y += p.vy * dt; p.x += (16 + Math.sin(t * .35 + p.ph) * 14) * dt; p.r += p.vr * dt; if (p.y > h + 30 || p.x > w + 40) { p.y = -30; p.x = fxR(-40, w); }
      const x = p.x + Math.sin(t * p.f + p.ph) * p.amp, sy = Math.cos(t * p.f * 1.7 + p.ph) * .6 + .55;
      g.save(); g.translate(x, p.y); g.rotate(p.r); g.scale(1, sy); g.globalAlpha = p.a; g.drawImage(FX.sp.pet[p.spr], -p.s, -p.s, p.s * 2, p.s * 2); g.restore();
    } else if (p.k === 'fly' || p.k === 'dust') {
      const x = p.x + Math.sin(t * p.fx + p.ph) * p.ax, y = p.y + Math.cos(t * p.fy + p.ph * 1.3) * p.ay, tw = Math.pow(.5 + .5 * Math.sin(t * p.tw + p.ph), 2) * .9 + .1;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = tw * p.a * (p.k === 'fly' ? .9 : .6); const s = p.s; g.drawImage(p.k === 'fly' ? FX.sp.fly : FX.sp.dust, x - s, y - s, s * 2, s * 2); g.globalCompositeOperation = 'source-over';
    } else if (p.k === 'leaf') {
      p.y += p.vy * dt; p.r += p.vr * dt; if (p.y > h + 40) { p.y = -40; p.x = fxR(-20, w); }
      const x = p.x + Math.sin(t * p.f + p.ph) * p.amp, rot = p.r + Math.sin(t * p.f + p.ph) * .7;
      g.save(); g.translate(x, p.y); g.rotate(rot); g.scale(1, .78 + .22 * Math.cos(t * p.f * 1.3 + p.ph)); g.globalAlpha = p.a; g.drawImage(FX.sp.leaf[p.spr], -p.s, -p.s, p.s * 2, p.s * 2); g.restore();
    } else if (p.k === 'ember') {
      p.y += p.vy * dt; if (p.y < -20) { p.y = h + 10; p.x = fxR(0, w); } const x = p.x + Math.sin(t * p.f + p.ph) * p.amp, tw = Math.max(0, Math.sin(t * p.tw + p.ph) * .5 + .5);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = tw * .85; g.drawImage(FX.sp[p.c], x - p.s, p.y - p.s, p.s * 2, p.s * 2); g.globalCompositeOperation = 'source-over';
    } else if (p.k === 'heartb' || p.k === 'hearts') {
      p.y += p.vy * dt; if (p.y < -70) { p.y = h + 70; p.x = fxR(0, w); } const x = p.x + Math.sin(t * p.f + p.ph) * p.amp; g.globalAlpha = p.a;
      g.drawImage(p.k === 'heartb' ? FX.sp.hb[p.spr] : FX.sp.hs, x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    }
  }
  g.globalAlpha = 1;
  if (id === 'newyear') fxGarland(g, t);
  if (id === 'halloween') {
    if ((FX.nextBat -= dt) < 0 && FX.bats.length < 2) { FX.nextBat = fxR(8, 18); const dir = Math.random() < .5 ? 1 : -1; FX.bats.push({ x: dir > 0 ? -50 : w + 50, y: fxR(h * .08, h * .35), v: fxR(70, 110) * dir, dir, s: fxR(26, 38), ph: fxR(0, 6.3), by: 0 }); }
    FX.bats = FX.bats.filter(b => { b.x += b.v * dt; const y0 = b.y; b.y = y0 + Math.sin(t * 2.2 + b.ph) * 18 * dt; fxBat(g, b, t); return b.x > -80 && b.x < w + 80; });
  }
}
function fxLoop(now) { FX.raf = requestAnimationFrame(fxLoop); if (!document.hidden) fxFrame(now); }
function fxResize() {
  if (!FX.cv) return;
  FX.dpr = Math.min(window.devicePixelRatio || 1, 1.5); FX.w = innerWidth; FX.h = innerHeight;
  FX.cv.width = Math.round(FX.w * FX.dpr); FX.cv.height = Math.round(FX.h * FX.dpr); fxSetup();
  if (FX.still) { FX.last = 0; fxFrame(performance.now()); }
}
function fxStop() { cancelAnimationFrame(FX.raf); FX.raf = 0; document.getElementById('fxd')?.remove(); FX.cv?.remove(); FX.cv = FX.ctx = null; FX.id = ''; FX.p = []; FX.glow = null; }
let fxResizeTimer = 0;
addEventListener('resize', () => { clearTimeout(fxResizeTimer); fxResizeTimer = setTimeout(fxResize, 200); });
/* ---------- угловой SVG-декор ---------- */
const fxSvg = (w, h, body) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
function fxFir(w = 230, h = 150) {
  const P = t => [(1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * 90 + t * t * (w - 20), (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 18 + t * t * (h - 40)];
  let s = '', baubles = '';
  const cols = ['#e5484d', '#f2c14e', '#4aa3ff', '#e5484d', '#f2c14e'];
  for (let t = .02, i = 0; t <= 1; t += .04, i++) {
    const [x, y] = P(t), len = 36 - t * 18;
    s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} l${(len * .55).toFixed(1)} ${(len * .85).toFixed(1)} M${x.toFixed(1)} ${y.toFixed(1)} l${(-len * .25).toFixed(1)} ${(len * .95).toFixed(1)} M${x.toFixed(1)} ${y.toFixed(1)} l${(len * .95).toFixed(1)} ${(len * .35).toFixed(1)}" stroke="${i % 2 ? '#2f8f4e' : '#1f6b3a'}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
  }
  [[.28, 1], [.5, 2], [.72, 0], [.9, 3]].forEach(([t, c]) => { const [x, y] = P(t); const by = y + 34 - t * 10; baubles += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x.toFixed(1)}" y2="${(by - 6).toFixed(1)}" stroke="rgba(255,255,255,.35)" stroke-width="1"/><circle cx="${x.toFixed(1)}" cy="${by.toFixed(1)}" r="7" fill="${cols[c]}"/><circle cx="${(x - 2.2).toFixed(1)}" cy="${(by - 2.4).toFixed(1)}" r="2" fill="rgba(255,255,255,.7)"/>`; });
  return fxSvg(w, h, `<path d="M0 8 Q90 18 ${w - 20} ${h - 40}" stroke="#5b3a2a" stroke-width="3.5" fill="none" stroke-linecap="round"/>${s}${baubles}`);
}
function fxFrost(size = 190) {
  const arm = (len, depth) => { let a = `<path d="M0 0 L0 ${-len}" />`; for (let k = .3; k < .95; k += .22) { const y = -len * k, b = len * (.32 - k * .18); a += `<path d="M0 ${y} l${-b} ${-b * .8} M0 ${y} l${b} ${-b * .8}" />`; } return a; };
  let star = ''; for (let i = 0; i < 6; i++) star += `<g transform="rotate(${i * 60})">${arm(size * .46)}</g>`;
  const small = (x, y, s, r) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${r})">${star}</g>`;
  return fxSvg(size, size, `<g stroke="rgba(205,232,255,.6)" stroke-width="1.4" fill="none" stroke-linecap="round" transform="translate(${size * .2} ${size * .2})">${small(0, 0, 1, 12)}${small(size * .55, size * .12, .34, 0)}${small(size * .1, size * .6, .3, 24)}${small(size * .42, size * .46, .22, 10)}</g>`);
}
function fxWeb(size = 150) {
  return fxSvg(size, size, `<g stroke="rgba(235,232,255,.55)" stroke-width="1.2" fill="none"><path d="M0 0H${size}M0 0L${size * .94} ${size * .28}M0 0L${size * .77} ${size * .64}M0 0L${size * .5} ${size * .89}M0 0L${size * .22} ${size * .98}M0 0V${size}"/><path d="M${size * .19} 0Q${size * .17} ${size * .17} 0 ${size * .19}M${size * .37} 0Q${size * .33} ${size * .33} 0 ${size * .37}M${size * .57} 0Q${size * .5} ${size * .5} 0 ${size * .57}M${size * .79} 0Q${size * .68} ${size * .68} 0 ${size * .79}"/></g>`);
}
function fxSpider() {
  return fxSvg(36, 100, `<line x1="18" y1="0" x2="18" y2="64" stroke="rgba(235,232,255,.6)" stroke-width="1"/><g transform="translate(18 76)"><g stroke="#15101f" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M-3 -2 L-12 -8 L-15 2 M-3 1 L-13 3 L-14 12 M3 -2 L12 -8 L15 2 M3 1 L13 3 L14 12"/></g><ellipse rx="7" ry="8" fill="#1b1428"/><circle cy="-9" r="4.4" fill="#1b1428"/><circle cx="-1.6" cy="-9.6" r="1" fill="#ff7a2f"/><circle cx="1.6" cy="-9.6" r="1" fill="#ff7a2f"/></g>`);
}
function fxPumpkin(size = 78) {
  return fxSvg(100, 90, `<defs><radialGradient id="pg" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#ff9a3c"/><stop offset="1" stop-color="#e2570f"/></radialGradient></defs><path d="M46 14 q2 -10 10 -12" stroke="#4d7a2a" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="52" rx="44" ry="34" fill="url(#pg)"/><path d="M50 18 q-18 34 0 68 M50 18 q18 34 0 68 M50 18 q-34 30 -22 62 M50 18 q34 30 22 62" stroke="rgba(120,40,0,.35)" stroke-width="2" fill="none"/><path d="M28 44 l10 -10 l8 12 z M72 44 l-10 -10 l-8 12 z M30 62 q20 20 40 0 l-6 -2 l-6 6 l-8 -6 l-8 6 l-6 -6 z" fill="#ffe27a"/>`);
}
function fxBlossom(cx, cy, r, rot = 0) {
  let p = ''; for (let i = 0; i < 5; i++) p += `<ellipse cx="0" cy="${-r * .62}" rx="${r * .5}" ry="${r * .66}" transform="rotate(${i * 72})" fill="${i % 2 ? '#ffd0e2' : '#ffe4ee'}" stroke="rgba(255,150,190,.5)" stroke-width=".8"/>`;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">${p}<circle r="${r * .18}" fill="#ffd25a"/></g>`;
}
function fxSakura(w = 240, h = 150) {
  const stem = `<path d="M0 16 Q70 30 130 70 T${w - 20} ${h - 30}" stroke="#5a3a33" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M60 38 Q80 12 112 6" stroke="#5a3a33" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M130 70 Q150 96 150 ${h - 8}" stroke="#5a3a33" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const fl = [[40, 28, 11, 10], [76, 44, 13, 40], [112, 8, 10, 70], [124, 66, 14, 15], [158, 82, 12, 55], [150, h - 12, 11, 30], [w - 28, h - 34, 13, 5], [182, 104, 9, 20]].map(a => fxBlossom(...a)).join('');
  return fxSvg(w, h, stem + fl + `<circle cx="98" cy="26" r="3.6" fill="#ff9fc6"/><circle cx="170" cy="60" r="3.2" fill="#ff9fc6"/>`);
}
const FX_MAPLE = [[0, -1], [.17, -.62], [.4, -.72], [.34, -.28], [.78, -.5], [.6, -.06], [.95, .04], [.55, .34], [.6, .6], [.14, .48], [.07, .78], [0, .92]];
function fxMapleLeaf(x, y, s, rot, c1, c2, id) {
  const pts = [...FX_MAPLE, ...FX_MAPLE.slice().reverse().map(([a, b]) => [-a, b])].map(([a, b]) => `${(a * s).toFixed(1)},${(b * s).toFixed(1)}`).join(' ');
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><polygon points="${pts}" fill="url(#${id})" stroke="rgba(110,40,10,.4)" stroke-width="1" stroke-linejoin="round"/><path d="M0 ${s * .92} L0 ${-s * .7} M0 ${s * .3} L${s * .5} ${-s * .1} M0 ${s * .3} L${-s * .5} ${-s * .1}" stroke="rgba(110,40,10,.4)" stroke-width="1" fill="none"/></g>`;
}
function fxMaples(seed = 0) {
  const L = [[70, 70, 38, -20 + seed * 10, '#ffb347', '#e8741f'], [118, 46, 28, 30, '#ffd45e', '#e0a31a'], [40, 118, 26, 70, '#e0472f', '#a52414'], [112, 108, 22, -50, '#ff8f3d', '#c24a12']];
  return fxSvg(160, 150, L.map((a, i) => fxMapleLeaf(...a, 'ml' + seed + i)).join(''));
}
function fxHeartLines() {
  const heart = (x, y, s, r, op, fill) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" opacity="${op}"><path d="M0 14 C-24 -2 -14 -22 0 -10 C14 -22 24 -2 0 14Z" fill="${fill ? 'rgba(255,90,140,.35)' : 'none'}" stroke="#ff8fb3" stroke-width="${1.4 / s}" stroke-linejoin="round"/></g>`;
  return fxSvg(190, 130, heart(60, 56, 2.2, -14, .75) + heart(122, 34, 1.3, 12, .6) + heart(150, 84, .8, -6, .7, 1) + heart(26, 100, .7, 10, .5, 1));
}
function fxDecor(id) {
  const c = (pos, svg, cls = '') => `<div class="fxd ${pos} ${cls}">${svg}</div>`;
  if (id === 'halloween') return c('tl', fxWeb(), 'web') + c('tr', fxWeb(), 'web') + c('tl', fxSpider(), 'spider s1') + c('tr', fxSpider(), 'spider s2') + c('bl', fxPumpkin(), 'pumpkin p1') + c('br', fxPumpkin(), 'pumpkin p2');
  if (id === 'newyear') return c('bl', fxFrost(170), 'frost') + c('br', fxFrost(170), 'frost') + '<div class="fxd-edge frost-edge"></div>';
  if (id === 'valentine') return '';
  if (id === 'winter') return c('tl', fxFrost(190), 'frost') + c('tr', fxFrost(190), 'frost') + c('bl', fxFrost(150), 'frost') + c('br', fxFrost(170), 'frost') + '<div class="fxd-edge frost-edge"></div>';
  if (id === 'spring') return '';
  if (id === 'autumn') return c('br', fxMaples(2));
  return '';
}
function applyFx(t) {
  const root = document.documentElement, id = activeEvents(t)[0] || '';
  [...root.classList].filter(c => c.startsWith('fx-')).forEach(c => root.classList.remove(c));
  if (id) root.classList.add('fx-' + id);
  if (id === FX.id) return;
  fxStop();
  if (!id) return;
  FX.id = id; FX.t = 0; FX.last = 0;
  const dc = document.createElement('div'); dc.id = 'fxd'; dc.setAttribute('aria-hidden', 'true'); dc.className = 'fx-' + id; dc.innerHTML = fxDecor(id); document.body.appendChild(dc);
  const cv = document.createElement('canvas'); cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  FX.cv = cv; FX.ctx = cv.getContext('2d'); FX.still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  fxResize();
  if (FX.still) { FX.t = 3; fxFrame(performance.now()); } else FX.raf = requestAnimationFrame(fxLoop);
}

const tr = (ru, en) => (S.theme?.lang === 'en' ? en : ru);
const STATIC_TRANSLATIONS = {"(возможно, они заняты)":"(maybe they are busy)","(копия)":"(copy)",", играли":", played",", скачанная Java и кэш. Настройки и аккаунты останутся.":", downloaded Java and cache. Settings and accounts will remain.",". Введи версию вручную.":". Enter the version manually.",". Выбери другую версию игры или загрузчик.":". Choose a different game version or loader.",". Друзья попадут в него.":". Friends will get into it.",". Нажми на него и играй.":". Click on it and play.",". Не удалось:":". Failed:",". Открой мир для сети.":". Open up the world to the network.",". Праздник включается сам, в остальное время действует текущий сезон.":". The holiday turns on itself, the rest of the time the current season applies.",". Стиль меняет не только цвета, но и шрифты, кнопки и рамки. Стиль нельзя сочетать с сезоном или праздником: сначала выключи эффект.":". The style changes not only the colors, but also the fonts, buttons and frames. The style cannot be combined with the season or holiday: first turn off the effect.",". Установить: Настройки → Обновления":". Install: Settings → Updates",". Установка берёт последнюю подходящую.":". The installation takes the last suitable one.",".mrpack с Modrinth, экспорт ATL Launcher или .zip из Prism / MultiMC":".mrpack from Modrinth, ATL Launcher export or .zip from Prism/MultiMC",": авторы запретили загрузку из лаунчеров. Скачай их на сайте CurseForge и добавь во вкладке «Моды».":": The authors have prohibited downloading from launchers. Download them from the CurseForge website and add them in the “Mods” tab.","ATL Launcher делается в свободное время. Если лаунчер пригодился, можно поддержать его на Boosty.":"ATL Launcher is made in my free time. If the launcher is useful, you can support it on Boosty.","CurseForge пока недоступен":"CurseForge is not yet available","«Комната друзей»":"\"Friends' Room\"","» будет удалена вместе с мирами, модами и настройками. Это нельзя отменить.":"\" will be deleted along with worlds, mods and settings. This cannot be undone.","» будет удалён навсегда. Сначала можно сделать резервную копию.":"\" will be deleted forever. You can make a backup first.","» добавлена":"» added","» надет. В игре он обновится при следующем входе":"» put on. The game will update the next time you log in","» создана":"» created","Автоматически":"Automatically","Автор запретил установку из сторонних лаунчеров":"The author has prohibited installation from third-party launchers","Аккаунт":"Account","Аккаунт Microsoft добавлен":"Microsoft account added","Аккаунты и сервисы":"Accounts and services","Альфа":"Alpha","Анимированные":"Animated","Аргументы JVM":"JVM Arguments","Архив можно отправить другу — он импортирует его в своём лаунчере.":"You can send the archive to a friend - he will import it in his launcher.","Без плаща":"Without a cape","Без эффектов":"No effects","Бета":"Beta","Библиотека":"Library","Библиотека пуста":"The library is empty","Библиотеки":"Libraries","Библиотеку можно пополнять и без входа: скины сохранятся и пригодятся позже.":"You can add to your library without logging in: the skins will be saved and will be useful later.","Биомы":"Biomes","Бой":"Fight","Будут безвозвратно удалены":"Will be permanently deleted","В «Изображения»":"In \"Images\"","В сборке есть моды, но загрузчик не выбран — они не заработают. Выбери Fabric, Quilt, Forge или NeoForge на вкладке «Настройки».":"The instance contains mods, but the loader is not selected - they will not work. Select Fabric, Quilt, Forge or NeoForge from the Settings tab.","В файле мода нет описания.":"There is no description in the mod file.","В этой сборке нет модов.":"There are no mods in this instance.","Важное объявление: проверка Microsoft":"Important Announcement: Microsoft Verification","Введи версию вручную":"Enter version manually","Введи код из приложения-аутентификатора в нижнее поле.":"Enter the code from the authenticator application in the lower field.","Вейпорвейв":"Vaporwave","Вернётся стандартный скин Minecraft. Твой текущий скин пропадёт, если не сохранить его в библиотеку.":"The standard Minecraft skin will return. Your current skin will be lost if you do not save it to your library.","Версии":"Versions","Версия":"Version","Версия Minecraft":"Minecraft version","Версия загрузчика":"Mod loader version","Весна":"Spring","Вид:":"View:","Вики":"Wiki","Включить":"Enable","Включить миры (архив станет больше)":"Include worlds (the archive will become larger)","Вместе с мирами, модами и настройками. Это нельзя отменить.":"Along with worlds, mods and settings. This cannot be undone.","Внешний вид":"Appearance","Возможно, её удалили или сервер сборок сейчас недоступен.":"It may have been removed or the instance server is currently unavailable.","Войди через Microsoft. Запуск сборок временно приостановлен на время проверки.":"Sign in with Microsoft. The launch of instances is temporarily suspended for the duration of the review.","Войти":"Login","Войти по коду":"Login using code","Войти через Microsoft":"Login with Microsoft","Временно недоступно":"Temporarily unavailable","Время в игре":"Time in game","Все моды актуальны":"All mods are current","Все сборки":"All instances","Все скриншоты из всех сборок":"All screenshots from all instances","Вставь код комнаты":"Insert room code","Вставь код от друга":"Paste a code from a friend","Всё и сразу":"Everything at once","Вход через Ely.by":"Login via Ely.by","Вход через Microsoft":"Login with Microsoft","Вчера":"Yesterday","Выбери или перетащи файл сборки":"Select or drag an instance file","Выбери сборку, в которую установить":"Select the instance to install into","Выбрать значок":"Select icon","Выбрать файл":"Select file","Выйти из комнаты":"Leave the room","Выключить":"Disable","Вышла новая версия":"New version released","Газета":"Newspaper","Галерея (":"Gallery (","Генерация мира":"World generation","Готовится":"Getting ready","Готовлю запуск":"I'm preparing to launch","Готово":"Ready","Готово, удалено папок:":"Done, deleted folders:","Графит":"Graphite","Данные":"Data","Датапаки":"Datapacks","Действия":"Actions","Декор":"Decor","День влюблённых":"Valentine's Day","Для Minecraft":"For Minecraft","Для выбранной версии игры и загрузчика этого проекта нет.":"This project does not exist for the selected version of the game and the loader.","Для модов":"For mods","Для серверов":"For servers","Добавить":"Add","Добавить .jar":"Add .jar","Добавить Microsoft":"Add Microsoft","Добавить аккаунт":"Add account","Добавлено файлов:":"Files added:","Добро пожаловать,":"Welcome,","Дополнительно":"Additionally","Достигнут лимит выбранных тегов":"The limit of selected tags has been reached","Доступна новая версия:":"New version available:","Друзей подключено:":"Friends connected:","Еда":"Food","Если мир не появился, нажми «Прямое подключение» и введи адрес":"If the world does not appear, click “Direct connection” and enter the address","Если у скина руки выглядят обрезанными или с чёрной полосой, переключи этот вариант.":"If a skin's arms look cropped or have a black stripe, switch this option.","Если уверен, напиши слово":"If you are sure, write the word","Есть новости":"There is news","Есть обновление":"There is an update","Ещё":"More","Ещё не запускали":"Haven't launched yet","Жду подтверждения…":"I'm waiting for confirmation...","Жду, пока ты войдёшь в браузере…":"I'm waiting for you to log in to your browser...","Журнал":"Console","Журнал игры":"Game console","Журнал последнего запуска":"Last run log","Журнал появится после запуска игры.":"The log will appear after starting the game.","Журнал скопирован":"Console output copied","Загружаю новости…":"Loading news...","Загружаю профиль…":"Loading profile...","Загружаю…":"Loading…","Загрузи свой .png (64×64), возьми скин любого игрока по нику или сохрани текущий.":"Upload your .png (64×64), take the skin of any player by nickname or save the current one.","Загрузчик":"Loader","Загрузчик модов":"Mod Loader","Закат":"Sunset","Закрыть":"Close","Закрыть комнату":"Close the room","Запуск временно приостановлен":"The launch is temporarily suspended","Запусти игру, открой свой мир и в меню паузы нажми «Открыть для сети». Лаунчер сам найдёт порт. Если игра запущена не из лаунчера, впиши порт вручную.":"Start the game, open your world and in the pause menu click “Open for the network”. The launcher will find the port itself. If the game is not launched from the launcher, enter the port manually.","Запущена":"Launched","Звуки":"Sounds","Звуки интерфейса":"Interface sounds","Здесь будут появляться описания обновлений.":"Update descriptions will appear here.","Здесь появятся твои сборки":"Your instances will appear here","Зелёные буквы на чёрном, строки развёртки как у старого монитора":"Green letters on black, scan lines like an old monitor","Зима":"Winter","Значок":"Icon","Золотистые светлячки и солнечные блики":"Golden fireflies and sun glare","Игра":"Game","Игра запущена":"The game has started","Игра запущена, журнал обновляется":"The game is running, the console is being updated","Игра идёт напрямую между компьютерами (шифруется), а если не получается, через публичный сервер-посредник. Работает только для Minecraft. Все должны быть на одной и той же версии игры.":"The game runs directly between computers (encrypted), and if that doesn’t work, through a public intermediary server. Only works for Minecraft. Everyone must be on the same version of the game.","Играйте вместе по сети без настройки роутера и без VPN":"Play together online without setting up a router or VPN","Играть":"Play","Идёт подготовка к запуску":"Preparations for launch are underway","Изменения применяются сразу и запоминаются.":"Changes are applied immediately and remembered.","Изменить":"Change","Импорт":"Import","Импорт из файла":"Import from file","Импортирую «":"Importing \"","Искать на":"Search on","Искать на Modrinth":"Search on Modrinth","Исследования":"Research","Источник файла неизвестен, поэтому галерея и версии из каталога недоступны.":"The source of the file is unknown, so the gallery and catalog versions are not available.","Исходный код":"Source code","Ищу…":"Searching…","Как ваниль":"Like vanilla","Каменные кнопки, блок земли с травой":"Stone buttons, block of land with grass","Карты и информация":"Maps and information","Категории CurseForge не найдены":"CurseForge categories not found","Квесты":"Quests","Киберпанк":"Cyberpunk","Клиент:":"Client:","Кнопка «Играть»":"Play button","Кнопки, выделение, значки":"Buttons, highlighting, icons","Код двухфакторной защиты":"Two-factor security code","Код комнаты":"Room code","Копировать":"Copy","Копирую…":"I'm copying...","Копия сборки":"Instance copy","Копия создана":"Copy created","Копия сохранена:":"Copy saved:","Кружащиеся осенние листья":"Swirling autumn leaves","Лепестки сакуры и тёплое свечение":"Sakura petals and warm glow","Лес":"Forest","Лето":"Summer","Лицензия:":"License:","Любая версия":"Any version","Любой загрузчик":"Any mod loader","Лёгкие":"Lungs","Лёгкие фоновые эффекты для стандартного стиля: нельзя сочетать со стилем: сначала выбери «Стандартный» стиль. Они не мешают кликам и останавливаются, когда окно свёрнуто. Если включено «Уменьшение движения» в Windows, показывается неподвижный кадр.":"Light background effects for the standard style: cannot be combined with the style: first select the “Standard” style. They do not interfere with clicks and stop when the window is minimized. When Reduce Motion is enabled in Windows, a still frame is shown.","Магия":"Magic","Майнкрафт":"Minecraft","Механики":"Mechanics","Мини-игры":"Mini games","Минимализм":"Minimalism","Мир «":"World \"","Мир для друзей":"A world for friends","Мир удалён":"The world is removed","Миров пока нет":"There are no worlds yet","Миры":"Worlds","Миры, моды, настройки":"Worlds, mods, settings","Мобы":"Mobs","Модов пока нет":"No mods yet","Моды":"Mods","Моды работают только с загрузчиком. Ни у одной сборки он не выбран — открой сборку, вкладка «Настройки».":"Mods only work with the mod loader. It is not selected for any instance - open the instance, “Settings” tab.","Моды, шейдеры, ресурспаки и готовые сборки с Modrinth и CurseForge":"Mods, shaders, resource packs and ready-made instances from Modrinth and CurseForge","Можно переопределить в настройках каждой сборки.":"Can be overridden in the settings of each instance.","Моя библиотека":"My library","Мультиплеер":"Multiplayer","Мультяшные":"cartoon","Мы готовим ATL Launcher к проверке для работы со входом Microsoft. На время проверки вход через Ely.by и запуск сборок временно недоступны. Сохранённые аккаунты, сборки, моды и миры не удаляются. После завершения проверки мы сообщим о дальнейших изменениях здесь, в новостях.":"We are preparing ATL Launcher for testing to work with Microsoft login. During testing, logging in through Ely.by and launching instances are temporarily unavailable. Saved accounts, instances, mods and worlds are not deleted. Once the review is complete, we will announce further changes here in the news.","На сайте":"On the website","Надеть":"Put on","Нажми F2 в игре, и снимок появится здесь с названием сборки.":"Press F2 in game and the snapshot will appear here with the name of the instance.","Назад к списку":"Back to list","Название":"Name","Название копии":"Copy name","Найден открытый мир на порту":"Found an open world on the port","Найдена версия":"Version found","Найдено обновлений:":"Updates found:","Найти":"Find","Найти сборку":"Find instance","Например, 1.20.1":"For example, 1.20.1","Например, Notch":"For example, Notch","Например, Выживание":"For example, Survival","Настройки":"Settings","Настройки сохранены":"Settings saved","Начни с аккаунта":"Start with an account","Не получилось загрузить версии":"Failed to download versions","Не получилось загрузить каталог":"Failed to load catalog","Не получилось загрузить скриншоты":"Failed to load screenshots","Не получилось открыть страницу":"Could not open the page","Не удалось загрузить данные":"Failed to load data","Не удалось загрузить новости":"Failed to load news","Не удалось загрузить список версий:":"Failed to load version list:","Не удалось обработать картинку":"Failed to process the image","Не удалось прочитать картинку":"Couldn't read the picture","Не удалось скопировать":"Failed to copy","Не удалось скопировать — выдели текст вручную":"Failed to copy - select text manually","Не удалось скопировать. Используй «В «Изображения»».":"Failed to copy. Use \"In \"Images\"\".","Недавние":"Recent","Нельзя включить сезон или праздник вместе со стилем. Сначала выбери «Стандартный» стиль.":"You cannot include a season or holiday along with a style. First, select the \"Standard\" style.","Нельзя включить стиль вместе с сезоном или праздником. Сначала выбери «Без эффектов» в разделе «Сезоны и праздники».":"You cannot incorporate style with a season or holiday. First, select “No Effects” under “Seasons and Holidays.”","Необязательно. Если ключ уже встроен в лаунчер, оставь поле пустым. Свой бесплатный ключ: console.curseforge.com → API keys.":"Optional. If the key is already built into the launcher, leave the field blank. Your free key: console.curseforge.com → API keys.","Неон, срезанные углы и жёлтые акценты":"Neon, cut corners and yellow accents","Нет связи с лаунчером. Возможно, он был закрыт — запусти его снова.":"There is no connection with the launcher. It may have been closed - open it again.","Ник игрока Minecraft":"Minecraft player nickname","Ник или e-mail":"Nick or email","Ничего не найдено":"Nothing found","Ничего не нашлось":"Nothing found","Новая":"New","Новая сборка":"New instance","Новости":"News","Новые":"New","Новый год":"New Year","Нужен аккаунт Microsoft":"Microsoft account required","Обзор":"Overview","Обновить":"Update","Обновить все (":"Update all (","Обновить и перезапустить":"Update and restart","Обновления":"Updates","Обновлено модов:":"Updated mods:","Обновлён:":"Updated:","Обновлённые":"Updated","Общая":"General","Общая,":"General,","Общая:":"General:","Обычные (Steve)":"Regular (Steve)","Обычные руки":"Classic arms","Обычный вид":"Normal view","Океан":"Ocean","Они появятся после первого запуска игры.":"They will appear after the first launch of the game.","Опасная зона":"Danger zone","Описание":"Description","Описания изменений нет.":"There are no descriptions of changes.","Описания нет.":"No description.","Оптимизация":"Optimization","Осень":"Autumn","Основной цвет":"Main color","Оставь пустым — лаунчер сам скачает нужную Java.":"Leave it empty - the launcher will download the required Java itself.","Остальные оттенки подбираются сами":"The remaining shades are selected independently","Остановить":"Stop","Открой Minecraft: в «Сетевой игре» появится мир":"Open Minecraft: a world will appear in Multiplayer","Открой страницу и введи этот код. Войди в аккаунт, на котором куплен Minecraft.":"Open the page and enter this code. Log in to the account you used to purchase Minecraft.","Открылась страница Microsoft. Войди там в аккаунт, на котором куплен Minecraft. Пароль вводится на сайте Microsoft, лаунчер его не видит.":"The Microsoft page opened. Log in to the account you used to purchase Minecraft. The password is entered on the Microsoft website, the launcher does not see it.","Открыть":"Open","Открыть на GitHub":"Open on GitHub","Открыть настройки":"Open settings","Открыть папку":"Open folder","Открыть скриншот":"Open screenshot","Открыть страницу":"Open page","Открыть страницу снова":"Open page again","Открыть:":"Open:","Отмена":"Cancel","Отправь код другу. Он вставит его на вкладке «Сеть» и нажмёт «Подключиться».":"Send the code to a friend. He will paste it into the Network tab and click Connect.","Отпусти .jar-файлы, чтобы добавить моды":"Release .jar files to add mods","Отпусти .mrpack или .zip, чтобы импортировать сборку":"Drop .mrpack or .zip to import the instance","Ошибка":"Error","Ошибки":"Errors","Память":"Memory","Память по умолчанию, МБ":"Default memory, MB","Память, МБ":"Memory, MB","Папка":"Folder","Папка данных":"Data folder","Папка игры":"Game folder","Папка сохранений":"Save folder","Папка экспорта":"Export folder","Пароль":"Password","Парящие сердечки и розовое свечение":"Floating hearts and pink glow","Перезапускаю лаунчер…":"I restart the launcher...","Перетащи сюда .jar-файлы или найди моды на вкладке «Добавить».":"Drag and drop .jar files here or find mods in the Add tab.","Плащ":"Cape","Плащ надет":"Cape is on","Плащ снят":"Cape removed","По времени игры":"By game time","По датам":"By dates","По загрузкам":"By downloads","По имени":"By name","По релевантности":"By relevance","Повторить":"Repeat","Подготовка…":"Preparation…","Поддержать":"Support","Поддержать на Boosty":"Support on Boosty","Поддержать проект":"Support the project","Поддержать проект на Boosty":"Support the project on Boosty","Подключаюсь…":"Connecting...","Подключиться":"Connect","Подключиться к другу":"Connect with a friend","Подтвердить":"Confirm","Подходящих версий нет":"There are no suitable versions","Поиск по сборкам":"Search by instances","Пока нет скриншотов":"No screenshots yet","Пока ничего нет":"There's nothing yet","Пока пусто":"Empty for now","Показаны версии для":"Versions shown for","Показывать снапшоты":"Show snapshots","Полуреалистичные":"Semi-realistic","Получить ключ":"Get the key","Попробовать снова":"Try again","Попробуй другой запрос или сбрось фильтры.":"Try another request or reset your filters.","Попробуй другой запрос или смени фильтр.":"Try another query or change the filter.","Попыток войти без открытого мира:":"Attempts to enter without an open world:","Порт вручную":"Port manually","Последний запуск":"Last run","Последняя (рекомендуется)":"Latest (recommended)","Предыдущая страница":"Previous page","Предыдущий":"Previous","Приключения":"Adventures","Применить":"Apply","Проверить обновления":"Check for updates","Проверка ещё не выполнялась.":"No update check has been performed yet.","Проверяю…":"I'm checking...","Продолжить":"Continue","Проклятое":"Damn","Пустая картинка":"Blank picture","Путь к Java":"Path to Java","Раздел со скинами ещё готовится. Когда он появится, это будет в обновлении лаунчера.":"The section with skins is still being prepared. When it appears it will be in a launcher update.","Разделы настроек":"Settings sections","Разное":"Miscellaneous","Реализм":"Realism","Реалистичные":"Realistic","Редстоун":"Redstone","Резервная копия":"Backup","Релиз":"Release","Ресурспаки":"Resource packs","Розово-фиолетовый закат, сетка и закатное солнце":"Pink purple sunset, mesh and setting sun","Руки":"Hands","Русский":"Russian","Сакура":"Sakura","Сборка":"Instance","Сборка «":"Instance \"","Сборка не найдена":"Instance not found","Сборка удалена":"Instance deleted","Сборка установлена, но её картинку скачать не удалось.":"The instance is installed, but its image could not be downloaded.","Сборки":"Modpacks","Сбросить":"Reset","Сбросить (":"Reset (","Сбросить на стандартные":"Reset to default","Сбросить на стандартный":"Reset to standard","Сбросить скин?":"Reset skin?","Сведения":"Details","Светлая":"Light","Свои цвета":"Your colors","Свой ключ API CurseForge":"Your CurseForge API key","Своя картинка":"Your own picture","Своя картинка загружена":"Your image has been uploaded","Своя картинка обрежется до квадрата":"Your image will be cropped to a square","Связываюсь с Microsoft…":"Contacting Microsoft...","Связь потеряна":"Lost connection","Сделать копию":"Make a copy","Сезоны и праздники":"Seasons and holidays","Сейчас надет скин с":"Currently wearing skin with","Сейчас надет стандартный скин":"Currently wearing the standard skin","Сейчас:":"Now:","Сервер версий не ответил. Проверь интернет и попробуй снова.":"The version server did not respond. Check the internet and try again.","Сервер:":"Server:","Серые объёмные кнопки, бирюзовый рабочий стол":"Gray volumetric buttons, turquoise desktop","Сеть":"Net","Синие заголовки, бежевые окна, зелёная кнопка «Пуск»":"Blue headers, beige windows, green start button","Скачать на сайте":"Download on the website","Скачиваю…":"Downloading...","Скин":"Skin","Скин «":"Skin \"","Скин аккаунта Ely.by меняется на сайте ely.by.":"The Ely.by account skin changes on the ely.by website.","Скин добавится в твою библиотеку, потом его можно надеть.":"The skin will be added to your library, then you can equip it.","Скин добавлен в библиотеку":"Skin added to library","Скин игрока":"Player skin","Скин лицензионного аккаунта хранится у Mojang, поэтому его можно менять только после входа через Microsoft.":"The licensed account skin is stored by Mojang, so it can only be changed after logging in through Microsoft.","Скин сброшен":"Skin reset","Скин сохранён в библиотеку":"Skin saved to library","Скин удалён из библиотеки":"Skin removed from library","Скины":"Skins","Скины Ely.by":"Skins Ely.by","Скопировано":"Copied","Скопировать код":"Copy code","Скоро":"Soon","Скриншот скопирован":"Screenshot copied","Скриншот удалён":"Screenshot deleted","Скриншоты":"Screenshots","Сланец":"Slate","Следить":"Track","Следующая страница":"Next page","Следующий":"Next","Сложные":"Complex","Смена скина прямо из лаунчера":"Change skin directly from the launcher","Снаряжение":"Equipment","Сначала войди через Microsoft":"Login with Microsoft first","Сначала создай сборку, в которую поставить это.":"First, create an instance to put this in.","Сначала укажи версию Minecraft":"First specify your Minecraft version","Снег, гирлянда сверху и золотые искры":"Snow, garland on top and golden sparks","Снимки":"Pictures","Совместимость":"Compatibility","Современные":"Modern","Современный тёмный вид ATL Launcher":"Modern dark look of ATL Launcher","Создай первую или импортируй готовую с Modrinth.":"Create your first one or import one from Modrinth.","Создан:":"Created by:","Создать":"Create","Создать комнату":"Create a room","Создать копию":"Create a copy","Создать сборку":"Create instance","Создаю комнату…":"I'm creating a room...","Создаю сборку «":"I am creating an instance \"","Сортировка":"Sorting","Сохранено":"Saved","Сохранено:":"Saved:","Сохранить":"Save","Сохранить в библиотеку":"Save to library","Социальное":"Social","Средневековье":"Middle Ages","Ссылки":"Links","Ставлю…":"Installing…","Стандартный":"Standard","Старая бумага, засечки и чёрная печать":"Old paper, serifs and black stamp","Стеклянные панели с размытием, голубое небо":"Glass panels with blur, blue sky","Стиль оформления":"Design style","Стимпанк":"Steampunk","Структуры":"Structures","Твики":"Tweaks","Твоя комната открыта":"Your room is open","Теги":"Tags","Текст":"Text","Текущий скин":"Current skin","Тематические":"Thematic","Терминал":"Terminal","Тетрадь":"Notebook","Тетрадь в клетку, синяя ручка и маркер":"Checked notebook, blue pen and marker","Технологии":"Technologies","Тихий снегопад и ледяные блики по углам":"Quiet snowfall and icy glare in the corners","Только если она включена":"Only if it's enabled","Только что":"Just now","Тонкие (Alex)":"Thin (Alex)","Тонкие руки":"Slim arms","Транспорт":"Transport","Туман, искры и летучие мыши":"Fog, sparks and bats","Ты в комнате":"You're in the room","Ты хост: друзья зайдут в твой мир. Нужен интернет.":"You are the host: friends will come into your world. Internet required.","У проекта нет описания.":"The project has no description.","У сборки не выбран загрузчик, поэтому моды установить нельзя. Выбери Fabric, Quilt, Forge или NeoForge на вкладке «Настройки». Ресурспаки и шейдеры ставятся и так.":"The instance does not have a mod loader selected, so mods cannot be installed. Select Fabric, Quilt, Forge or NeoForge from the Settings tab. Resource packs and shaders are installed the same way.","У тебя последняя версия":"You have the latest version.","У тебя последняя версия.":"You have the latest version.","У тебя эта версия":"Current version","УДАЛИТЬ":"DELETE","Убрать аккаунт":"Remove account","Убрать тег":"Remove tag","Удалено папок:":"Deleted folders:","Удалить":"Delete","Удалить все данные?":"Delete all data?","Удалить все данные…":"Delete all data...","Удалить всё":"Delete everything","Удалить мир":"Delete world","Удалить мир?":"Delete world?","Удалить мод?":"Delete the mod?","Удалить сборку":"Delete instance","Удалить сборку?":"Delete the instance?","Удалить скриншот?":"Delete screenshot?","Удаляет все папки лаунчера: сборки, миры, моды, скриншоты, скачанную Java и кэш. Настройки и аккаунты остаются. Это нельзя отменить.":"Deletes all launcher folders: instances, worlds, mods, screenshots, downloaded Java and cache. Settings and accounts remain. This cannot be undone.","Удаляю…":"I'm deleting...","Упаковываю…":"Packing...","Управление":"Control","Установить":"Install","Установить «":"Install \"","Установить…":"Install…","Установка берёт последнюю подходящую версию.":"The installation takes the latest suitable version.","Установлена:":"Installed:","Установлено":"Installed","Установлено:":"Installed:","Утилиты":"Utilities","Файл logs/latest.log с прошлого запуска":"Logs/latest.log file from last run","Фермерство":"Farming","Фильтр по названию":"Filter by title","Фон":"Background","Фэнтези":"Fantasy","Хранение":"Storage","Хэллоуин":"Halloween","Цвет главной кнопки":"Main button color","Цвет надписей":"Lettering color","Цвета сброшены":"Colors are reset","Цветовые темы":"Color themes","Четыре оттенка зелёного, как на экране старой консоли":"Four shades of green, like the screen of an old console","Что нового в ATL Launcher: изменения в каждой версии":"What's new in ATL Launcher: changes in each version","Чтобы играть,":"To play","Шейдеры":"Shaders","Шрифты":"Fonts","Щелчки кнопок, сигналы об успехе и ошибке. У каждого стиля свои звуки: в Windows XP, Windows 98, терминале, Майнкрафте и Aero они подстраиваются под стиль.":"Button clicks, success and error signals. Each style has its own sounds: in Windows XP, Windows 98, Terminal, Minecraft and Aero they adapt to the style.","Экономика":"Economy","Экспорт в .zip":"Export to .zip","Экспортировано:":"Exported:","Экспортировать":"Export","Язык":"Language","Язык интерфейса":"Interface language","августа":"August","апреля":"April","большими буквами:":"in capital letters:","все сборки, миры, моды, скриншоты":"all instances, worlds, mods, screenshots","декабря":"December","день":"day","для":"For","дней":"days","дня":"day","добавь аккаунт":"add an account","есть обновление":"there is an update","зависимостей":"dependencies","зависимости":"dependencies","зависимость":"dependency","и ещё":"and more","июля":"July","июня":"June","картинка":"picture","марта":"March","мая":"May","меньше минуты":"less than a minute","мин":"min","мин назад":"min ago","мир":"world","мира":"worlds","миров":"worlds","млн":"million","мод не скачан":"mod not downloaded","мода не скачано":"mods not downloaded","модов не скачано":"mods not downloaded","назад":"ago","например, -XX:+UseG1GC":"for example -XX:+UseG1GC","не нужен":"not needed","нет":"No","нет версий":"no versions","ноября":"November","нужен":"needed","обычными":"classic","октября":"October","по желанию":"optional","подписчиков":"subscribers","руками":"arms","сборка":"instance","сборки":"instances","сборок":"instances","сентября":"September","скачиваний":"downloads","скоро":"soon","скриншот":"screenshot","скриншота":"screenshot","скриншотов":"screenshots","тонкими":"slim","тыс.":"thousand","февраля":"February","ч назад":"hours ago","января":"January","— нужен загрузчик":"- need a mod loader"};
const loc = text => S.theme?.lang === "en" ? (STATIC_TRANSLATIONS[text] || text) : text;
const KEEP_KEYS = ['lang', 'event', 'sound', 'news_seen', 'br_limit'];
const fxKeep = () => { const t = S.theme || {}, o = {}; KEEP_KEYS.forEach(k => { if (t[k]) o[k] = t[k]; }); return o; };
const saveThemeSoon = debounce(() => {
  api('settings.set', { theme: S.theme || {} }).then(d => { S.st.settings = d.settings; }).catch(e => toast(e.message, 'error'));
}, 400);
function setTheme(t, save = true) { S.theme = t; document.documentElement.lang = t.lang || 'ru'; applyTheme(t); if (save) saveThemeSoon(); }

/* ====================== настройки ====================== */
const SET_TABS = [['game', 'Игра', 'sliders'], ['accounts', 'Аккаунты и сервисы', 'globe'], ['look', 'Внешний вид', 'shirt'], ['data', 'Данные', 'folder'], ['about', 'Обновления', 'refresh']];
function settingsHTML() {
  const s = S.st.settings, tab = S.setTab || 'game';
  const f = (id, label, val, hint = '', type = 'text', ph = '') => `<label class="fld"><span>${label}</span><input type="${type}" id="${id}" value="${esc(val)}" placeholder="${esc(ph)}">${hint ? `<small>${hint}</small>` : ''}</label>`;
  let body = '';
  if (tab === 'game') {
    body = `<section class="panel"><h2 class="sec">${tr('Язык','Language')}</h2><label class="fld"><span>${tr('Язык интерфейса','Interface language')}</span><select id="launcher-language"><option value="ru" ${(S.theme?.lang || 'ru') === 'ru' ? 'selected' : ''}${tr(">Русский</option><option value=\"en\" ",">Russian</option><option value=\"en\" ")}${S.theme?.lang === 'en' ? 'selected' : ''}>English</option></select></label></section><section class="panel"><h2 class="sec">${tr('Игра','Game')}</h2>${f('st-ram', tr("Память по умолчанию, МБ","Default memory, MB"), s.ram_mb, tr("Можно переопределить в настройках каждой сборки.","Can be overridden in the settings of each instance."), 'number')}
      ${f('st-java', tr("Путь к Java","Path to Java"), s.java_path, tr("Оставь пустым — лаунчер сам скачает нужную Java.","Leave it empty - the launcher will download the required Java itself."), 'text', tr("Автоматически","Automatically"))}</section>`;
  } else if (tab === 'accounts') {
    body = `<section class="panel"><h2 class="sec">CurseForge</h2>${f('st-cf', tr("Свой ключ API CurseForge","Your CurseForge API key"), s.cf_api_key || '', tr("Необязательно. Если ключ уже встроен в лаунчер, оставь поле пустым. Свой бесплатный ключ: console.curseforge.com → API keys.","Optional. If the key is already built into the launcher, leave the field blank. Your free key: console.curseforge.com → API keys."), 'text')}</section>`;
  } else if (tab === 'look') {
    const t = S.theme || {}, c = themeBase(t);
    const row = (key, label, hint) => `<div class="color-row"><div><b>${label}</b><small>${hint}</small></div><input type="color" id="th-${key}" value="${esc(c[key] || (key === 'text' ? (lumOf(c.bg) > .45 ? '#1b1e2b' : '#e9eaf2') : '#000000'))}" aria-label="${label}"></div>`;
    const stTile = ([id, p]) => `<button class="preset ${(t.style || '') === id && !t.preset && !t.accent && !t.play && !t.bg && !t.text ? 'on' : ''}" data-act="theme-style" data-id="${id}" title="${esc(loc(p.desc))}"><div class="pv" style="background:${p.bg}"><i style="background:${p.accent}"></i><i style="background:${p.play}"></i></div><span>${esc(loc(p.name))}</span></button>`;
    const tile = ([id, p]) => `<button class="preset ${!t.style && t.preset === id && !t.accent && !t.play && !t.bg && !t.text ? 'on' : ''}" data-act="theme-preset" data-id="${id}"><div class="pv" style="background:${p.bg}"><i style="background:${p.accent}"></i><i style="background:${p.play}"></i></div><span>${p.emoji ? p.emoji + ' ' : ''}${esc(loc(p.name))}</span></button>`;
        body = `${tr("<section class=\"panel\"><h2 class=\"sec\">Звуки</h2>\n        <div class=\"color-row\"><div><b>Звуки интерфейса</b><small>Щелчки кнопок, сигналы об успехе и ошибке. У каждого стиля свои звуки: в Windows XP, Windows 98, терминале, Майнкрафте и Aero они подстраиваются под стиль.</small></div><label class=\"sw\"><input type=\"checkbox\" data-act=\"sound-toggle\" ","<section class=\"panel\"><h2 class=\"sec\">Sounds</h2>\n        <div class=\"color-row\"><div><b>Interface sounds</b><small>Button clicks, success and error signals. Each style has its own sounds: in Windows XP, Windows 98, Terminal, Minecraft and Aero they adapt to the style.</small></div><label class=\"sw\"><input type=\"checkbox\" data-act=\"sound-toggle\" ")}${(S.theme || {}).sound === 'off' ? '' : 'checked'}${tr("><i></i></label></div></section>\n      <section class=\"panel\"><h2 class=\"sec\">Стиль оформления</h2><div class=\"presets\">","><i></i></label></div></section>\n      <section class=\"panel\"><h2 class=\"sec\">Design style</h2><div class=\"presets\">")}${Object.entries(STYLES).map(stTile).join('')}</div>
        <p class="hint" style="margin-top:10px">${esc(loc((STYLES[t.style || ''] || STYLES['']).desc))}${tr(". Стиль меняет не только цвета, но и шрифты, кнопки и рамки. Стиль нельзя сочетать с сезоном или праздником: сначала выключи эффект.</p></section>\n      <section class=\"panel\"><h2 class=\"sec\">Цветовые темы</h2><div class=\"presets\">",". The style changes not only the colors, but also the fonts, buttons and frames. The style cannot be combined with the season or holiday: first turn off the effect.</p></section>\n      <section class=\"panel\"><h2 class=\"sec\">Color themes</h2><div class=\"presets\">")}${Object.entries(THEMES).map(tile).join('')}${tr("</div></section>\n      <section class=\"panel\"><h2 class=\"sec\">Сезоны и праздники</h2>\n        <div class=\"colors\">","</div></section>\n      <section class=\"panel\"><h2 class=\"sec\">Seasons and holidays</h2>\n        <div class=\"colors\">")}${[['', '🚫', tr("Без эффектов","No effects"), tr("Обычный вид","Normal view")], ['auto', '📅', tr("По датам","By dates"), 'Сейчас: ' + loc(EVENTS[currentHoliday() || currentSeason()].name) + '. Праздник включается сам, в остальное время действует текущий сезон.'], ...Object.entries(EVENTS).map(([id, e]) => [id, e.emoji, loc(e.name), loc(e.desc)])].map(([id, em, name, desc]) => `<label class="color-row" style="cursor:pointer"><div><b>${em} ${esc(name)}</b><small>${esc(desc)}</small></div><input type="radio" name="th-event" id="th-event-${id || 'off'}" ${(t.event || '') === id ? 'checked' : ''}></label>`).join('')}${tr("</div>\n        <p class=\"hint\" style=\"margin-top:10px\">Лёгкие фоновые эффекты для стандартного стиля: нельзя сочетать со стилем: сначала выбери «Стандартный» стиль. Они не мешают кликам и останавливаются, когда окно свёрнуто. Если включено «Уменьшение движения» в Windows, показывается неподвижный кадр.</p></section>\n      <section class=\"panel\"><h2 class=\"sec\">Свои цвета</h2><div class=\"colors\">\n        ","</div>\n        <p class=\"hint\" style=\"margin-top:10px\">Light background effects for the standard style: cannot be combined with the style: first select the “Standard” style. They do not interfere with clicks and stop when the window is minimized. When Reduce Motion is enabled in Windows, a still frame is shown.</p></section>\n      <section class=\"panel\"><h2 class=\"sec\">Your colors</h2><div class=\"colors\">\n        ")}${row('accent', tr("Основной цвет","Main color"), tr("Кнопки, выделение, значки","Buttons, highlighting, icons"))}
        ${row('play', tr("Кнопка «Играть»","Play button"), tr("Цвет главной кнопки","Main button color"))}
        ${row('bg', tr("Фон","Background"), tr("Остальные оттенки подбираются сами","The remaining shades are selected independently"))}
        ${row('text', tr("Текст","Text"), tr("Цвет надписей","Lettering color"))}${tr("</div>\n        <div style=\"margin-top:16px\"><button class=\"btn sm\" data-act=\"theme-reset\">Сбросить на стандартные</button></div>\n        <p class=\"hint\" style=\"margin-top:10px\">Изменения применяются сразу и запоминаются.</p></section>","</div>\n        <div style=\"margin-top:16px\"><button class=\"btn sm\" data-act=\"theme-reset\">Reset to default</button></div>\n        <p class=\"hint\" style=\"margin-top:10px\">Changes are applied immediately and remembered.</p></section>")}`;
  } else if (tab === 'about') {
    const u = S.upd || {};
    body = `${tr("<section class=\"panel support-panel\"><h2 class=\"sec\">Поддержать проект</h2><p class=\"hint\">ATL Launcher делается в свободное время. Если лаунчер пригодился, можно поддержать его на Boosty.</p>\n      <div style=\"margin-top:14px\"><button class=\"btn primary\" data-act=\"open-url\" data-url=\"https://boosty.to/kingo0offf\">","<section class=\"panel support-panel\"><h2 class=\"sec\">Support the project</h2><p class=\"hint\">ATL Launcher is made in my free time. If the launcher is useful, you can support it on Boosty.</p>\n      <div style=\"margin-top:14px\"><button class=\"btn primary\" data-act=\"open-url\" data-url=\"https://boosty.to/kingo0offf\">")}${ic('heart', 15)}${tr(" Поддержать на Boosty</button></div></section>\n      <section class=\"panel\"><h2 class=\"sec\">Версия</h2><p>Установлена: <b>"," Support on Boosty</button></div></section>\n      <section class=\"panel\"><h2 class=\"sec\">Version</h2><p>Installed: <b>")}${esc(S.st.version)}</b></p>
      <p class="hint" style="margin-top:6px">${u.error ? esc(u.error) : u.available ? tr('Доступна новая версия: <b>', 'New version available: <b>') + esc(u.latest) + '</b>' : u.checked ? tr("У тебя последняя версия.","You have the latest version.") : tr("Проверка ещё не выполнялась.","No update check has been performed yet.")}</p>
      ${u.available && u.notes ? `<p class="hint" style="margin-top:8px;white-space:pre-wrap">${esc(u.notes)}</p>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
        <button class="btn" data-act="update-check" ${u.busy ? 'disabled' : ''}>${ic('refresh', 15)}${tr(" Проверить обновления</button>\n        "," Check for updates</button>\n        ")}${u.available ? `<button class="btn primary" data-act="update-install" ${u.busy ? 'disabled' : ''}>${u.busy === 'install' ? tr("Скачиваю…","Downloading...") : tr("Обновить и перезапустить","Update and restart")}</button>` : ''}</div></section>`;
  } else {
    body = `${tr("<section class=\"panel\"><h2 class=\"sec\">Данные</h2><p class=\"hint\" style=\"margin-bottom:12px;overflow-wrap:anywhere\">","<section class=\"panel\"><h2 class=\"sec\">Data</h2><p class=\"hint\" style=\"margin-bottom:12px;overflow-wrap:anywhere\">")}${esc(S.st.data_dir)}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn sm" data-act="open-app" data-what="data">${ic('folder', 15)}${tr(" Папка данных</button><button class=\"btn sm\" data-act=\"open-app\" data-what=\"exports\">"," Data folder</button><button class=\"btn sm\" data-act=\"open-app\" data-what=\"exports\">")}${ic('folder', 15)}${tr(" Папка экспорта</button></div></section>\n      <section class=\"panel wipe-zone\"><h2 class=\"sec\">Опасная зона</h2>\n        <p class=\"hint\">Удаляет все папки лаунчера: сборки, миры, моды, скриншоты, скачанную Java и кэш. Настройки и аккаунты остаются. Это нельзя отменить.</p>\n        <div style=\"margin-top:12px\"><button class=\"btn danger\" data-act=\"wipe-data\">"," Export folder</button></div></section>\n      <section class=\"panel wipe-zone\"><h2 class=\"sec\">Danger zone</h2>\n        <p class=\"hint\">Deletes all launcher folders: instances, worlds, mods, screenshots, downloaded Java and cache. Settings and accounts remain. This cannot be undone.</p>\n        <div style=\"margin-top:12px\"><button class=\"btn danger\" data-act=\"wipe-data\">")}${ic('trash', 15)}${tr(" Удалить все данные…</button></div></section>"," Delete all data...</button></div></section>")}`;
  }
  const saves = tab === 'game' || tab === 'accounts';
  return `${tr("<div class=\"page\"><div class=\"page-head\"><div><h1>Настройки</h1><p class=\"sub\">Версия ","<div class=\"page\"><div class=\"page-head\"><div><h1>Settings</h1><p class=\"sub\">Version ")}${esc(S.st.version)}</p></div><div class="head-actions">${saves ? tr("<button class=\"btn primary\" data-act=\"save-app-settings\">Сохранить</button>","<button class=\"btn primary\" data-act=\"save-app-settings\">Save</button>") : ''}${tr("</div></div>\n    <div class=\"set-wrap\"><nav class=\"set-nav\" aria-label=\"Разделы настроек\">","</div></div>\n    <div class=\"set-wrap\"><nav class=\"set-nav\" aria-label=\"Settings sections\">")}${SET_TABS.map(([id, label, icon]) => `<button class="${tab === id ? 'on' : ''}" data-act="set-tab" data-tab="${id}">${ic(icon, 18)}${loc(label)}${id === 'about' && S.upd && S.upd.available ? tr("<i class=\"tab-dot\" title=\"Есть обновление\"></i>","<i class=\"tab-dot\" title=\"There is an update\"></i>") : ''}</button>`).join('')}</nav>
    <div class="set-body">${body}${tab === 'game' ? `<section class="panel"><h2 class="sec">${tr('Конфиденциальность','Privacy')}</h2><p class="hint">${tr('Как лаунчер использует и хранит данные, и как их удалить.','How the launcher uses and stores data and how to delete it.')}</p><button class="btn" style="margin-top:12px" data-act="open-link" data-url="https://github.com/Kingo0off/ATL-Launcher/blob/main/PRIVACY.md">${ic('link', 15)} ${tr('Политика конфиденциальности','Privacy policy')}</button></section>` : ''}</div></div></div>`;
}

/* ====================== сеть: комнаты ====================== */
function networkHTML() {
  return `<div class="page atl-network">
    <div class="page-head"><div><h1>${tr('Сеть','Network')}</h1>
      <p class="sub">${tr('Играйте вместе по сети без настройки роутера и без VPN','Play together without port forwarding or a VPN')}</p></div></div>
    <div class="atl-net-grid"><div id="net-box" class="atl-stack"><span class="spin"></span></div>
    <aside id="atl-friends" class="atl-stack" aria-label="ATL Friends"><span class="spin"></span></aside></div></div>`;
}
async function loadNetwork(st) {
  const box = $('#net-box'); if (!box) return;
  const seq=S.netSeq=(S.netSeq||0)+1;
  let d;
  try { d = st || await api('room.status'); } catch (e) { box.innerHTML = `<p class="err-text">${esc(e.message)}</p>`; return; }
  if (!box.isConnected || seq!==S.netSeq) return;
  const joined = d.mode==='guest'&&d.status!=='lost'?d.code:'';
  if(S.joinedRoom!==joined){S.joinedRoom=joined;drawFriends()}
  // Страница обновляется само, но только если что-то изменилось и пока ты не печатаешь.
  const sig = JSON.stringify([d.mode, d.status, d.peers, d.world_port, d.refused, d.error, d.listen_port, d.manual_port]);
  const typing = document.activeElement && ['net-port', 'net-code'].includes(document.activeElement.id);
  if (st === undefined && (sig === S.netSig || typing)) { clearTimeout(S.netTimer); if (d.mode) S.netTimer = setTimeout(() => { if (route().name === 'network') loadNetwork(); }, 2500); return; }
  S.netSig = sig;
  const how = `${tr("<p class=\"hint\">Игра идёт напрямую между компьютерами (шифруется), а если не получается, через публичный сервер-посредник. Работает только для Minecraft. Все должны быть на одной и той же версии игры.</p>","<p class=\"hint\">The game runs directly between computers (encrypted), and if that doesn’t work, through a public intermediary server. Only works for Minecraft. Everyone must be on the same version of the game.</p>")}`;
  if (d.mode === 'host') {
    const wp = d.world_port;
    box.innerHTML = `${tr("<section class=\"panel\"><h2 class=\"sec\">Твоя комната открыта</h2>\n      <p class=\"hint\" style=\"margin-bottom:10px\">Отправь код другу. Он вставит его на вкладке «Сеть» и нажмёт «Подключиться».</p>\n      <div class=\"code-box\" style=\"font-size:15px;overflow-wrap:anywhere;user-select:all\">","<section class=\"panel\"><h2 class=\"sec\">Your room is open</h2>\n      <p class=\"hint\" style=\"margin-bottom:10px\">Send the code to a friend. He will paste it into the Network tab and click Connect.</p>\n      <div class=\"code-box\" style=\"font-size:15px;overflow-wrap:anywhere;user-select:all\">")}${esc(d.code)}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn primary" data-act="copy-text" data-text="${esc(d.code)}">${ic('copy', 15)}${tr(" Скопировать код</button><button class=\"btn\" data-act=\"net-leave\">Закрыть комнату</button></div>\n      <p style=\"margin-top:14px\">Друзей подключено: <b>"," Copy code</button><button class=\"btn\" data-act=\"net-leave\">Close the room</button></div>\n      <p style=\"margin-top:14px\">Friends connected: <b>")}${d.peers}${tr("</b></p></section>\n      <section class=\"panel\"><h2 class=\"sec\">Мир для друзей</h2>\n      ","</b></p></section>\n      <section class=\"panel\"><h2 class=\"sec\">A world for friends</h2>\n      ")}${wp ? `${tr("<p>Найден открытый мир на порту <b>","<p>Found an open world on the port <b>")}${wp}${tr("</b>. Друзья попадут в него.</p>","</b>. Friends will get into it.</p>")}` : `${tr("<p class=\"hint\">Запусти игру, открой свой мир и в меню паузы нажми «Открыть для сети». Лаунчер сам найдёт порт. Если игра запущена не из лаунчера, впиши порт вручную.</p>","<p class=\"hint\">Start the game, open your world and in the pause menu click “Open for the network”. The launcher will find the port itself. If the game is not launched from the launcher, enter the port manually.</p>")}`}${tr("\n      <div style=\"display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;align-items:center\"><input type=\"number\" id=\"net-port\" min=\"1024\" max=\"65535\" placeholder=\"Порт вручную\" value=\"","\n      <div style=\"display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;align-items:center\"><input type=\"number\" id=\"net-port\" min=\"1024\" max=\"65535\" placeholder=\"Port manually\" value=\"")}${d.manual_port || ''}${tr("\" style=\"max-width:180px\"><button class=\"btn sm\" data-act=\"net-port\">Применить</button></div>\n      ","\" style=\"max-width:180px\"><button class=\"btn sm\" data-act=\"net-port\">Apply</button></div>\n      ")}${d.refused ? `${tr("<p class=\"err-text\" style=\"margin-top:10px\">Попыток войти без открытого мира: ","<p class=\"err-text\" style=\"margin-top:10px\">Attempts to enter without an open world: ")}${d.refused}${tr(". Открой мир для сети.</p>",". Open up the world to the network.</p>")}` : ''}</section>${how}`;
  } else if (d.mode === 'guest') {
    const lost = d.status === 'lost';
    box.innerHTML = `<section class="panel"><h2 class="sec">${lost ? tr("Связь потеряна","Lost connection") : tr("Ты в комнате","You're in the room")}</h2>
      ${lost ? `<p class="err-text">${esc(d.error)}</p>` : `${tr("<p>Открой Minecraft: в «Сетевой игре» появится мир <b>«Комната друзей»</b>. Нажми на него и играй.</p>\n      <p class=\"hint\" style=\"margin-top:10px\">Если мир не появился, нажми «Прямое подключение» и введи адрес <b>localhost","<p>Open Minecraft: a world will appear in Multiplayer <b>\"Friends' Room\"</b>. Click on it and play.</p>\n      <p class=\"hint\" style=\"margin-top:10px\">If the world does not appear, click “Direct connection” and enter the address <b>localhost")}${d.listen_port === 25565 ? '' : ':' + d.listen_port}</b>.</p>`}${tr("\n      <div style=\"display:flex;gap:10px;flex-wrap:wrap;margin-top:14px\"><button class=\"btn\" data-act=\"net-leave\">Выйти из комнаты</button></div></section>","\n      <div style=\"display:flex;gap:10px;flex-wrap:wrap;margin-top:14px\"><button class=\"btn\" data-act=\"net-leave\">Leave the room</button></div></section>")}${how}`;
  } else {
    box.innerHTML = `${tr("<section class=\"panel\"><h2 class=\"sec\">Создать комнату</h2><p class=\"hint\" style=\"margin-bottom:12px\">Ты хост: друзья зайдут в твой мир. Нужен интернет.</p><button class=\"btn primary\" data-act=\"net-host\">","<section class=\"panel\"><h2 class=\"sec\">Create a room</h2><p class=\"hint\" style=\"margin-bottom:12px\">You are the host: friends will come into your world. Internet required.</p><button class=\"btn primary\" data-act=\"net-host\">")}${ic('plus', 16)}${tr(" Создать комнату</button></section>\n      <section class=\"panel\"><h2 class=\"sec\">Подключиться к другу</h2><label class=\"fld\"><span>Код комнаты</span><input type=\"text\" id=\"net-code\" placeholder=\"Вставь код от друга\" autocomplete=\"off\" spellcheck=\"false\"></label><button class=\"btn primary\" data-act=\"net-join\">Подключиться</button></section>"," Create a room</button></section>\n      <section class=\"panel\"><h2 class=\"sec\">Connect with a friend</h2><label class=\"fld\"><span>Room code</span><input type=\"text\" id=\"net-code\" placeholder=\"Paste a code from a friend\" autocomplete=\"off\" spellcheck=\"false\"></label><button class=\"btn primary\" data-act=\"net-join\">Connect</button></section>")}${how}`;
  }
  clearTimeout(S.netTimer);
  if (d.mode) S.netTimer = setTimeout(() => { if (route().name === 'network') loadNetwork(); }, 2500);
}
async function netRun(fn) {
  clearTimeout(S.netTimer);
  try {
    const room=await fn();
    await loadNetwork(room);
  } catch (e) { toast(e.message, 'error'); S.netSig = ''; await loadNetwork(); }
  if(friendsData?.enabled)await friendsUpdate();
}

/* ====================== аккаунты ====================== */
function acctMenu(anchor) {
  const accs = S.st.accounts, sel = curAccount();
  const pop = popAt(anchor, `${accs.length?`<button class="item" data-act="nav" data-to="profile">${ic('user',16)} ${tr('Профиль и статистика','Profile and stats')}</button><hr>`:''}${accs.map(a => `<div class="acct ${sel && a.uuid === sel.uuid ? 'sel' : ''}">${avatar(a, 'avatar-sm')}
      <button class="who" data-act="acct-select" data-uuid="${esc(a.uuid)}"><b>${esc(a.name)}</b><small>${a.type === 'ely' ? 'Ely.by' : 'Microsoft'}</small></button>
      ${sel && a.uuid === sel.uuid ? `<span class="tick">${ic('check', 16)}</span>` : ''}
      <button class="btn ghost sq sm" data-act="acct-remove" data-uuid="${esc(a.uuid)}" data-type="${a.type}${tr("\" title=\"Убрать аккаунт\">","\" title=\"Remove account\">")}${ic('x', 15)}</button></div>`).join('')}
    ${accs.length ? '<hr>' : ''}<button class="item" data-act="ms-login">${ic('plus', 16)}${tr(" Добавить Microsoft</button>"," Add Microsoft</button>")}
    <button class="item" data-act="ely-login">${ic('plus',16)} ${tr('Добавить Ely.by','Add Ely.by')}</button>`, { up: true });
  hydrateAvatars(pop);
}
function elyLogin() {
  closePop();
  modal({
    title: tr('Вход через Ely.by','Sign in with Ely.by'),
    body: `<p class="hint" style="margin-bottom:16px">${tr('Используй данные Ely.by. Не вводи здесь пароль Microsoft.','Use your Ely.by credentials. Do not enter your Microsoft password here.')}</p>
      <label class="fld"><span>${tr('Ник или почта Ely.by','Ely.by username or email')}</span><input type="text" id="ely-u" autocomplete="username" spellcheck="false"></label>
      <label class="fld"><span>${tr('Пароль Ely.by','Ely.by password')}</span><input type="password" id="ely-p" autocomplete="current-password"></label>
      <label class="fld"><span>${tr('Код двухфакторной защиты','Two-factor code')}</span><input type="text" id="ely-t" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="${tr('Если защита включена','If enabled')}"></label>
      <p class="err-text" role="alert" id="m-err"></p>
      <p class="hint">${tr('Сессия сохраняется на этом компьютере. Скины и серверы Ely.by работают отдельно от Microsoft.','Your session is saved on this computer. Ely.by skins and servers are separate from Microsoft.')}</p>`,
    foot: `<button class="btn" data-act="modal-close">${tr('Отмена','Cancel')}</button><button class="btn primary" id="ely-go">${tr('Войти','Sign in')}</button>`,
    onMount: m => {
      const user=$('#ely-u',m), password=$('#ely-p',m), code=$('#ely-t',m);
      const b=$('#ely-go',m), err=$('#m-err',m);
      const messages={
        ELY_REQUIRED:tr('Введи ник или почту и пароль.','Enter your username or email and password.'),
        ELY_CODE:tr('Укажи шесть цифр из приложения.','Enter the six digits from your authenticator.'),
        ELY_2FA:tr('Введи код из приложения-аутентификатора.','Enter the code from your authenticator app.'),
        ELY_CREDENTIALS:tr('Проверь ник, пароль и код подтверждения.','Check your username, password and verification code.'),
        ELY_RATE_LIMIT:tr('Слишком много попыток. Попробуй позже.','Too many attempts. Try again later.'),
        ELY_RESPONSE:tr('Ely.by не вернул данные профиля. Попробуй позже.','Ely.by did not return a valid profile. Try again later.')
      };
      const run=async()=>{
        if(b.disabled)return;
        const username=user.value.trim(),totp=code.value.trim();
        if(!username||!password.value){err.textContent=messages.ELY_REQUIRED;(!username?user:password).focus();return}
        if(totp&&!/^\d{6}$/.test(totp)){err.textContent=messages.ELY_CODE;code.focus();return}
        err.textContent=''; b.disabled=true;
        b.textContent=tr('Входим…','Signing in…');
        try {
          const d=await api('accounts.ely_login',{username,password:password.value,totp});
          password.value=''; code.value='';
          await refresh();
          if(m.isConnected)closeModal();
          S.sk=null;
          render({soft:true});
          toast(`${tr('Добро пожаловать, ','Welcome, ')}${d.name}!`,'ok');
        } catch(e) {
          code.value='';
          err.textContent=messages[e.message]||e.message;
          if(e.message==='ELY_2FA'||totp)code.focus();
          b.disabled=false;
          b.textContent=tr('Войти','Sign in');
        }
      };
      b.onclick=run;
      m.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!e.isComposing){e.preventDefault();run()}};
    },
  });
}
function msLogin(codeMode = false) {
  closePop();
  if (codeMode !== true) codeMode = false;
  modal({
    title: tr("Вход через Microsoft","Login with Microsoft"), body: tr("<div id=\"ms-body\" style=\"text-align:center;padding:20px 0\"><span class=\"spin\"></span><p style=\"margin-top:10px\">Связываюсь с Microsoft…</p></div>","<div id=\"ms-body\" style=\"text-align:center;padding:20px 0\"><span class=\"spin\"></span><p style=\"margin-top:10px\">Contacting Microsoft...</p></div>"),
    foot: tr("<button class=\"btn\" data-act=\"ms-cancel\">Отмена</button>","<button class=\"btn\" data-act=\"ms-cancel\">Cancel</button>"),
  });
  api('accounts.ms_start', { mode: codeMode ? 'code' : 'browser' }).then(d => {
    const body = $('#ms-body');
    if (!body) return;
    if (d.state === 'error') { body.innerHTML = `<p class="err-text">${esc(d.error)}</p>`; return; }
    if (codeMode) {
      body.innerHTML = `${tr("<p>Открой страницу и введи этот код. Войди в аккаунт, на котором куплен Minecraft.</p><div class=\"code-box\">","<p>Open the page and enter this code. Log in to the account you used to purchase Minecraft.</p><div class=\"code-box\">")}${esc(d.code)}</div>
        <div style="display:flex;gap:10px;justify-content:center"><button class="btn primary" data-act="open-url" data-url="${esc(d.url)}">${ic('link', 16)}${tr(" Открыть страницу</button><button class=\"btn\" data-act=\"copy-text\" data-text=\""," Open page</button><button class=\"btn\" data-act=\"copy-text\" data-text=\"")}${esc(d.code)}">${ic('copy', 16)}${tr(" Скопировать код</button></div>\n        <p class=\"hint\" style=\"margin-top:14px\" id=\"ms-state\">Жду подтверждения…</p>"," Copy code</button></div>\n        <p class=\"hint\" style=\"margin-top:14px\" id=\"ms-state\">I'm waiting for confirmation...</p>")}`;
    } else {
      body.innerHTML = `${tr("<p>Открылась страница Microsoft. Войди там в аккаунт, на котором куплен Minecraft. Пароль вводится на сайте Microsoft, лаунчер его не видит.</p>\n        <div style=\"display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap\"><button class=\"btn primary\" data-act=\"open-url\" data-url=\"","<p>The Microsoft page opened. Log in to the account you used to purchase Minecraft. The password is entered on the Microsoft website, the launcher does not see it.</p>\n        <div style=\"display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap\"><button class=\"btn primary\" data-act=\"open-url\" data-url=\"")}${esc(d.url)}">${ic('link', 16)}${tr(" Открыть страницу снова</button><button class=\"btn\" data-act=\"ms-code\">Войти по коду</button></div>\n        <p class=\"hint\" style=\"margin-top:14px\" id=\"ms-state\">Жду, пока ты войдёшь в браузере…</p>"," Open page again</button><button class=\"btn\" data-act=\"ms-code\">Login using code</button></div>\n        <p class=\"hint\" style=\"margin-top:14px\" id=\"ms-state\">I'm waiting for you to log in to your browser...</p>")}`;
    }
    api('app.open_url', { url: d.url }).catch(() => { });
    S.msPoll = setInterval(async () => {
      try {
        const s = await api('accounts.ms_status');
        if (s.state === 'done') { await refresh(); closeModal(); S.sk=null; render({ soft: true }); toast(tr("Аккаунт Microsoft добавлен","Microsoft account added"), 'ok'); }
        else if (s.state === 'error') { clearInterval(S.msPoll); S.msPoll = null; const el = $('#ms-state'); if (el) { el.className = 'err-text'; el.textContent = s.error; } }
      } catch (e) { /* повторим */ }
    }, 2000);
  }).catch(e => { const b = $('#ms-body'); if (b) b.innerHTML = `<p class="err-text">${esc(e.message)}</p>`; });
}

/* ====================== экспорт ====================== */
function openExport(key) {
  modal({
    title:tr('Экспорт сборки','Export instance'),
    body:`<div class="atl-stack">
      <div class="seg" id="ex-format"><button class="on" data-format="mrpack" aria-pressed="true">Modrinth · .mrpack</button><button data-format="zip" aria-pressed="false">ATL · .zip</button></div>
      <div id="ex-mr">
        <p>${tr('Активные моды, ресурспаки, шейдеры и версии игры и загрузчика. Миры и аккаунты не включаются.','Enabled mods, resource packs, shaders and game and loader versions. Worlds and accounts are excluded.')}</p>
        <label class="chk" style="margin:15px 0"><input type="checkbox" id="ex-links" checked> ${tr('Искать ссылки на файлы по хешам в Modrinth','Look up download links by file hash on Modrinth')}</label>
        <label class="chk" style="margin:12px 0"><input type="checkbox" id="ex-config"> ${tr('Включить настройки модов и скрипты','Include mod settings and scripts')}</label>
        <p class="hint">${tr('Файлы без ссылки попадут в архив целиком. Перед публикацией проверь настройки на личные данные и права на распространение файлов.','Files without a download link are bundled. Before publishing, check for private settings and make sure you can redistribute the files.')}</p>
      </div>
      <div id="ex-zip" hidden><label class="chk" style="margin:0"><input type="checkbox" id="ex-w"> ${tr('Включить миры в ZIP','Include worlds in ZIP')}</label></div>
      <div class="err-text" role="alert" id="m-err"></div></div>`,
    foot:atlButton('modal-close',tr('Отмена','Cancel'))+`<button class="btn primary" id="ex-go">${tr('Экспортировать','Export')}</button>`,
    onMount:m=>{
      const b=$('#ex-go',m),error=$('#m-err',m);
      let format='mrpack';
      const options=$$('[data-format]',m);
      for(const button of options)button.onclick=()=>{
        format=button.dataset.format;
        for(const x of options){x.classList.toggle('on',x===button);x.setAttribute('aria-pressed',String(x===button))}
        $('#ex-zip',m).hidden=format!=='zip';
        $('#ex-mr',m).hidden=format!=='mrpack';
        error.textContent='';
      };
      b.onclick=async()=>{
        for(const x of [...options,b,...$$('input',m)])x.disabled=true;
        error.textContent='';
        b.innerHTML=tr('<span class="spin"></span> Упаковываю…','<span class="spin"></span> Packing…');
        try {
          const r=await api('instances.export',{key,format,include_worlds:format==='zip'&&$('#ex-w',m).checked,include_config:$('#ex-config',m).checked,links:$('#ex-links',m).checked});
          if(m.isConnected)closeModal();
          toast(tr('Экспортировано · ','Exported · ')+r.path,'ok');
          api('app.open',{what:'exports'}).catch(()=>{});
        } catch(e) {
          error.textContent=e.message;
          for(const x of [...options,b,...$$('input',m)])x.disabled=false;
          b.textContent=tr('Экспортировать','Export');
        }
      };
    }
  });
}

/* ====================== действия ====================== */
const A = {
  ...atlActions,
  nav: el => { closePop(); go(el.dataset.to); },
  open: el => goInst(el.dataset.key),
  tab: el => { const r = route(); goInst(r.key, el.dataset.tab); },
  'modal-close': () => closeModal(),
  'modal-bg': (el, e) => { if (e.target === el) closeModal(); },
  create: () => { closePop(); openCreate('new'); },
  import: () => openCreate('import'),
  'imp-pick': () => { const f = $('#imp-file'); f.onchange = () => importFile(f.files[0]); f.click(); },
  'create-go': async el => {
    const name = $('#cr-name').value.trim();
    el.disabled = true;
    try {
      const v = el.readVersions();
      const d = await api('instances.create', { name, ...v, ram_mb: $('#cr-ram').value, java_args: $('#cr-jvm').value });
      await refresh(); closeModal(); toast(`${tr("Сборка «","Instance \"")}${d.instance.name}${tr("» создана","» created")}`, 'ok'); goInst(d.instance.key);
    } catch (e) { toast(e.message, 'error'); el.disabled = false; }
  },
  play: async el => { try { await api('play', { key: el.dataset.key }); S.tasks[el.dataset.key] = { phase: 'preparing' }; if (S.wake) S.wake(); await refresh(); render({ soft: true }); } catch (e) { toast(e.message, 'error'); if (/аккаунт/i.test(e.message)) acctMenu($('.acct-btn')); } },
  stop: async el => { await api('stop', { key: el.dataset.key }); },
  'lib-filter': el => { S.lib.filter = el.dataset.v; $$('#lib-filter button').forEach(b => b.classList.toggle('on', b === el)); $('#grid').innerHTML = gridHTML(); },
  'inst-folder': el => api('instances.open_folder', { key: el.dataset.key }),
  'open-sub': el => api('instances.open_folder', { key: el.dataset.key, sub: el.dataset.sub }),
  'open-app': el => api('app.open', { what: el.dataset.what }),
  'open-url': el => api('app.open_url', { url: el.dataset.url }),
  'copy-text': async el => { try { await navigator.clipboard.writeText(el.dataset.text); toast(tr("Скопировано","Copied"), 'ok'); } catch (e) { toast(tr("Не удалось скопировать — выдели текст вручную","Failed to copy - select text manually"), 'error'); } },
  'inst-menu': el => {
    const k = esc(el.dataset.key);
    popAt(el, `<button class="item" data-act="inst-export" data-key="${k}">${ic('upload', 16)}${tr(" Экспорт сборки</button>\n      <button class=\"item\" data-act=\"inst-dup\" data-key=\""," Export instance</button>\n      <button class=\"item\" data-act=\"inst-dup\" data-key=\"")}${k}">${ic('copy', 16)}${tr(" Сделать копию</button><hr><button class=\"item danger\" data-act=\"inst-delete\" data-key=\""," Make a copy</button><hr><button class=\"item danger\" data-act=\"inst-delete\" data-key=\"")}${k}">${ic('trash', 16)}${tr(" Удалить сборку</button>"," Delete instance</button>")}`, { right: true });
  },
  'inst-export': el => { closePop(); openExport(el.dataset.key); },
  'inst-dup': async el => {
    closePop();
    const it = getItem(el.dataset.key);
    const name = await askText({ title: tr("Копия сборки","Instance copy"), label: tr("Название копии","Copy name"), value: it.name + ' (копия)', ok: tr("Создать копию","Create a copy") });
    if (!name) return;
    toast(tr("Копирую…","I'm copying..."));
    const d = await api('instances.duplicate', { key: it.key, name });
    await refresh(); toast(tr("Копия создана","Copy created"), 'ok'); goInst(d.instance.key);
  },
  'inst-delete': async el => {
    closePop();
    const it = getItem(el.dataset.key);
    if (!await confirmBox({ title: tr("Удалить сборку?","Delete the instance?"), text: `«${esc(it.name)}${tr("» будет удалена вместе с мирами, модами и настройками. Это нельзя отменить.","\" will be deleted along with worlds, mods and settings. This cannot be undone.")}`, ok: tr("Удалить","Delete"), danger: true })) return;
    await api('instances.delete', { id: it.id }); await refresh(); toast(tr("Сборка удалена","Instance deleted"), 'ok'); go('library');
  },
  'icon-toggle': () => { S.ic.open = !S.ic.open; renderIconPicker(); },
  'icon-seed': el => { S.ic.icon = ''; S.ic.icon_seed = el.dataset.s; S.ic.preview = ''; renderIconPicker(); },
  'icon-upload': () => $('#icon-file').click(),
  'icon-change': async f => {
      const file = f.files[0]; f.value = ''; if (!file) return;
      try {
        const { blob, data } = await squareIcon(file);
        if(!f.isConnected)return;
        const d = await upload('icon', { key: S.ic.key }, new File([blob], 'icon.png', { type: 'image/png' }));
        if(!f.isConnected)return;
        S.ic.icon = 'custom'; S.ic.preview = data; S.ic.icon_v = d.instance ? d.instance.icon_v : 0;
        await refresh(); renderIconPicker(); toast(tr("Своя картинка загружена","Your image has been uploaded"), 'ok');
      } catch (e) { toast(e.message, 'error'); }
  },
  'ram-preset': el => { $('#s-ram').value = el.dataset.v; },
  'save-settings': async el => {
    el.disabled = true;
    try {
      const v = el.readVersions();
      await api('instances.update', { id: el.dataset.id, name: $('#s-name').value, ...v, ram_mb: $('#s-ram').value || 0, java_args: $('#s-jvm').value, notes: $('#s-notes').value, icon: S.ic.icon, icon_seed: S.ic.icon_seed });
      await refresh(); toast(tr("Сохранено","Saved"), 'ok'); render({ soft: true, hard: true });
    } catch (e) { toast(e.message, 'error'); } finally { el.disabled = false; }
  },
  'net-host': el => { el.disabled = true; toast(tr("Создаю комнату…","I'm creating a room...")); return netRun(() => api('room.host', {})); },
  'net-join': el => { const code = $('#net-code').value.trim(); if (!code) { toast(tr("Вставь код комнаты","Insert room code"), 'error'); return; } el.disabled = true; toast(tr("Подключаюсь…","Connecting...")); return netRun(() => api('room.join', { code })); },
  'net-leave': () => netRun(() => api('room.leave')),
  'net-port': () => netRun(() => api('room.set_port', { port: +$('#net-port').value || 0 })),
  'save-app-settings': async () => {
    const body = {};
    for (const [k, id, num] of [['ram_mb', 'st-ram', true], ['java_path', 'st-java'], ['cf_api_key', 'st-cf']]) {
      const el = $('#' + id); if (el) body[k] = num ? +el.value : el.value;
    }
    const d = await api('settings.set', body);
    S.st.settings = d.settings; toast(tr("Настройки сохранены","Settings saved"), 'ok');
    setTimeout(async () => { await refresh(); }, 1500);
  },
  'update-check': async () => { await checkUpdate(true); render(); },
  'update-install': async () => {
    S.upd = { ...S.upd, busy: 'install' }; render();
    try { await api('app.update_install', {}); toast(tr("Перезапускаю лаунчер…","I restart the launcher..."), 'ok'); }
    catch (e) { S.upd = { ...S.upd, busy: false }; render(); toast(e.message, 'error'); }
  },
  'set-tab': el => { S.setTab = el.dataset.tab; render(); },
  'wipe-data': () => {
    modal({
      title: tr("Удалить все данные?","Delete all data?"),
      body: `${tr("<p>Будут безвозвратно удалены <b>все сборки, миры, моды, скриншоты</b>, скачанная Java и кэш. Настройки и аккаунты останутся.</p>\n        <p class=\"hint\" style=\"margin-top:10px\">Если уверен, напиши слово <b>УДАЛИТЬ</b> большими буквами:</p>\n        <input type=\"text\" id=\"wipe-word\" autocomplete=\"off\" placeholder=\"УДАЛИТЬ\" style=\"margin-top:8px;width:100%\">","<p>Will be permanently deleted <b>all instances, worlds, mods, screenshots</b>, downloaded Java and cache. Settings and accounts will remain.</p>\n        <p class=\"hint\" style=\"margin-top:10px\">If you are sure, write the word <b>DELETE</b> in capital letters:</p>\n        <input type=\"text\" id=\"wipe-word\" autocomplete=\"off\" placeholder=\"DELETE\" style=\"margin-top:8px;width:100%\">")}`,
      foot: tr("<button class=\"btn\" data-act=\"modal-close\">Отмена</button><button class=\"btn danger\" id=\"wipe-go\" disabled>Удалить всё</button>","<button class=\"btn\" data-act=\"modal-close\">Cancel</button><button class=\"btn danger\" id=\"wipe-go\" disabled>Delete everything</button>"),
      onMount: m => {
        const inp = $('#wipe-word', m), go = $('#wipe-go', m);
        inp.addEventListener('input', () => { go.disabled = inp.value.trim() !== tr('УДАЛИТЬ', 'DELETE'); });
        go.onclick = async () => {
          if (inp.value.trim() !== tr('УДАЛИТЬ', 'DELETE')) return;
          go.disabled = true; go.textContent = tr("Удаляю…","I'm deleting...");
          try {
            const r = await api('app.wipe_data', { confirm: 'УДАЛИТЬ' });
            closeModal();
            toast(r.failed && r.failed.length ? `${tr("Удалено папок: ","Deleted folders: ")}${r.removed}${tr(". Не удалось: ",". Failed: ")}${r.failed.join(', ')}${tr(" (возможно, они заняты)"," (maybe they are busy)")}` : `${tr("Готово, удалено папок: ","Done, deleted folders: ")}${r.removed}`, r.failed && r.failed.length ? 'error' : 'ok');
            await refresh(); location.hash = '#/library'; render();
          } catch (e) { closeModal(); toast(e.message, 'error'); }
        };
      },
    });
  },
  'news-reload': () => loadNews(true),
  'sound-toggle': el => { setTheme({ ...(S.theme || {}), sound: el.checked ? 'on' : 'off' }); sfx('toggle'); },
  'theme-style': el => {
    const k = fxKeep();
    if (el.dataset.id && k.event) { toast(tr("Нельзя включить стиль вместе с сезоном или праздником. Сначала выбери «Без эффектов» в разделе «Сезоны и праздники».","You cannot incorporate style with a season or holiday. First, select “No Effects” under “Seasons and Holidays.”"), 'error'); render(); return; }
    setTheme(el.dataset.id ? { ...k, style: el.dataset.id } : k); render();
  },
  'theme-preset': el => { setTheme({ ...fxKeep(), preset: el.dataset.id }); render(); },
  'theme-reset': () => { setTheme(fxKeep()); render(); toast(tr("Цвета сброшены","Colors are reset"), 'ok'); },
  'acct-menu': (el, e) => { e.stopPropagation(); acctMenu($('.acct-btn')); },
  'acct-select': async el => { await api('accounts.select', { uuid: el.dataset.uuid }); await refresh(); closePop(); S.sk=null; render({ soft: true }); },
  'acct-remove': async el => { await api('accounts.remove', { uuid: el.dataset.uuid, type: el.dataset.type }); await refresh(); closePop(); S.sk=null; render({ soft: true }); },
  'ely-login': elyLogin,
  'ms-login': () => msLogin(false),
  'ms-code': () => msLogin(true),
  'ms-cancel': () => { api('accounts.ms_cancel').catch(() => { }); closeModal(); },
  /* моды */
  'shader-browse': el => { S.browseShaders = el.dataset.key; goInst(el.dataset.key, 'add'); },
  'shader-open': el => { const m = S.shaders?.shaders.find(x => x.file === el.dataset.file); if (m) openInstalledMod(m, 'shader'); },
  'mod-open': el => { const m = S.mods?.mods.find(x => x.file === el.dataset.file); if (m) openInstalledMod(m); },
  'mods-add': () => { const f = $('#file-mod'); f.onchange = () => uploadFiles([...f.files], 'mods'); f.click(); },
  'mod-toggle': async el => { try { await api('mods.toggle', { key: S.mods.key, file: el.dataset.file }); S.mods = { ...(await api('mods.list', { key: S.mods.key })), key: S.mods.key, local: true }; } catch (e) { toast(e.message, 'error'); } drawMods(); },
  'mod-delete': async el => {
    if (!await confirmBox({ title: tr("Удалить мод?","Delete the mod?"), text: esc(el.dataset.file), ok: tr("Удалить","Delete"), danger: true })) return;
    await api('mods.delete', { key: S.mods.key, files: [el.dataset.file] });
    S.mods = { ...(await api('mods.list', { key: S.mods.key })), key: S.mods.key, local: true }; drawMods(); refresh();
  },
  'mods-check': async el => {
    el.disabled = true; el.innerHTML = tr("<span class=\"spin\"></span> Проверяю…","<span class=\"spin\"></span> I'm checking...");
    try {
      const d = await api('mods.check_updates', { key: S.mods.key });
      S.mods.updates = d.updates.map(u => u.file);
      toast(d.updates.length ? `${tr("Найдено обновлений: ","Updates found: ")}${d.updates.length}` : tr("Все моды актуальны","All mods are current"), d.updates.length ? 'info' : 'ok');
    } catch (e) { toast(e.message, 'error'); }
    el.disabled = false; el.innerHTML = `${ic('refresh')}${tr(" Проверить обновления"," Check for updates")}`; drawMods();
  },
  'mod-update': async el => { await modUpdate([el.dataset.file]); },
  'mods-update-all': async () => { await modUpdate(S.mods.updates); },
  /* миры */
  'world-backup': async el => { const d = await api('worlds.backup', { key: el.dataset.key, name: el.dataset.name }); toast(`${tr("Копия сохранена: ","Copy saved: ")}${d.path}`, 'ok'); },
  'world-delete': async el => {
    if (!await confirmBox({ title: tr("Удалить мир?","Delete world?"), text: `${tr("Мир «","World \"")}${esc(el.dataset.name)}${tr("» будет удалён навсегда. Сначала можно сделать резервную копию.","\" will be deleted forever. You can make a backup first.")}`, ok: tr("Удалить","Delete"), danger: true })) return;
    await api('worlds.delete', { key: el.dataset.key, name: el.dataset.name }); toast(tr("Мир удалён","The world is removed"), 'ok'); loadTab(getItem(el.dataset.key), 'worlds');
  },
  'log-copy': async () => { try { await navigator.clipboard.writeText($('#logbox').innerText); toast(tr("Журнал скопирован","Console output copied"), 'ok'); } catch (e) { toast(tr("Не удалось скопировать","Failed to copy"), 'error'); } },
  /* Modrinth */
  'br-type': el => { S.br.type = el.dataset.t; S.br.tags.clear(); S.br.tagsOpen = false; drawTags(); $$('#br-types button').forEach(b => b.classList.toggle('on', b === el)); brSearch(true); },
  'br-tag': el => { const B = S.br, t = el.dataset.t; if (!B.tags.has(t) && B.tags.size >= (B.src === 'curseforge' ? 10 : 6)) { toast(tr("Достигнут лимит выбранных тегов","The limit of selected tags has been reached"), 'info'); return; } B.tags.has(t) ? B.tags.delete(t) : B.tags.add(t); drawTags(); brSearch(true); },
  'lim-toggle': () => drawLimit(!$('#br-lim .vsel-menu')),
  'lim-set': el => { const B = S.br, n = +el.dataset.n; drawLimit(false); if (!B || !LIMITS.includes(n) || n === B.limit) return; B.limit = n; setTheme({ ...(S.theme || {}), br_limit: String(n) }); drawLimit(); brSearch(true); },
  'br-tags-toggle': async () => {
    const B = S.br, type = B.type; B.tagsOpen = !B.tagsOpen;
    if (B.tagsOpen && B.src === 'curseforge' && !B.cfTags?.[type]) {
      try {
        const d = await api('curseforge.categories', { type });
        B.cfTags ||= {}; B.cfTags[type] = cfTagList(type, d.categories);
        if (!B.cfTags[type].length) toast(tr("Категории CurseForge не найдены","CurseForge categories not found"), 'info');
      } catch (e) { B.tagsOpen = false; toast(e.message, 'error'); }
    }
    if (S.br === B) drawTags();
  },
  'br-tags-clear': () => { S.br.tags.clear(); drawTags(); brSearch(true); },
  'br-src': el => { const B = S.br; if (B.src === el.dataset.s) return; B.src = el.dataset.s; B.tags.clear(); B.tagsOpen = false; drawTags(); $$('#br-src button').forEach(b => b.classList.toggle('on', b === el)); $('#br-q').placeholder = 'Искать на ' + (B.src === 'curseforge' ? 'CurseForge' : 'Modrinth'); brSearch(true); },
  /* скриншоты и скины */
  'shots-reload': () => loadShots(),
  'shot-open': el => shotViewer(+el.dataset.i),
  'shot-step': el => shotViewer(S.shotIdx + +el.dataset.d),
  'shot-del': async () => {
    const s = shotsVisible()[S.shotIdx]; if (!s) return;
    if (!await confirmBox({ title: tr("Удалить скриншот?","Delete screenshot?"), text: esc(s.inst + ' · ' + s.file), ok: tr("Удалить","Delete"), danger: true })) return;
    await api('shots.delete', { key: s.key, file: s.file }); S.shots.list = S.shots.list.filter(x => !(x.key === s.key && x.file === s.file)); drawShots(); toast(tr("Скриншот удалён","Screenshot deleted"), 'ok');
  },
  'shot-copy': async () => {
    const s = shotsVisible()[S.shotIdx]; if (!s) return;
    try { const blob = await (await fetch(shotURL(s))).blob(); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob.type === 'image/png' ? blob : await new Promise(r => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); c.toBlob(r, 'image/png'); }; i.src = URL.createObjectURL(blob); }) })]); toast(tr("Скриншот скопирован","Screenshot copied"), 'ok'); }
    catch (e) { toast(tr("Не удалось скопировать. Используй «В «Изображения»».","Failed to copy. Use \"In \"Images\"\"."), 'error'); }
  },
  'shot-save': async () => { const s = shotsVisible()[S.shotIdx]; if (!s) return; const d = await api('shots.save_copy', { key: s.key, file: s.file }); toast('Сохранено: ' + d.path, 'ok'); },
  'skins-reload': () => loadSkins(),
  'skin-upload': () => { const f = $('#skin-file'); f.onchange = async () => { const file = f.files[0]; f.value = ''; if (!file) return; try { await upload('skin', {}, file); toast(tr("Скин добавлен в библиотеку","Skin added to library"), 'ok'); await loadSkins(false); } catch (e) { toast(e.message, 'error'); } }; f.click(); },
  'skin-lookup': skinLookup,
  'skin-edit': el => skinEdit(el.dataset.id),
  'skin-apply': el => {
    const s = S.sk.list.find(x => x.id === el.dataset.id), acc = skinAcc();
    if (!acc && curAccount()?.type==='ely') { toast(tr("Скин меняется на сайте Ely.by","Manage your skin on Ely.by")); return; }
    if (!acc) { toast(tr("Сначала войди через Microsoft","Sign in with Microsoft first"), 'error'); return; }
    if (!s) return;
    return skinRun(() => api('skins.apply', { uuid: acc.uuid, id: s.id }), `${tr("Скин «","Skin \"")}${s.name}${tr("» надет. В игре он обновится при следующем входе","» put on. The game will update the next time you log in")}`);
  },
  'skin-reset': async () => { const acc = skinAcc(); if (acc && await confirmBox({ title: tr("Сбросить скин?","Reset skin?"), text: tr("Вернётся стандартный скин Minecraft. Твой текущий скин пропадёт, если не сохранить его в библиотеку.","The standard Minecraft skin will return. Your current skin will be lost if you do not save it to your library."), ok: tr("Сбросить","Reset"), danger: true })) skinRun(() => api('skins.reset', { uuid: acc.uuid }), tr("Скин сброшен","Skin reset")); },
  'cape-set': el => { const acc = skinAcc(); return skinRun(() => api('skins.cape', { uuid: acc.uuid, cape_id: el.dataset.id }), el.dataset.id ? tr("Плащ надет","Cape is on") : tr("Плащ снят","Cape removed")); },
  'skin-save-current': async () => { const acc = skinAcc(); if (!acc) return; try { await api('skins.import_current', { uuid: acc.uuid }); toast(tr("Скин сохранён в библиотеку","Skin saved to library"), 'ok'); await loadSkins(false); } catch (e) { toast(e.message, 'error'); } },
  'br-page': el => { const B = S.br, n = +el.dataset.n, max = Math.ceil(B.total / brLimit(B)); if (!(n >= 0 && n < max) || n === B.page) return; B.page = n; brSearch(false); $('#br-q')?.scrollIntoView?.({ block: 'start' }); },
  'br-open': el => { const h = S.br.hits.find(x => x.project_id === el.dataset.pid); if (h) openProject(h); },
  'br-back': () => { const D = S.br.detail; if (D && D.pushed && history.state && history.state.brDetail) history.back(); else { S.br.detail = null; drawDetail(); } },
  'br-tab': el => { const D = S.br.detail; if (!D) return; D.tab = el.dataset.t; drawDetail(); if (D.tab === 'versions') loadVersions(); },
  'br-img': el => {
    const o = document.createElement('div'); o.className = 'lightbox'; o.setAttribute('data-act', 'br-img-close'); o.innerHTML = `<img src="${esc(el.dataset.url)}" alt="">`;
    document.body.appendChild(o);
  },
  'br-img-close': el => el.remove(),
  'open-link': el => api('app.open_link', { url: el.dataset.url }).catch(e => toast(e.message, 'error')),
  'br-retry': () => brSearch(true),
  'br-install': async el => {
    const B = S.br, h = B.hits.find(x => x.project_id === el.dataset.pid);
    if (!h) return;
    if (B.type === 'modpack') {
      B.busy.add(h.project_id); drawHits(); toast(`${tr("Создаю сборку «","I am creating an instance \"")}${h.title}»…`);
      try { const d = await api(B.src + '.install', { project_id: h.project_id, type: 'modpack', title: h.title, icon_url: h.icon_url, site_url: h.site_url || '' }); await refresh(); toast(`${tr("Сборка «","Instance \"")}${d.instance.name}${tr("» создана","» created")}`, 'ok'); if (d.icon_warning) toast(tr("Сборка установлена, но её картинку скачать не удалось.","The instance is installed, but its image could not be downloaded."), 'info'); if (d.skipped?.length) toast(`${d.skipped.length} ${plural(d.skipped.length, tr("мод не скачан","mod not downloaded"), tr("мода не скачано","mods not downloaded"), tr("модов не скачано","mods not downloaded"))}${tr(": авторы запретили загрузку из лаунчеров. Скачай их на сайте CurseForge и добавь во вкладке «Моды».",": The authors have prohibited downloading from launchers. Download them from the CurseForge website and add them in the “Mods” tab.")}`, 'error'); goInst(d.instance.key); }
      catch (e) { toast(e.message, 'error'); } finally { B.busy.delete(h.project_id); drawHits(); }
      return;
    }
    if (!B.ctx) return chooseInstance(h, B.type);
    installTo(B.ctx, h, B.type);
  },
};
async function modUpdate(files) {
  try {
    const d = await api('mods.update', { key: S.mods.key, files });
    toast(`${tr("Обновлено модов: ","Updated mods: ")}${d.updated}`, 'ok');
    S.mods = { ...(await api('mods.list', { key: S.mods.key })), key: S.mods.key, local: true };
    S.mods.updates = [];
  } catch (e) { toast(e.message, 'error'); }
  drawMods();
}
async function uploadFiles(files, folder) {
  const r = route(); let ok = 0;
  for (const f of files) {
    try { await upload('content', { key: r.key, folder }, f); ok++; } catch (e) { toast(`${f.name}: ${e.message}`, 'error'); }
  }
  if (ok) {
    toast(`${tr("Добавлено файлов: ","Files added: ")}${ok}`, 'ok');
    await refresh();
    if (r.tab === 'mods') loadTab(getItem(r.key), 'mods');
  }
}

/* ====================== события ====================== */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!e.target.closest('#br-lim') && $('#br-lim .vsel-menu')) drawLimit(false);
  if (!el) { if (!e.target.closest('.pop')) closePop(); return; }
  if (el.dataset.act === 'mod-open' && e.target.closest('button, input, label, select, a')) return;
  if (el.dataset.act === 'br-open' && el.tagName === 'ARTICLE' &&
      (e.target.closest('button,input,select,label,a') || window.getSelection()?.toString())) return;
  const fn = A[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  if (el.dataset.act !== 'acct-menu' && el.dataset.act !== 'inst-menu' && !e.target.closest('.pop')) closePop();
  Promise.resolve(fn(el, e)).catch(err => toast(err.message || String(err), 'error'));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#modal-root .backdrop')) closeModal(); else closePop(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act][role=link]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'lib-q') { S.lib.q = e.target.value; $('#grid').innerHTML = gridHTML(); $('#hero').innerHTML = heroHTML(); }
  else if (id === 'shader-q') drawShaders();
  else if (id === 'mod-q') { S.modq = e.target.value; drawMods(); }
  else if (id === 'br-q') debouncedBr(e.target.value);
  else if (id && id.startsWith('th-event-')) { const v = id.slice(9), t = { ...(S.theme || {}) }; if (v !== 'off' && t.style) { toast(tr("Нельзя включить сезон или праздник вместе со стилем. Сначала выбери «Стандартный» стиль.","You cannot include a season or holiday along with a style. First, select the \"Standard\" style."), 'error'); render(); return; } if (v === 'off') delete t.event; else t.event = v; setTheme(t); render(); }
  else if (id && id.startsWith('th-')) { const k = id.slice(3), t = { ...(S.theme || {}), [k]: e.target.value }; delete t.style; setTheme(t); }
});
const debouncedBr = debounce(v => { if (S.br) { S.br.q = v.trim(); brSearch(true); } }, 350);
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'launcher-language') { setTheme({ ...(S.theme || {}), lang: e.target.value }); render({hard:true}); }
  else if (id === 'lib-sort') { S.lib.sort = e.target.value; $('#grid').innerHTML = gridHTML(); }
  else if (id === 'shots-filter') { S.shots.filter = e.target.value; drawShots(); }
  else if (id === 'skin-acc') { if (S.sk.busy) { e.target.value = S.sk.uuid; return; } S.sk.uuid = e.target.value; loadSkins(true); }
  else if (S.br && id === 'br-sort') { S.br.sort = e.target.value; brSearch(true); }
  else if (S.br && id === 'br-mc') { S.br.mc = e.target.value; brSearch(true); }
  else if (S.br && id === 'br-ld') { S.br.loader = e.target.value; brSearch(true); }
});

/* перетаскивание файлов */
let dragDepth = 0;
const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
function dropKind() {
  const r = route();
  if (r.name === 'i' && r.tab==='settings' && $('#icon-file')) return {kind:'icon',text:tr('Отпусти картинку для значка','Drop an image for the icon')};
  if (r.name === 'i' && getItem(r.key)?.kind === 'local' && r.tab === 'mods') return { kind: 'mods', text: tr("Отпусти .jar-файлы, чтобы добавить моды","Release .jar files to add mods") };
  if (r.name === 'library') return { kind: 'import', text: tr("Отпусти .mrpack или .zip, чтобы импортировать сборку","Drop .mrpack or .zip to import the instance") };
  return null;
}
addEventListener('dragenter', e => {
  if (!hasFiles(e)) return;
  dragDepth++;
  const k = dropKind();
  if (k) { $('.drag-hint')?.remove(); document.body.insertAdjacentHTML('beforeend', `<div class="drag-hint">${esc(k.text)}</div>`); document.body.classList.add('dragging'); }
});
addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); $('.drag-hint')?.remove(); } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0; document.body.classList.remove('dragging'); $('.drag-hint')?.remove();
  const files = [...e.dataTransfer.files], k = dropKind();
  if (!k) return;
  if(k.kind==='icon'){const f=$('#icon-file');f.files=e.dataTransfer.files;f.dispatchEvent(new Event('change'));return}
  if (k.kind === 'mods') uploadFiles(files.filter(f => f.name.toLowerCase().endsWith('.jar')), 'mods');
  else importFile(files.find(f => /\.(mrpack|zip)$/i.test(f.name)));
});

/* ====================== отрисовка и опрос ====================== */
function render(opts = {}) {
  const r = route();
  if (!S.st) return;
  const ae = document.activeElement, fid = ae && ae.id, pos = ae && ae.selectionStart;
  if (opts.soft && !opts.hard && r.name === 'i' && $('#inst-actions')) {
    renderRail(r);
    const it = getItem(r.key);
    if (it) {
      $('#inst-actions').innerHTML = instActions(it);
      if (['overview', 'log'].includes(r.tab)) loadTab(it, r.tab);
    }
    return;
  }
  stopLog();
  if (!opts.soft) closePop();
  renderRail(r);
  const v = $('#view');
  if (r.name === 'library') v.innerHTML = libraryHTML();
  else if (r.name === 'discover') { v.innerHTML = discoverHTML(); browseInto($('#browse'), null); }
  else if (r.name === 'shots') { v.innerHTML = shotsHTML(); if (S.shots?.list && opts.soft) drawShots(); else loadShots(); }
  else if (r.name === 'skins') { v.innerHTML = skinsHTML(); if (opts.soft && S.sk) drawSkins(); else loadSkins(); }
  else if (r.name === 'profile') renderProfile(v).catch(e=>toast(e.message,'error'));
  else if (r.name === 'friends') friendsPage(v);
  else if (r.name === 'network') { v.innerHTML = networkHTML(); S.netSig = ''; loadNetwork(); mountFriends(); }
  else if (r.name === 'news') { v.innerHTML = newsHTML(); loadNews(); }
  else if (r.name === 'settings') v.innerHTML = settingsHTML();
  else if (r.name === 'i') renderInstance(r);
  else go('library');
  if (!opts.soft) $('#main').scrollTop = 0;
  if (!opts.soft) fxEnter(r);
  if (fid) { const n = document.getElementById(fid); if (n && n !== document.activeElement) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* не текстовое поле */ } } }
}
addEventListener('hashchange', () => render());
/* «Назад» на мыши или в системе закрывает страницу мода, а не уходит на главную */
addEventListener('popstate', () => { const B = S.br; if (B && B.detail) { B.detail = null; drawDetail(); } });

function updateProgressUI() {
  const r = route(), entries = Object.entries(S.prog);
  const preparing = Object.values(S.tasks).some(t => t.phase === 'preparing');
  const e = entries.find(([k]) => k === r.key) || entries.find(([k]) => k === 'global') || entries[0];
  const bar = $('#gprog'), pill = $('#statuspill');
  if (!e && !preparing) { bar.hidden = true; pill.hidden = true; return; }
  const v = e ? e[1] : { label: tr("Готовлю запуск","I'm preparing to launch"), done: 0, total: 0 };
  bar.hidden = false;
  bar.classList.toggle('indeterminate', !v.total);
  $('i', bar).style.width = v.total ? (v.done / v.total * 100) + '%' : '';
  pill.hidden = false;
  pill.innerHTML = `<span class="spin"></span>${esc(v.label)}${v.total ? ` ${v.done}${tr(" из "," of ")}${v.total}` : '…'}`;
}
const phases = t => JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.phase])));
async function checkUpdate(manual) {
  S.upd = { ...(S.upd || {}), busy: manual ? 'check' : false };
  try {
    const d = await api('app.update_check', {});
    S.upd = { ...d, checked: true, busy: false };
    if (d.available && !manual) toast(`${tr("Вышла новая версия ","New version released ")}${d.latest}${tr(". Установить: Настройки → Обновления",". Install: Settings → Updates")}`, 'info');
    if (manual) toast(d.available ? `${tr("Найдена версия ","Version found ")}${d.latest}` : tr("У тебя последняя версия","You have the latest version."), d.available ? 'info' : 'ok');
  } catch (e) { S.upd = { ...S.upd, busy: false, error: manual ? e.message : '' }; if (manual) toast(e.message, 'error'); }
  if (!manual) { try { renderRail(route()); } catch (e) { } }
}
async function pollLoop() {
  for (;;) {
    try {
      const p = await apiGet('poll', { notice: S.nid });
      S.nid = p.notice;
      p.notices.forEach(n => toast(n.text, n.kind));
      const before = phases(S.tasks);
      for(const [key,t] of Object.entries(p.tasks)){
        if(['error','crashed'].includes(t.phase)&&S.tasks[key]?.phase!==t.phase)crashHint(key).catch(()=>{});
      }
      S.tasks = p.tasks; S.prog = p.progress;
      updateProgressUI();
      if (before !== phases(S.tasks)) { await refresh(); render({ soft: true }); }
    } catch (e) { /* офлайн показывает request() */ }
    // ждём до следующего опроса, но «проснуться» можно раньше (S.wake) — например, сразу после нажатия «Играть»
    await new Promise(r => { S.wake = r; setTimeout(r, Object.values(S.tasks).some(t => t.phase === 'preparing') ? 500 : 1500); });
  }
}

const SPLASH_FROM = Date.now();
function hideSplash() {
  const s = document.getElementById('splash');
  if (!s) return;
  setTimeout(() => { s.classList.add('out'); setTimeout(() => s.remove(), 450); }, Math.max(0, 1300 - (Date.now() - SPLASH_FROM)));
}
(async function init() {
  try { await refresh(); } catch (e) {
    $('#view').innerHTML = `${tr("<div class=\"page\"><div class=\"empty\"><h3>Не удалось загрузить данные</h3><p>","<div class=\"page\"><div class=\"empty\"><h3>Failed to load data</h3><p>")}${esc(e.message)}</p></div></div>`;
    hideSplash();
    return;
  }
  render();
  hideSplash();
  pollLoop();
  async function checkFriends(){
    try{if(friendsData?.enabled!==false)await friendsUpdate()}catch(e){if($('#atl-friends'))toast(e.message,'error')}
    setTimeout(checkFriends,5000);
  }
  checkFriends();
  checkUpdate(false);
  addEventListener('pagehide', () => navigator.sendBeacon('api/bye', '{}'));
})();


/* ====================== анимации интерфейса ====================== */
var ENTER_AT = 0, STAG_T = 0;
function fxEnter(r) {
  const key = r.name + '/' + (r.key || '') + '/' + (r.tab || '');
  const v = $('#view');
  if (!v) return;
  if (r.name === 'settings' && S.lastView === key) {
    const sb = $('.set-body');
    if (sb) { sb.classList.remove('enter'); void sb.offsetWidth; sb.classList.add('enter'); }
    return;
  }
  if (key === S.lastView) return;
  S.lastView = key;
  ENTER_AT = performance.now() + 2200;
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
}
new MutationObserver(muts => {
  if (performance.now() - ENTER_AT > 1800) return;
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    const items = n.matches('.card, .hit, .shot') ? [n] : [...n.querySelectorAll('.card, .hit, .shot')];
    if (items.length && !STAG_T) STAG_T = setTimeout(() => { ENTER_AT = -1e9; STAG_T = 0; }, 900);
    items.forEach(el => { if (el.classList.contains('stag')) return; const i = Math.min([...el.parentNode.children].indexOf(el), 14); el.style.setProperty('--i', i); el.classList.add('stag'); });
  }
}).observe(document.getElementById('view') || document.body, { childList: true, subtree: true });
addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('#view .pg, #view .tab, #view [data-act="nav"]')) ENTER_AT = performance.now(); });
addEventListener('keyup', e => { if (e.target.closest && e.target.closest('#view input')) ENTER_AT = performance.now() + 600; });
addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('.btn, .card-play, .set-nav button, .tab, .seg button');
  if (!b || b.disabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.append(s);
  setTimeout(() => s.remove(), 650);
}, true);

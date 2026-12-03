// วงล้อมหาสนุก (จอครู): นักเรียนสแกน QR ใส่ชื่อเล่น → ชื่อเข้าวงล้อ → ครูกดหมุน
// ครั้งแรกหมุนธรรมดา ครั้งต่อ ๆ ไปหมุนกวน ๆ (ถอยหลัง / หยุดหลอกแล้วไปต่อ / สั่น / คืบ / ย้อน / หมุนนรก)
// ข้อมูล quiz/wheel/{pin}: meta {hostUid,title,state,spin,win,createdAt} · players/{uid} {name,at,out?,kick?,manual?} · wins/{id}
import { connect, TS, isTeacher } from './db.js';
import { sfx, unlock } from './sound.js';
import { $, $$, esc, show, toast, confetti } from './ui.js';

const qs = new URLSearchParams(location.search);
const TAU = Math.PI * 2;
export const WCOL = ['#FF5D73', '#FF9F43', '#FFC93C', '#22C58B', '#1FB5C9', '#3BA3FF', '#7C6BFF', '#C064F5', '#FF6FB5'];
let DB = null, authed = '', pin = '', R = '', meta = {}, players = {}, wins = {}, unsubs = [];
let autoOut = true, spinNo = 0, lastTrick = '';

/* ───────── ล็อกอิน ───────── */
const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); return d; })
  .catch((e) => { console.error(e); document.documentElement.classList.remove('gc-wait'); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });
async function onUser(u) {
  if (u && isTeacher(u)) {
    if (authed === u.uid) return;
    authed = u.uid; document.documentElement.classList.remove('gc-wait');
    const last = sessionStorage.getItem('gc_wheel_pin');
    if (last) { const m = await DB.get(`quiz/wheel/${last}/meta`).catch(() => null); if (m && m.state !== 'end' && m.hostUid === DB.uid) { pin = last; return enterLive(); } }
    show('setup'); $('#whTitle').focus(); return;
  }
  authed = ''; show('login'); document.documentElement.classList.remove('gc-wait');
  const wrong = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrong ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์` : '';
  $('#loginBtn').hidden = !!wrong; $('#switchBtn').hidden = !wrong;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

$('#whOpen').onclick = async () => {
  unlock(); $('#whOpen').disabled = true;
  const title = $('#whTitle').value.trim() || 'วงล้อมหาสนุก';
  try {
    do { pin = String(100000 + Math.floor(Math.random() * 900000)); } while (await DB.get(`quiz/wheel/${pin}/meta`));
    await DB.set(`quiz/wheel/${pin}`, { meta: { hostUid: DB.uid, title, state: 'live', createdAt: TS } });
    await enterLive(); openQr();
  } catch (e) { console.error(e); toast('เปิดวงล้อไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  $('#whOpen').disabled = false;
};

/* ───────── จอหน้าห้อง ───────── */
async function enterLive() {
  R = `quiz/wheel/${pin}`; sessionStorage.setItem('gc_wheel_pin', pin);
  $('#lvPin').textContent = pin; show('live');
  try { autoOut = localStorage.getItem('gc_wheel_auto') !== '0'; } catch {}
  $('#whAuto').checked = autoOut;
  const on = (p, cb) => unsubs.push(DB.on(`${R}/${p}`, cb));
  on('meta', (v) => { meta = v || {}; $('#lvTitle').textContent = meta.title || 'วงล้อมหาสนุก'; });
  on('players', (v) => {
    const before = new Set(pool().map((p) => p.uid));
    players = v || {};
    const added = pool().filter((p) => !before.has(p.uid));
    if (added.length && !spinning) { try { sfx.pop(); } catch {} }
    drawSide(); if (!spinning) rebuild();
  });
  on('wins', (v) => { wins = v || {}; drawWins(); });
  sizeWheel();
}
const pool = () => Object.entries(players).filter(([, p]) => p && p.name && !p.out && !p.kick).map(([uid, p]) => ({ uid, ...p })).sort((a, b) => (a.at || 0) - (b.at || 0));

function drawSide() {
  const all = Object.entries(players).filter(([, p]) => p?.name && !p.kick).map(([uid, p]) => ({ uid, ...p })).sort((a, b) => (a.at || 0) - (b.at || 0));
  const inn = all.filter((p) => !p.out), out = all.filter((p) => p.out);
  $('#lvJoined').textContent = inn.length;
  $('#whCount').textContent = inn.length;
  $('#whList').innerHTML = inn.length ? inn.map((p, i) => `<span class="wh-chip" style="--c:${WCOL[i % WCOL.length]}"><i></i>${esc(p.name)}${p.manual ? '<small>✍️</small>' : ''}<button data-kick="${esc(p.uid)}" title="เอาออกจากวงล้อ">✕</button></span>`).join('')
    : '<p class="wh-empty">📱 ยังไม่มีใคร — กด <b>PIN</b> ด้านบนเพื่อขึ้น QR ให้นักเรียนสแกน</p>';
  $('#whOutBox').hidden = !out.length;
  $('#whOut').innerHTML = out.map((p) => `<span class="wh-chip out"><i></i>${esc(p.name)}<button data-back="${esc(p.uid)}" title="คืนกลับเข้าวงล้อ">↺</button></span>`).join('');
  $$('#whList [data-kick]').forEach((b) => (b.onclick = () => { if (spinning) return; const p = players[b.dataset.kick]; DB.update(`${R}/players/${b.dataset.kick}`, p?.manual ? { kick: true } : { out: true }); }));
  $$('#whOut [data-back]').forEach((b) => (b.onclick = () => !spinning && DB.update(`${R}/players/${b.dataset.back}`, { out: false })));
  $('#spinBtn').disabled = spinning || inn.length < 1;
}
function drawWins() {
  const list = Object.values(wins).sort((a, b) => (b.at || 0) - (a.at || 0));
  $('#whWins').innerHTML = list.length ? list.map((w, i) => `<li><b>${list.length - i}</b><span>${esc(w.name)}</span><small>${w.trick ? esc(w.trick) : ''}</small></li>`).join('') : '<li class="wh-empty">ยังไม่มี — กดหมุนเลย!</li>';
}
$('#whAdd').onsubmit = (e) => {
  e.preventDefault();
  const names = $('#whAddIn').value.split(/[,\n]/).map((s) => s.trim().replace(/\s+/g, ' ').slice(0, 20)).filter(Boolean);
  if (!names.length) return;
  const up = {}; names.forEach((n, i) => (up[`m${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 5)}`] = { name: n, at: Date.now() + i, manual: true }));
  DB.update(`${R}/players`, up); $('#whAddIn').value = ''; sfx.pop();
};
$('#whAuto').onchange = () => { autoOut = $('#whAuto').checked; try { localStorage.setItem('gc_wheel_auto', autoOut ? '1' : '0'); } catch {} };
$('#whReset').onclick = () => {
  const up = {}; Object.entries(players).forEach(([u, p]) => p?.out && (up[`${u}/out`] = false));
  if (Object.keys(up).length) { DB.update(`${R}/players`, up); toast('คืนทุกคนเข้าวงล้อแล้ว'); }
};

/* ───────── วาดวงล้อ ───────── */
const cv = $('#wheel'), ctx = cv.getContext('2d');
let S = 0, dpr = 1, wheelImg = null, seg = TAU, items = [], rot = 0, spinning = false, idle = true, lastIdx = -1, lastTick = 0;
function sizeWheel() {
  const box = $('#whStage').getBoundingClientRect();
  const s = Math.max(240, Math.floor(Math.min(box.width - 24, box.height - 24)));
  dpr = Math.min(2, devicePixelRatio || 1); S = s;
  cv.style.width = cv.style.height = s + 'px'; cv.width = cv.height = Math.round(s * dpr);
  $('#whWrap').style.setProperty('--s', s + 'px');
  rebuild();
}
addEventListener('resize', () => { clearTimeout(sizeWheel.t); sizeWheel.t = setTimeout(() => !spinning && sizeWheel(), 150); });

function rebuild() {
  items = pool(); const n = Math.max(1, items.length); seg = TAU / n;
  const W = cv.width, r = W / 2, R0 = r * 0.93;
  const off = wheelImg && wheelImg.width === W ? wheelImg : Object.assign(document.createElement('canvas'), { width: W, height: W });
  const g = off.getContext('2d'); g.clearRect(0, 0, W, W); g.save(); g.translate(r, r);
  if (!items.length) {
    g.beginPath(); g.arc(0, 0, R0, 0, TAU); g.fillStyle = '#EEE9FF'; g.fill();
    g.fillStyle = '#9A90C8'; g.font = `600 ${r * 0.075}px 'IBM Plex Sans Thai Looped', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('รอนักเรียนสแกนเข้า…', 0, -r * 0.42);
  }
  items.forEach((p, i) => {
    const a0 = i * seg - Math.PI / 2, a1 = a0 + seg, col = WCOL[i % WCOL.length] === WCOL[0] && i === items.length - 1 && i > 0 ? WCOL[4] : WCOL[i % WCOL.length];
    const gr = g.createRadialGradient(0, 0, R0 * 0.15, 0, 0, R0);
    gr.addColorStop(0, shade(col, 0.35)); gr.addColorStop(0.75, col); gr.addColorStop(1, shade(col, -0.12));
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R0, a0, a1); g.closePath(); g.fillStyle = gr; g.fill();
    if (items.length > 1) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1.5, r * 0.008); g.stroke(); }
    // ชื่อ (เขียนตามรัศมี)
    g.save(); g.rotate(a0 + seg / 2);
    const fs = Math.max(10 * dpr, Math.min(r * 0.11, (seg * R0 * 0.62) * 0.9, r * 1.25 / Math.max(4, [...p.name].length)));
    g.font = `700 ${fs}px 'IBM Plex Sans Thai Looped', 'Fredoka', sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle';
    let t = p.name; const maxW = R0 * 0.66; while (g.measureText(t).width > maxW && t.length > 2) t = t.slice(0, -2) + '…';
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillText(t, R0 * 0.9, fs * 0.08);
    g.fillStyle = '#fff'; g.fillText(t, R0 * 0.9 - 1, 0); g.restore();
  });
  // ขอบนอก
  g.beginPath(); g.arc(0, 0, R0, 0, TAU); g.lineWidth = r * 0.07; g.strokeStyle = '#2B2350'; g.stroke();
  g.beginPath(); g.arc(0, 0, R0 + r * 0.035, 0, TAU); g.lineWidth = r * 0.012; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke();
  g.restore(); wheelImg = off; lastIdx = -1;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
const idxAt = (a) => { const n = items.length || 1; return Math.floor((((-a % TAU) + TAU) % TAU) / seg) % n; };

let lightT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (!wheelImg || !$('#scr-live').classList.contains('on')) return;
  if (idle && !spinning) rot += 0.0016;
  const W = cv.width, r = W / 2;
  ctx.clearRect(0, 0, W, W);
  ctx.save(); ctx.translate(r, r);
  ctx.save(); ctx.rotate(rot); ctx.drawImage(wheelImg, -r, -r); ctx.restore();
  // ไฟรอบวง
  const nL = 28, R1 = r * 0.93, on = Math.floor(t / (spinning ? 90 : 420)) % 2;
  for (let i = 0; i < nL; i++) {
    const a = (i / nL) * TAU + rot * 0.0; const lit = (i % 2) === on;
    ctx.beginPath(); ctx.arc(Math.cos(a) * R1, Math.sin(a) * R1, r * 0.018, 0, TAU);
    ctx.fillStyle = lit ? '#FFE680' : '#8C7BD6'; ctx.shadowColor = lit ? '#FFD23F' : 'transparent'; ctx.shadowBlur = lit ? r * 0.04 : 0; ctx.fill();
  }
  ctx.shadowBlur = 0; ctx.restore();
  // ชื่อที่ชี้อยู่ + เสียงติ๊ก
  if (items.length) {
    const i = idxAt(rot);
    if (i !== lastIdx) {
      if (spinning && t - lastTick > 45) { try { sfx.tick(); } catch {} lastTick = t; flap(); }
      lastIdx = i; $('#whNow').textContent = items[i]?.name || '';
    }
  }
  lightT = t;
}
requestAnimationFrame(frame);
function flap() { const p = $('#whPtr'); p.classList.remove('flap'); void p.offsetWidth; p.classList.add('flap'); }

/* ───────── การหมุน (ท่ากวน ๆ) ───────── */
const E = {
  outQuart: (p) => 1 - Math.pow(1 - p, 4),
  outExpo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
  inOutCubic: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  inOutSine: (p) => -(Math.cos(Math.PI * p) - 1) / 2,
  outBack: (p) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
  outSine: (p) => Math.sin((p * Math.PI) / 2),
};
const rnd = (a, b) => a + Math.random() * (b - a);
const fwdTo = (i, u, base, turns) => { const want = -(i + u) * seg; return want + Math.ceil((base + turns * TAU - want) / TAU) * TAU; };
const backTo = (i, u, base, turns) => { const want = -(i + u) * seg; return want + Math.floor((base - turns * TAU - want) / TAU) * TAU; };
const mod = (i) => { const n = items.length; return ((i % n) + n) % n; };

// แต่ละท่า คืน [ขั้นตอน] — {to, d, e} หมุนไปมุม to · {wait, say} หยุดพร้อมคำพูด · {shake} สั่น
const TRICKS = {
  normal: { name: '', plan(w, r0) { return [{ to: fwdTo(w, rnd(0.2, 0.8), r0, rnd(5, 6.5)), d: rnd(5200, 6200), e: 'outQuart' }]; } },
  back: { name: 'ถอยหลัง 🔙', plan(w, r0) {
    const f = mod(w + 1 + Math.floor(Math.random() * Math.max(1, items.length - 1)));
    const r1 = fwdTo(f, 0.5, r0, rnd(4, 5));
    return [{ to: r1, d: 4600, e: 'outQuart' }, { wait: 1000, say: 'ได้แล้ว…?' , hint: f }, { say: 'ถอยหลังงงง! 🔙' }, { to: backTo(w, rnd(0.25, 0.75), r1, rnd(0.6, 1.4)), d: 3000, e: 'inOutCubic' }];
  } },
  restart: { name: 'หยุดหลอก 😜', plan(w, r0) {
    const f = mod(w + 1 + Math.floor(Math.random() * Math.max(1, items.length - 1)));
    const r1 = fwdTo(f, 0.5, r0, rnd(4, 5));
    return [{ to: r1, d: 4600, e: 'outQuart' }, { wait: 1200, say: 'เย้…', hint: f }, { say: 'ยังไม่จบ! 😜' }, { to: fwdTo(w, rnd(0.25, 0.75), r1, rnd(1.5, 2.5)), d: 3800, e: 'inOutCubic' }];
  } },
  shake: { name: 'สั่นแล้วไปต่อ 🫨', plan(w, r0) {
    const f = mod(w + 1), r1 = fwdTo(f, 0.05, r0, rnd(4.5, 5.5));
    return [{ to: r1, d: 5200, e: 'outQuart' }, { say: 'สั่น… สั่น… 🫨', hint: f }, { shake: 1900, amp: seg * 0.09 }, { to: fwdTo(w, rnd(0.55, 0.8), r1, 0), d: 900, e: 'outBack' }];
  } },
  creep: { name: 'คืบทีละช่อง 🐌', plan(w, r0) {
    const k = Math.min(3, Math.max(1, items.length - 1)), f = mod(w + k);
    let r = fwdTo(f, 0.5, r0, rnd(4, 5)); const steps = [{ to: r, d: 4400, e: 'outQuart' }];
    const lines = ['อีกนิด… 🐌', 'อีกนิดนึง…', 'อีกช่องเดียว!'];
    for (let j = 0; j < k; j++) { steps.push({ wait: 650, say: lines[j + 3 - k] }); r += seg; steps.push({ to: r, d: 520, e: 'outBack' }); }
    return steps;
  } },
  roll: { name: 'ไหลกลับ 🫠', plan(w, r0) {
    const f = mod(w - 1), r1 = fwdTo(f, 0.6, r0, rnd(4.5, 5.5));
    return [{ to: r1, d: 5000, e: 'outQuart' }, { wait: 700, say: 'เอ๊ะ…', hint: f }, { say: 'ไหลกลับ~ 🫠' }, { to: backTo(w, rnd(0.3, 0.6), r1, 0), d: 1700, e: 'inOutSine' }];
  } },
  turbo: { name: 'หมุนนรก 🌪️', plan(w, r0) {
    const r1 = r0 - 0.5;
    return [{ say: 'ง้าง… 💪' }, { to: r1, d: 800, e: 'outSine' }, { say: 'หมุนนรก! 🌪️' }, { to: fwdTo(w, rnd(0.25, 0.75), r1, rnd(12, 15)), d: 4600, e: 'outExpo' }];
  } },
};

function say(txt) {
  const b = $('#whSay'); if (!txt) { b.classList.remove('on'); return; }
  b.textContent = txt; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); try { sfx.whoosh(); } catch {}
}
const anim = (from, to, d, e) => new Promise((res) => {
  const t0 = performance.now();
  (function step(t) { const p = Math.min(1, (t - t0) / d); rot = from + (to - from) * E[e](p); if (p < 1) requestAnimationFrame(step); else res(); })(t0);
});
const shakeIt = (d, amp) => new Promise((res) => {
  const base = rot, t0 = performance.now();
  (function step(t) { const p = Math.min(1, (t - t0) / d); rot = base + Math.sin(p * Math.PI * 14) * amp * (0.4 + p); if (p < 1) requestAnimationFrame(step); else { rot = base; res(); } })(t0);
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function spin() {
  if (spinning) return;
  rebuild();
  if (!items.length) return toast('ยังไม่มีชื่อในวงล้อ — ให้นักเรียนสแกน QR ก่อน');
  unlock(); spinning = true; idle = false; drawSide(); $('#whWrap').classList.add('spin'); closeWin();
  const w = Math.floor(Math.random() * items.length), who = items[w];
  spinNo++;
  let key = 'normal';
  if (spinNo > 1 && items.length > 1) { const ks = Object.keys(TRICKS).filter((k) => k !== 'normal' && k !== lastTrick); key = ks[Math.floor(Math.random() * ks.length)]; }
  if (DB.mode === 'local' && TRICKS[qs.get('trick')] && spinNo > 1) key = qs.get('trick');   // ทดสอบในเครื่องเท่านั้น
  lastTrick = key;
  DB.update(`${R}/meta`, { spin: { at: TS, n: spinNo } }).catch(() => {});
  try { sfx.drumroll?.(); } catch {}
  for (const st of TRICKS[key].plan(w, rot)) {
    if (st.say !== undefined) say(st.say);
    if (st.to !== undefined) await anim(rot, st.to, st.d, st.e);
    if (st.shake) await shakeIt(st.shake, st.amp);
    if (st.wait) await sleep(st.wait);
  }
  say('');
  const got = items[idxAt(rot)] || who;   // ยึดตามที่เข็มชี้จริง
  spinning = false; $('#whWrap').classList.remove('spin'); drawSide(); rebuild();
  if (DB.mode === 'local') window.__whLast = { want: who.name, got: got.name, key };
  showWin(got, TRICKS[key].name);
  const win = { uid: got.uid, name: got.name, at: TS, n: spinNo, trick: TRICKS[key].name || '' };
  DB.update(`${R}/meta`, { win, spin: null }).catch(() => {});
  DB.set(`${R}/wins/w${Date.now().toString(36)}`, win).catch(() => {});
}
$('#spinBtn').onclick = spin;
$('#whHub').onclick = spin;
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input,textarea,select,button')) return;
  if (!$('#scr-live').classList.contains('on')) return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if ($('#winBox').hidden) spin(); else $('#winKeep').click(); }
  if (e.key === 'Escape') { $('#qrBig').hidden = true; }
});

/* ───────── ผู้โชคดี ───────── */
let cur = null;
function showWin(p, trick) {
  cur = p;
  $('#winName').textContent = p.name; $('#winTrick').textContent = trick ? `ท่า: ${trick}` : 'หมุนรอบแรก';
  $('#winOut').classList.toggle('gold', autoOut); $('#winStay').classList.toggle('gold', !autoOut);
  $('#winBox').hidden = false; try { sfx.fanfare(); setTimeout(() => sfx.cheer?.(), 500); } catch {}
  confetti(220, 4200);
}
function closeWin() { $('#winBox').hidden = true; }
$('#winOut').onclick = () => { if (cur) DB.update(`${R}/players/${cur.uid}`, { out: true }); cur = null; closeWin(); };
$('#winKeep').onclick = () => { if (autoOut) $('#winOut').click(); else { cur = null; closeWin(); } };
$('#winStay').onclick = () => { cur = null; closeWin(); };
$('#winAgain').onclick = () => { $('#winKeep').click(); setTimeout(spin, 250); };

/* ───────── QR · ปิดวงล้อ ───────── */
const joinUrl = () => { const u = new URL('wq.html', location.href); u.search = ''; u.searchParams.set('pin', pin); if (DB?.mode === 'local' && qs.has('local')) u.searchParams.set('local', '1'); return u.href; };
function openQr() {
  $('#qrBigImg').innerHTML = '';
  const size = Math.floor(Math.min(innerWidth * 0.55, innerHeight * 0.74));
  if (window.QRCode) new window.QRCode($('#qrBigImg'), { text: joinUrl(), width: size, height: size, colorDark: '#2B2350', colorLight: '#ffffff' });
  const u = new URL('wq.html', location.href); $('#qrBigUrl').textContent = u.host + u.pathname;
  $('#qrBigPin').textContent = pin.replace(/(\d{3})(\d{3})/, '$1 $2'); $('#qrBig').hidden = false;
}
$('#pinPill').onclick = openQr;
$('#qrClose').onclick = () => ($('#qrBig').hidden = true);
$('#qrBig').onclick = (e) => e.target === $('#qrBig') && ($('#qrBig').hidden = true);
$('#lvEnd').onclick = async () => {
  if (!confirm('ปิดวงล้อนี้? นักเรียนจะเข้าห้องนี้ไม่ได้อีก')) return;
  await DB.update(`${R}/meta`, { state: 'end' });
  unsubs.forEach((u) => u && u()); unsubs = [];
  sessionStorage.removeItem('gc_wheel_pin'); pin = ''; R = ''; players = {}; wins = {}; spinNo = 0; lastTrick = '';
  show('setup'); toast('ปิดวงล้อแล้ว');
};

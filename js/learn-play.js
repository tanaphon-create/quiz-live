// โหมดจัดการเรียนรู้ (มือถือนักเรียน): สแกน QR → ใส่ชื่อเล่น (หรือไม่ระบุตัวตน) → ตอบทีละข้อตามที่ครูเปิด
import { connect, TS } from './db.js';
import { sfx, unlock } from './sound.js';
import { $, esc, show, toast } from './ui.js';
import { TYPES, CHOICE_C, FACES, SCALE_LBL } from './learn-viz.js?v=20261203c';

const qs = new URLSearchParams(location.search), NK = 'gc_learn_nick';
let DB, pin = qs.get('pin') || '', R = '', meta = null, room = [], me = null, mine = null, mineUnsub = null, curQ = -1;
$('#pinIn').value = pin; if (pin) $('#pinIn').hidden = true;
try { $('#nickIn').value = localStorage.getItem(NK) || ''; } catch {}

const ready = connect().then((d) => { DB = d; return d; }).catch(() => toast('เชื่อมต่อไม่ได้ ลองรีเฟรช', 5000));
ready.then(async () => {
  if (!pin) { $('#lqRoom').textContent = 'ใส่รหัสห้องจากจอครู'; return; }
  if (!(await loadRoom())) return;
  const p = await DB.get(`${R}/players/${DB.uid}`);
  if (p) { me = p; return enter(); }
  if (meta.anon) return join('');   // ไม่ระบุตัวตน: เข้าเลย ไม่ต้องกรอกอะไร
});
async function loadRoom() {
  R = `quiz/learn/${pin}`; meta = await DB.get(`${R}/meta`);
  if (!meta || meta.state === 'end') { $('#lqRoom').textContent = meta ? 'กิจกรรมนี้จบแล้ว' : 'ไม่พบห้องนี้ — ตรวจ PIN'; $('#pinIn').hidden = false; return false; }
  $('#lqRoom').textContent = meta.title; $('#nickIn').hidden = !!meta.anon; $('#anonNote').hidden = !meta.anon;
  if (!meta.anon) $('#nickIn').focus();
  return true;
}
$('#joinForm').onsubmit = async (e) => {
  e.preventDefault(); unlock(); if (!(await ready)) return;
  const p = ($('#pinIn').value || '').replace(/\D/g, '');
  if (p.length !== 6) return toast('PIN ต้องเป็นตัวเลข 6 หลัก');
  if (p !== pin || !meta) { pin = p; if (!(await loadRoom())) return; }
  let name = '';
  if (!meta.anon) { name = $('#nickIn').value.trim().replace(/\s+/g, ' ').slice(0, 20); if (!name) { $('#nickIn').hidden = false; $('#nickIn').focus(); return toast('ใส่ชื่อเล่นก่อนนะ'); } try { localStorage.setItem(NK, name); } catch {} }
  join(name);
};
async function join(name) {
  me = { name, at: TS };
  try { await DB.set(`${R}/players/${DB.uid}`, me); } catch (e) { console.error(e); return toast('เข้าร่วมไม่ได้ ลองใหม่'); }
  sfx.pop(); enter();
}
function enter() {
  show('main');
  $('#lqWho').textContent = meta.anon ? '🙈 ไม่ระบุตัวตน' : `🙋 ${me.name}`;
  try { DB.onDisconnect(`${R}/players/${DB.uid}/online`, false); DB.connected((c) => c && DB.update(`${R}/players/${DB.uid}`, { online: true })); } catch {}
  DB.on(`${R}/qs`, (v) => { room = v || []; render(); });
  DB.on(`${R}/meta`, (m) => {
    meta = m || {}; $('#lqTitle').textContent = meta.title || '';
    if (meta.cur !== curQ) { curQ = meta.cur; mineUnsub && mineUnsub(); mine = null; draft = null; mineUnsub = DB.on(`${R}/ans/${curQ}/${DB.uid}`, (a) => { mine = a; render(); }); if (navigator.vibrate) navigator.vibrate(40); }
    render();
  });
}
let draft = null;   // คำตอบที่กำลังพิมพ์ (ไม่หายเวลาหน้าจอวาดใหม่)
function render() {
  const body = $('#lqBody'), q = room[meta?.cur];
  if (meta?.state === 'end') { body.innerHTML = '<div class="lq-msg"><div class="lq-ico">👋</div><h2>จบกิจกรรมแล้ว</h2><p>ขอบคุณที่ร่วมตอบนะ!</p></div>'; return; }
  if (!q) { body.innerHTML = '<div class="lq-msg"><div class="lq-ico">⏳</div><h2>รอครูเปิดคำถาม</h2></div>'; return; }
  const open = meta.open, sent = mine != null;
  const typing = document.activeElement?.closest?.('#lqBody') && document.activeElement.matches('input,textarea');
  if (typing && body.dataset.q === String(meta.cur) && body.dataset.open === String(open)) return;   // กำลังพิมพ์อยู่ ไม่วาดทับ
  body.dataset.q = meta.cur; body.dataset.open = open;
  const head = `<div class="lq-q card"><span class="lq-no">ข้อ ${meta.cur + 1}/${room.length} · ${TYPES[q.type].icon} ${TYPES[q.type].name}</span><h2>${esc(q.text)}</h2></div>`;
  let input = '';
  if (q.type === 'poll') input = `<div class="lq-choices">${q.choices.map((c, i) => `<button class="lq-ch ${sent && mine.v === i ? 'sel' : ''} ${q.reveal && q.correct === i ? 'right' : ''}" style="--c:${CHOICE_C[i % 6]}" data-v="${i}" ${open ? '' : 'disabled'}><b>${String.fromCharCode(65 + i)}</b><span>${esc(c)}</span></button>`).join('')}</div>`;
  else if (q.type === 'scale') input = `<div class="lq-scale">${FACES.map((f, i) => `<button class="lq-sc ${sent && mine.v === i + 1 ? 'sel' : ''}" data-v="${i + 1}" ${open ? '' : 'disabled'}><b>${f}</b><span>${i + 1}</span><small>${SCALE_LBL[i]}</small></button>`).join('')}</div>`;
  else if (q.type === 'word') { const w = draft ?? (sent ? String(mine.v).split('|') : ['', '', '']); input = `<form class="lq-words" id="lqForm">${[0, 1, 2].map((i) => `<input class="input" maxlength="25" placeholder="คำที่ ${i + 1}${i ? ' (ไม่บังคับ)' : ''}" value="${esc(w[i] || '')}" ${open ? '' : 'disabled'}>`).join('')}<button class="btn gold big" ${open ? '' : 'disabled'}>${sent ? 'ส่งใหม่ ✓' : 'ส่ง ➤'}</button></form>`; }
  else { const v = draft ?? (sent ? mine.v : ''); input = `<form class="lq-text" id="lqForm"><textarea class="input" rows="4" maxlength="200" placeholder="พิมพ์คำตอบของคุณ…" ${open ? '' : 'disabled'}>${esc(v)}</textarea><div class="lq-row"><small id="lqLen">${String(v).length}/200</small><span class="sp"></span><button class="btn gold big" ${open ? '' : 'disabled'}>${sent ? 'แก้คำตอบ ✓' : 'ส่ง ➤'}</button></div></form>`; }
  const st = !open ? (sent ? '⏸ ครูปิดรับคำตอบแล้ว — ดูผลบนจอหน้าห้อง' : '⏸ ครูปิดรับคำตอบข้อนี้แล้ว') : sent ? '✅ ส่งแล้ว — เปลี่ยนได้จนกว่าครูปิดรับ · ดูผลบนจอหน้าห้อง' : '';
  body.innerHTML = head + input + (st ? `<p class="lq-st ${sent ? 'ok' : ''}">${st}</p>` : '') + (q.type === 'poll' && q.reveal && q.correct != null ? `<p class="lq-st ${mine?.v === q.correct ? 'ok' : 'bad'}">${mine?.v === q.correct ? '🎉 ตอบถูก!' : `เฉลยคือ ${String.fromCharCode(65 + q.correct)}`}</p>` : '');
  body.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => send(+b.dataset.v)));
  const f = $('#lqForm');
  if (f) {
    f.oninput = () => { draft = q.type === 'word' ? [...f.querySelectorAll('input')].map((x) => x.value) : f.querySelector('textarea').value; const l = $('#lqLen'); if (l) l.textContent = `${draft.length}/200`; };
    f.onsubmit = (e) => {
      e.preventDefault();
      if (q.type === 'word') { const w = [...f.querySelectorAll('input')].map((x) => x.value.trim().replace(/[|]/g, ' ')).filter(Boolean); if (!w.length) return toast('พิมพ์อย่างน้อย 1 คำ'); send(w.join('|')); }
      else { const t = f.querySelector('textarea').value.trim(); if (!t) return toast('พิมพ์คำตอบก่อนนะ'); send(t); }
    };
  }
}
async function send(v) {
  if (!meta.open) return toast('ครูปิดรับคำตอบแล้ว');
  unlock(); sfx.tap(); if (navigator.vibrate) navigator.vibrate(30);
  draft = null; document.activeElement?.blur?.();
  try { await DB.set(`${R}/ans/${meta.cur}/${DB.uid}`, { v, at: TS, ...(meta.anon ? {} : { name: me.name }) }); sfx.pop(); }
  catch (e) { console.error(e); toast('ส่งไม่ทัน — ครูอาจปิดรับคำตอบแล้ว'); }
}

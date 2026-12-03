// วงล้อมหาสนุก (มือถือนักเรียน): สแกน QR → ใส่ชื่อเล่น → ชื่อเข้าวงล้อบนจอครู → ลุ้นว่าเป็นผู้โชคดีไหม
import { connect, TS } from './db.js';
import { sfx, unlock } from './sound.js';
import { $, esc, show, toast, confetti } from './ui.js';

const qs = new URLSearchParams(location.search), NK = 'gc_learn_nick';
let DB, pin = qs.get('pin') || '', R = '', meta = null, me = null, joinedAt = 0, lastWin = 0;
$('#pinIn').value = pin; if (pin) $('#pinIn').hidden = true;
try { $('#nickIn').value = localStorage.getItem(NK) || ''; } catch {}

const ready = connect().then((d) => { DB = d; return d; }).catch(() => toast('เชื่อมต่อไม่ได้ ลองรีเฟรช', 5000));
ready.then(async () => {
  if (!pin) { $('#wqRoom').textContent = 'ใส่รหัสห้องจากจอครู'; return; }
  if (!(await loadRoom())) return;
  const p = await DB.get(`${R}/players/${DB.uid}`);
  if (p?.name && !p.kick) { me = p; enter(); } else $('#nickIn').focus();
});
async function loadRoom() {
  R = `quiz/wheel/${pin}`; meta = await DB.get(`${R}/meta`);
  if (!meta || meta.state === 'end') { $('#wqRoom').textContent = meta ? 'วงล้อนี้ปิดแล้ว' : 'ไม่พบห้องนี้ — ตรวจ PIN'; $('#pinIn').hidden = false; return false; }
  $('#wqRoom').textContent = '🎡 ' + (meta.title || 'วงล้อมหาสนุก');
  return true;
}
$('#joinForm').onsubmit = async (e) => {
  e.preventDefault(); unlock(); if (!(await ready)) return;
  const p = ($('#pinIn').value || '').replace(/\D/g, '');
  if (p.length !== 6) return toast('PIN ต้องเป็นตัวเลข 6 หลัก');
  if (p !== pin || !meta) { pin = p; if (!(await loadRoom())) return; }
  const name = $('#nickIn').value.trim().replace(/\s+/g, ' ').slice(0, 20);
  if (!name) { $('#nickIn').focus(); return toast('ใส่ชื่อเล่นก่อนนะ'); }
  try { localStorage.setItem(NK, name); } catch {}
  try { await DB.update(`${R}/players/${DB.uid}`, { name, at: TS }); } catch (err) { console.error(err); return toast('ใส่ชื่อไม่สำเร็จ ลองใหม่'); }
  me = { name }; sfx.pop(); enter();
};
function enter() {
  show('main'); joinedAt = DB.now() - 2000;
  DB.on(`${R}/players/${DB.uid}`, (p) => { me = p || me; render(); });
  DB.on(`${R}/meta`, (m) => {
    meta = m || {};
    const w = meta.win;
    if (w && w.at && w.at !== lastWin) {
      const isNew = lastWin !== 0 || w.at > joinedAt; lastWin = w.at;
      if (isNew && w.uid === DB.uid) { confetti(200, 4500); try { sfx.fanfare(); } catch {} if (navigator.vibrate) navigator.vibrate([120, 60, 120, 60, 300]); }
    }
    render();
  });
}
let shown = '';
function put(html, isMe = false) { const k = (isMe ? '1' : '0') + html; if (k === shown) return; shown = k; const c = $('#wqCard'); c.classList.toggle('me', isMe); c.innerHTML = html; }
function render() {
  const w = meta?.win;
  if (meta?.state === 'end') { put('<div class="wq-ico">👋</div><h2>วงล้อปิดแล้ว</h2><p>ขอบคุณที่ร่วมสนุกนะ!</p>'); return; }
  if (me?.kick) { put('<div class="wq-ico">🙈</div><h2>ครูเอาชื่อออกจากวงล้อแล้ว</h2>'); return; }
  const name = `<div class="wq-name">${esc(me?.name || '')}</div>`;
  if (meta?.spin) { put(`<div class="wq-ico spin">🎡</div><h2>กำลังหมุน…</h2><p>ลุ้นเลย! จะเป็นเราไหมนะ 🤞</p>${name}`); return; }
  if (w && w.uid === DB.uid && w.at > joinedAt - 1) { put(`<div class="wq-ico">🏆</div><h2>เราคือผู้โชคดี!</h2>${name}<p>ดูจอหน้าห้องได้เลย 🎉</p>`, true); return; }
  const last = w ? `<p class="wq-last">ผู้โชคดีล่าสุด: <b>${esc(w.name)}</b></p>` : '';
  if (me?.out) { put(`<div class="wq-ico">🎉</div><h2>เราได้รับเลือกไปแล้ว</h2>${name}<p>ชื่อออกจากวงล้อแล้ว รอเพื่อน ๆ ลุ้นต่อนะ</p>${last}`); return; }
  put(`<div class="wq-ico">🎡</div><h2>ชื่อเราอยู่ในวงล้อแล้ว!</h2>${name}<p>รอครูกดหมุน แล้วดูจอหน้าห้อง</p>${last}`);
}

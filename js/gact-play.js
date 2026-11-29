// ตอบคำถามกลุ่ม (เครื่องตัวแทนกลุ่ม): สแกนเข้า → เลือกกลุ่ม (กลุ่มละ 1 เครื่อง) → ตอบ A B C D → ดูเฉลย
import { connect, TS } from './db.js';
import { sfx, unlock } from './sound.js';
import { $, esc, show, toast, confetti, mascotOf } from './ui.js';
import { renderAvatar } from './avatar.js?v=20261129a';

const L = ['A', 'B', 'C', 'D'];
const LC = { A: '#FF5D73', B: '#3BA3FF', C: '#F5A524', D: '#22C58B' };
const qs = new URLSearchParams(location.search);
let DB, pin = qs.get('pin') || '', R = '', meta = null, groups = {}, devs = {}, cur = {}, my = null, gid = '', ansUnsub = null, lastRev = '';

$('#pinIn').value = pin;
if (pin) $('#pinIn').hidden = true;
const ready = connect().then((d) => { DB = d; return d; }).catch(() => toast('เชื่อมต่อไม่ได้ ลองรีเฟรช', 5000));
ready.then(async () => {
  if (!pin) { $('#gqRoom').textContent = 'ใส่รหัสห้องจากจอครู'; return; }
  if (await loadRoom()) await pickGroup();
});
async function loadRoom() {
  R = `quiz/gact/${pin}`;
  meta = await DB.get(`${R}/meta`);
  if (!meta || meta.state === 'end') { $('#gqRoom').textContent = meta ? 'กิจกรรมนี้จบแล้ว' : 'ไม่พบห้องนี้ — ตรวจ PIN อีกครั้ง'; $('#pinIn').hidden = false; return false; }
  $('#gqRoom').textContent = meta.title;
  return true;
}
$('#joinForm').onsubmit = async (e) => {
  e.preventDefault(); unlock(); if (!(await ready)) return;
  const p = ($('#pinIn').value || '').replace(/\D/g, '');
  if (p.length !== 6) return toast('PIN ต้องเป็นตัวเลข 6 หลัก');
  pin = p; if (await loadRoom()) await pickGroup();
};

/* ── เลือกกลุ่ม: เครื่องนี้เคยเข้ากลุ่มไหน → เข้าต่อเลย · กลุ่มที่มีเครื่องแล้วกดไม่ได้ ── */
async function pickGroup() {
  groups = (await DB.get(`${R}/groups`)) || {};
  devs = (await DB.get(`${R}/devs`)) || {};
  const mine = Object.entries(devs).find(([, u]) => u === DB.uid);
  if (mine) return enter(mine[0]);
  $('#grpTitle').textContent = `${meta.title} · เลือกกลุ่มของคุณ`;
  const draw = () => {
    $('#grpGrid').innerHTML = Object.entries(groups).sort((a, b) => a[1].no - b[1].no).map(([g, x]) => {
      const taken = !!devs[g];
      return `<button class="tnum ${taken ? 'taken' : ''}" style="--tc:${x.color}" data-g="${g}" ${taken ? 'disabled' : ''}><b>${x.no}</b><small>${esc(x.name)}</small>${taken ? '<em>📱 มีเครื่องแล้ว</em>' : ''}</button>`;
    }).join('');
  };
  draw(); show('group');
  const off = DB.on(`${R}/devs`, (v) => { devs = v || {}; draw(); });
  $('#grpGrid').onclick = async (ev) => {
    const b = ev.target.closest('[data-g]'); if (!b || b.disabled) return;
    const g = b.dataset.g, x = groups[g];
    if (!confirm(`เข้าเป็นเครื่องของ “${x.name}”?\nกลุ่มละ 1 เครื่องเท่านั้น — เพื่อนในกลุ่มช่วยกันตอบจากเครื่องนี้`)) return;
    b.disabled = true;
    try {
      const now = await DB.get(`${R}/devs/${g}`);
      if (now && now !== DB.uid) { toast('กลุ่มนี้มีเครื่องเข้าแล้ว — เลือกกลุ่มของตัวเองอีกครั้ง'); return; }
      await DB.set(`${R}/devs/${g}`, DB.uid);
      off && off(); sfx.pop(); enter(g);
    } catch (err) { console.error(err); toast('เข้ากลุ่มนี้ไม่ได้ — มีเครื่องอื่นเข้าไปแล้ว', 3500); b.disabled = false; }
  };
}

/* ── หน้าตอบ ── */
function enter(g) {
  gid = g; show('main');
  DB.on(`${R}/meta`, (m) => { meta = m || {}; render(); });
  DB.on(`${R}/groups`, (v) => { groups = v || {}; head(); });
  DB.on(`${R}/devs/${gid}`, (u) => { if (u !== DB.uid) { gid = ''; $('#gqBody').innerHTML = '<div class="bz-msg"><div class="po-ico">📴</div><h2>ครูปลดเครื่องนี้ออกจากกลุ่มแล้ว</h2><p>ให้ตัวแทนกลุ่มสแกนเข้าใหม่</p><a class="btn" href="gq.html?pin=' + pin + '">เข้าใหม่</a></div>'; } });
  DB.on(`${R}/cur`, (c) => {
    const prev = cur; cur = c || {};
    if (cur.qn !== prev.qn) { ansUnsub && ansUnsub(); my = null; ansUnsub = DB.on(`${R}/ans/${cur.qn}/${gid}`, (a) => { my = a; render(); }); if (cur.qn && cur.open) { sfx.whoosh(); if (navigator.vibrate) navigator.vibrate(60); } }
    const rk = `${cur.qn}|${cur.revealed}`;
    if (cur.revealed && rk !== lastRev) { lastRev = rk; if (my?.c === cur.correct) { sfx.correct(); confetti(90, 2500); } else sfx.wrong(); }
    render();
  });
  head();
}
function head() {
  const g = groups[gid]; if (!g) return;
  document.documentElement.style.setProperty('--gc', g.color);
  $('#gqAv').innerHTML = renderAvatar(mascotOf(g), { bg: false }); $('#gqName').textContent = g.name; $('#gqScore').textContent = g.score || 0;
  $('#gqSub').textContent = g.members?.length ? g.members.join(' · ') : 'เครื่องตัวแทนกลุ่ม';
}
function render() {
  if (!gid) return;
  const body = $('#gqBody');
  if (meta?.state === 'end') { body.innerHTML = '<div class="bz-msg"><div class="po-ico">👋</div><h2>จบกิจกรรมแล้ว ขอบคุณที่ร่วมกิจกรรม!</h2></div>'; return; }
  if (!cur.qn) { body.innerHTML = '<div class="bz-msg"><div class="po-ico">⏳</div><h2>เข้ากลุ่มเรียบร้อย!</h2><p>รอครูเปิดคำถามข้อแรก</p></div>'; return; }
  const ch = cur.choices || [], nch = ch.length ? Math.max(2, ch.filter((c) => String(c).trim()).length) : 4;
  const stateTxt = cur.revealed ? (my?.c === cur.correct ? `🎉 ถูกต้อง! +${meta.pts || 1}` : my ? `❌ ยังไม่ถูก — เฉลยคือ ${cur.correct}` : `เฉลยคือ ${cur.correct}`)
    : cur.open ? (my ? `ส่งคำตอบ ${my.c} แล้ว — เปลี่ยนได้จนกว่าครูปิดรับ` : 'ช่วยกันคิดในกลุ่ม แล้วเลือก 1 คำตอบ') : my ? `ครูปิดรับแล้ว — กลุ่มตอบ ${my.c} รอเฉลย` : 'ครูปิดรับคำตอบแล้ว — รอเฉลย';
  body.innerHTML = `<div class="gq-q card"><span class="ga-qn">ข้อ ${cur.qn}</span>${cur.text ? `<p class="gq-text">${esc(cur.text)}</p>` : ''}</div>
    <div class="gq-btns n${nch}">${L.slice(0, nch).map((k, i) => {
      const sel = my?.c === k, right = cur.revealed && cur.correct === k;
      return `<button class="gq-b ${sel ? 'sel' : ''} ${right ? 'right' : ''} ${cur.revealed && sel && !right ? 'wrong' : ''}" style="--lc:${LC[k]}" data-c="${k}" ${cur.open ? '' : 'disabled'}><b>${k}</b>${ch[i] ? `<span>${esc(ch[i])}</span>` : ''}</button>`;
    }).join('')}</div>
    <p class="gq-st ${cur.revealed ? (my?.c === cur.correct ? 'ok' : 'bad') : ''}">${stateTxt}</p>`;
  body.querySelector('.gq-btns').onclick = answer;
}
async function answer(e) {
  const b = e.target.closest('[data-c]'); if (!b || !cur.open || !gid) return;
  if (my?.c === b.dataset.c) return;
  unlock(); sfx.tap(); if (navigator.vibrate) navigator.vibrate(30);
  my = { c: b.dataset.c, at: Date.now() }; render();
  try { await DB.set(`${R}/ans/${cur.qn}/${gid}`, { c: b.dataset.c, uid: DB.uid, at: TS }); }
  catch (err) { console.error(err); toast('ส่งไม่ทัน — ครูปิดรับคำตอบแล้ว'); }
}

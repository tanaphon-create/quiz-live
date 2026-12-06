// สแกนตรวจข้อสอบกระดาษ (มือถือครู): กล้อง → อ่าน QR (ชุดไหน) + เลขประจำตัวที่ฝน + ช่องที่กากบาท → ตรวจกับเฉลย → บันทึก · เช็คชื่อว่าใครส่งแล้ว
// รองรับกระดาษแบบเก่าด้วย (QR รายคน GCP1 + ระบายวงกลม)
import { connect, isTeacher } from './db.js';
import { sfx, unlock } from './sound.js';
import { $, esc, show, toast } from './ui.js';
import { TH, readSheet, readSheet2, readSheet3, idLenOf, cropMM, toGray } from './omr.js?v=20261206f';
const clsOf = (sid) => paper.classes?.[paper.rosterCls?.[sid]] || (paper.rosterCls ? '' : paper.className) || '';
// นับเฉพาะห้องที่มีคนส่งแล้ว (ชุดที่ใช้ทุกห้องที่สอน)
const activeIds = () => { const all = Object.keys(paper?.roster || {}); if (!paper?.rosterCls) return all; const act = new Set(Object.keys(results).map((s) => paper.rosterCls[s])); return act.size ? all.filter((s) => act.has(paper.rosterCls[s])) : all; };

const qs = new URLSearchParams(location.search), PID = qs.get('p') || '';
let DB, me = '', paper = null, results = {}, stream = null, loopT = null, busy = false;
let cur = null, lastSig = '', same = 0, savedSig = '', lockUntil = 0;

const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); return d; })
  .catch((e) => { console.error(e); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });
async function onUser(u) {
  if (u && isTeacher(u)) { if (me === u.uid) return; me = u.uid; return start(); }
  me = ''; show('login'); stopCam();
  const wrong = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrong ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์` : '';
  $('#loginBtn').hidden = !!wrong; $('#switchBtn').hidden = !wrong;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

async function start() {
  show('scan');
  paper = PID ? await DB.get(`quiz/banks/${me}/papers/${PID}`) : null;
  if (!paper) { $('#scTitle').textContent = 'ไม่พบชุดข้อสอบนี้'; $('#scSub').textContent = 'เปิดจากหน้า สอบนอกตาราง → ข้อสอบกระดาษ'; return; }
  $('#scTitle').textContent = paper.title; $('#scSub').textContent = `${paper.className} · ${paper.n} ข้อ`;
  DB.on(`quiz/banks/${me}/papers/${PID}/results`, (v) => { results = v || {}; count(); });
  DB.on(`quiz/banks/${me}/papers/${PID}/key`, (k) => { if (k) { paper.key = k; if (cur) { cur.score = grade(cur.ans); drawResult(); } } });
  idle(); startCam();
}
function count() { $('#scCount').textContent = `✅ ${Object.keys(results).length}/${activeIds().length}`; if (!cur) idle(); }

/* ───────── กล้อง ───────── */
async function startCam() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    const v = $('#scVideo'); v.srcObject = stream; await v.play();
    const track = stream.getVideoTracks()[0], caps = track.getCapabilities?.() || {};
    if (caps.torch) { $('#scTorch').hidden = false; let on = false; $('#scTorch').onclick = () => { on = !on; track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); }; }
    $('#scOff').hidden = true; loop();
  } catch (e) { console.warn(e); $('#scOff').hidden = false; }
}
function stopCam() { clearTimeout(loopT); stream?.getTracks().forEach((t) => t.stop()); stream = null; }
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCam(); else if (paper && !stream) startCam(); });
function loop() {
  clearTimeout(loopT);
  loopT = setTimeout(async () => {
    const v = $('#scVideo');
    if (v.videoWidth && !busy && Date.now() > lockUntil) { busy = true; try { analyse(v, v.videoWidth, v.videoHeight, false); } catch (e) { console.warn(e); } busy = false; }
    loop();
  }, 220);
}
$('#scFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const img = new Image(); img.src = URL.createObjectURL(f); await img.decode().catch(() => {});
  if (!img.naturalWidth) return toast('เปิดรูปไม่ได้');
  const r = analyse(img, img.naturalWidth, img.naturalHeight, true);
  if (!r) toast('อ่านรูปนี้ไม่ได้ — ถ่ายให้เห็นสี่เหลี่ยมดำครบ 4 มุมและ QR ชัด ๆ', 4000);
};

/* ───────── อ่าน 1 ภาพ ───────── */
function analyse(src, sw, sh, still) {
  const g = toGray(src, sw, sh, 1600);
  const q = window.jsQR?.(new Uint8ClampedArray(g.rgba.buffer), g.w, g.h, { inversionAttempts: 'dontInvert' });
  if (!q) { if (!cur) hint('ส่องกระดาษคำตอบให้เห็น <b>QR และสี่เหลี่ยมดำครบ 4 มุม</b>'); guide(''); return null; }
  const m = /^GCP1:([^:]+):(\d+)$/.exec(q.data || '') || /^GCP([23]):([^:]+)$/.exec(q.data || '');
  if (!m) { hint('QR นี้ไม่ใช่กระดาษคำตอบของ Ghost Class'); guide('bad'); return null; }
  const ver = m[0].startsWith('GCP1') ? 1 : +m[1], pid = ver === 1 ? m[1] : m[2];
  if (pid !== PID) { hint('⚠️ กระดาษนี้เป็นของ <b>ชุดข้อสอบอื่น</b> — เปิดหน้าสแกนของชุดนั้นแทน'); guide('bad'); return null; }
  const L = q.location, corners = [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner].map((c) => [c.x, c.y]);
  const v2 = ver > 1;   // แผ่นเดียวทั้งห้อง (2 = กากบาท, 3 = ฝนวงกลม)
  const r = ver === 3 ? readSheet3(g.gray, g.w, g.h, corners, paper.nch, idLenOf(paper)) : ver === 2 ? readSheet2(g.gray, g.w, g.h, corners, paper.nch, idLenOf(paper)) : readSheet(g.gray, g.w, g.h, corners, paper.nch);
  if (!r.ok) { hint(`เห็นสี่เหลี่ยมดำ ${r.marks || 0}/4 มุม — ถอยกล้องออกให้เห็น <b>ครบทั้งแผ่น</b>`); guide('half'); return null; }
  guide('ok');
  const sid = v2 ? matchId(r.id) : m[2], sig = (sid || '?' + r.idRaw) + '|' + r.answers.join(',');
  if (still) { same = 2; lastSig = sig; } else { same = sig === lastSig ? same + 1 : 1; lastSig = sig; }
  if (same < 2) { hint('อ่านแล้ว… ถือนิ่ง ๆ อีกนิด'); return r; }
  if (sig === savedSig) return r;                           // แผ่นเดิมที่บันทึกไปแล้ว
  showResult(sid, r.answers, still, v2 ? { raw: r.idRaw, crop: ver === 3 ? cropMM(g.gray, g.w, g.h, r.H, 15, 51, 195, 76.5, 3) : cropMM(g.gray, g.w, g.h, r.H, 20, 25.5, 168, 52, 3) } : null);
  return r;
}
// เลขที่ฝน → เลขในรายชื่อ (ยอมให้ต่างกันที่เลข 0 นำหน้า)
function matchId(id) {
  if (!id) return '';
  if (paper.roster?.[id]) return id;
  const z = id.replace(/^0+/, '');
  return Object.keys(paper.roster || {}).find((k) => k.replace(/^0+/, '') === z) || '';
}
function hint(h) { $('#scHint').innerHTML = h; }
function guide(s) { $('#scGuide').className = 'sc-guide ' + s; }

/* ───────── ผลตรวจ ───────── */
function grade(ans) { return paper.key.reduce((a, k, i) => a + (k >= 0 && ans[i] === k ? 1 : 0), 0); }
const keyed = () => paper.key.filter((k) => k >= 0).length;
function showResult(sid, ans, still, v2) {
  const name = paper.roster?.[sid];
  cur = { sid, name: name || '', ans: ans.slice(), score: grade(ans), saved: false, unknown: !name, raw: v2?.raw || '', crop: v2?.crop || null };
  sfx.pop(); if (navigator.vibrate) navigator.vibrate(50);
  drawResult();
  if (cur.unknown) { hint(v2 ? '⚠️ อ่านเลขประจำตัวที่ฝนไม่ได้/ไม่อยู่ในห้องนี้ — <b>เลือกชื่อนักเรียน</b> แล้วบันทึก' : '⚠️ เลขประจำตัวนี้ไม่อยู่ในรายชื่อห้องของชุดนี้'); lockUntil = Date.now() + 600000; return; }
  const prev = results[sid];
  if ($('#scAuto').checked && (!prev || confirmReplace(prev))) save();
  else hint(prev ? 'แผ่นนี้เคยตรวจแล้ว — กด “บันทึกทับ” ถ้าต้องการแก้' : 'ตรวจแล้ว — กด “บันทึก”');
  lockUntil = Date.now() + 1800;   // พักอ่าน 1.8 วิ ให้ครูดูผล
}
const confirmReplace = (prev) => prev && prev.ans && prev.ans.join(',') === cur.ans.join(',');   // ผลเหมือนเดิม = ไม่ต้องถาม
function drawResult() {
  if (!cur) return idle();
  const c = cur, kn = keyed(), pct = kn ? Math.round((c.score / kn) * 100) : 0, prev = results[c.sid];
  $('#scResult').innerHTML = `<div class="sr-head ${c.unknown ? 'warn' : ''}">
      <div class="sr-who"><b>${esc(c.name || (c.raw ? 'ยังไม่รู้ว่าเป็นใคร' : 'ไม่พบชื่อในห้องนี้'))}</b><small>เลขประจำตัว ${esc(c.sid || (c.raw ? 'ที่ฝน: ' + c.raw.replace(/_/g, '·') : ''))}${c.sid && clsOf(c.sid) ? ' · ' + esc(clsOf(c.sid)) : ''}</small></div>
      <div class="sr-score"><b>${c.score}</b><small>/ ${kn < paper.n ? kn + ' (มีเฉลย)' : paper.n} · ${pct}%</small></div></div>
    ${kn < paper.n ? `<div class="sr-nokey">🔑 ยังไม่ได้ใส่เฉลย ${paper.n - kn} ข้อ — บันทึกคำตอบไว้ก่อนได้ ใส่เฉลยภายหลังระบบจะตรวจใหม่ให้</div>` : ''}
    ${c.crop ? '<div class="sr-crop" title="ชื่อและเลขที่นักเรียนเขียน — ดูให้ตรงกับชื่อด้านบน"></div>' : ''}
    ${c.raw ? `<label class="sr-pick"><span>${c.unknown ? '👉 เลือกนักเรียน' : 'ไม่ใช่คนนี้? เปลี่ยน'}</span><select id="srPick"><option value="">— เลือกจากรายชื่อ —</option>${Object.entries(paper.roster || {}).sort((a, b) => (!!results[a[0]] - !!results[b[0]]) || a[0].localeCompare(b[0])).map(([s, nm]) => `<option value="${esc(s)}" ${s === c.sid ? 'selected' : ''}>${results[s] ? '✅ ' : ''}${esc(s)} ${esc(nm)}${clsOf(s) ? ' (' + esc(clsOf(s)) + ')' : ''}</option>`).join('')}</select></label>` : ''}
    <div class="sr-state">${c.saved ? '✅ บันทึกแล้ว — ส่องแผ่นต่อไปได้เลย' : prev ? '🔁 เคยตรวจแล้ว (' + prev.score + ' คะแนน)' : '⏳ ยังไม่บันทึก'}</div>
    <p class="sr-tip">แตะข้อเพื่อแก้คำตอบที่อ่านผิด (ก → ข → ค → ง → ว่าง)</p>
    <div class="sr-grid">${c.ans.map((a, i) => { const k = paper.key[i], ok = k >= 0 && a === k;
      return `<button class="sr-q ${k < 0 ? 'nk' : ok ? 'ok' : a === -1 ? 'blank' : 'bad'}" data-q="${i}"><i>${i + 1}</i><b>${a >= 0 ? TH[a] : a === -2 ? 'ซ้ำ' : '–'}</b>${ok || k < 0 ? '' : `<small>เฉลย ${TH[k]}</small>`}</button>`; }).join('')}</div>
    <div class="sr-acts">${c.unknown ? '' : `<button class="btn ${c.saved ? 'light' : 'gold'} big" id="srSave">${c.saved ? '💾 บันทึกอีกครั้ง' : prev ? '💾 บันทึกทับ' : '💾 บันทึก'}</button>`}<button class="btn light big" id="srNext">ถัดไป ›</button></div>`;
  $('#srSave') && ($('#srSave').onclick = save);
  if (c.crop) $('#scResult .sr-crop').append(c.crop);
  $('#srPick') && ($('#srPick').onchange = (e) => {
    const s = e.target.value; if (!s) return;
    c.sid = s; c.name = paper.roster[s]; c.unknown = false; c.saved = false; c.picked = true; sfx.tap(); drawResult();
    hint(results[s] ? 'คนนี้เคยตรวจแล้ว — กด “บันทึกทับ” ถ้าต้องการแก้' : 'เลือกแล้ว — กด “บันทึก”');
  });
  $('#srNext').onclick = () => { cur = null; lastSig = ''; same = 0; lockUntil = 0; idle(); };   // แผ่นที่เพิ่งบันทึกยังค้างในกล้องได้ ไม่บันทึกซ้ำ
  $('#scResult').querySelector('.sr-grid').onclick = (e) => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const i = +b.dataset.q, nc = paper.nch[i] || 4, a = c.ans[i];
    c.ans[i] = a === -1 || a === -2 ? 0 : a + 1 >= nc ? -1 : a + 1;
    c.score = grade(c.ans); c.saved = false; c.edited = true; sfx.tap(); drawResult();
  };
}
async function save() {
  if (!cur || cur.unknown) return;
  unlock();
  const c = cur;
  try {
    await DB.set(`quiz/banks/${me}/papers/${PID}/results/${c.sid}`, { sid: c.sid, name: c.name, ans: c.ans, score: c.score, at: Date.now(), ...(c.edited ? { edited: true } : {}), ...(c.picked ? { picked: true } : {}) });
    c.saved = true; savedSig = lastSig; lockUntil = Date.now() + 1800; sfx.correct(); drawResult(); hint('✅ บันทึกแล้ว — ส่องแผ่นต่อไปได้เลย');
  } catch (e) { console.error(e); toast('บันทึกไม่สำเร็จ — ตรวจอินเทอร์เน็ต', 4000); }
}
function idle() {
  const left = paper ? activeIds().filter((s) => !results[s]).length : 0;
  $('#scResult').innerHTML = `<div class="sr-idle"><div class="sr-big">📄</div><b>ส่องกระดาษคำตอบทีละแผ่น</b><p>วางบนโต๊ะที่สว่าง ให้เห็นทั้งแผ่น · ระบบอ่านเลขประจำตัวที่ฝน ตรวจคำตอบที่ฝนกับเฉลย และบันทึกให้เอง</p>${paper ? `<small>เหลืออีก ${left} คนที่ยังไม่ได้ตรวจ</small>` : ''}</div>`;
}

/* ───────── รายชื่อ / เช็คชื่อ ───────── */
$('#scCount').onclick = () => {
  if (!paper) return;
  const list = activeIds().map((s) => [s, paper.roster[s]]).sort((a, b) => clsOf(a[0]).localeCompare(clsOf(b[0]), 'th', { numeric: true }) || a[0].localeCompare(b[0]));
  $('#rosterBody').innerHTML = `<div class="sc-dhead"><b>✅ เช็คชื่อ · ${esc(paper.className)}</b><button class="btn light sm" id="rsX">ปิด ✕</button></div>
    <p class="muted">ตรวจแล้ว ${Object.keys(results).length} จาก ${list.length} คน</p>
    <ul class="sc-roster">${list.map(([sid, nm]) => { const r = results[sid]; return `<li class="${r ? 'ok' : ''}"><span>${r ? '✅' : '⬜'}</span><small>${clsOf(sid) ? esc(clsOf(sid)) + ' · ' : ''}${esc(sid)}</small><b>${esc(nm)}</b><em>${r ? r.score + '/' + paper.n : ''}</em></li>`; }).join('')}</ul>`;
  $('#rosterDlg').showModal(); $('#rsX').onclick = () => $('#rosterDlg').close();
};

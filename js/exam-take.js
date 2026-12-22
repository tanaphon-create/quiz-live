// สอบนอกตาราง — จอนักเรียน: สุ่มข้อ/ตัวเลือกรายคน ล็อกหน้าจอ นับการออกนอกจอ (เกินกำหนด = ล็อก รอครูปลด)
import { connect, TS } from './db.js';
import { $, $$, esc, show, toast } from './ui.js';

let DB, pin = '', R = '', meta = null, paper = [], me = null, ans = {}, cur = 0, uid = '';
let armed = false, lastV = 0, wasFs = false, routed = '', subs = [], timerH = null, resumed = false;
const LABEL = ['ก', 'ข', 'ค', 'ง'];
const qs = new URLSearchParams(location.search);

const ready = connect().then((d) => { DB = d; uid = d.uid; return d; }).catch((e) => { console.error(e); toast('เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช', 6000); });

/* ───────── เบราว์เซอร์ที่มี AI ในตัว (แอป Google ปุ่ม "ถาม", Edge Copilot) หรือเบราว์เซอร์ในแอป (LINE/Facebook/IG) ─────────
   ห้ามสอบ — iPhone ต้องใช้ Safari · Android ใช้ Chrome (มีโหมดเต็มจอที่ซ่อนแถบเครื่องมือ) */
const UA = navigator.userAgent;
const isIOSdev = () => /iP(hone|ad|od)/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function badBrowser() {
  if (/GSA\/|FBAN|FBAV|FB_IAB|Instagram|\bLine\/|MicroMessenger|TikTok|musical_ly|Bytedance|EdgA\/|EdgiOS|; wv\)/i.test(UA)) return true;
  if (isIOSdev()) return /CriOS|FxiOS|OPiOS|OPT\//.test(UA) || !/Safari\//.test(UA);
  return false;
}
function showBrowserBlock() {
  const url = new URL('take.html', location.href); url.search = '?pin=' + pin;
  const ios = isIOSdev(), gapp = /GSA\//.test(UA);
  $('#bWhy').textContent = gapp ? 'แอป Google มีปุ่ม “✦ ถาม” (AI) อยู่แถบล่าง จึงใช้ทำข้อสอบนี้ไม่ได้' : 'เบราว์เซอร์นี้มี AI ในตัว หรือเป็นหน้าเว็บในแอปอื่น จึงใช้ทำข้อสอบนี้ไม่ได้';
  $('#bNeed').textContent = ios ? 'iPhone / iPad: เปิดใน Safari' : 'Android: เปิดใน Google Chrome';
  $('#bOpen').href = ios ? 'x-safari-' + url.href : `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
  $('#bOpen').textContent = ios ? '🧭 เปิดใน Safari' : '🌐 เปิดใน Chrome';
  $('#bHow').innerHTML = ios ? 'ถ้ากดแล้วไม่เปิด: แตะ <b>•••</b> หรือ <b>แชร์</b> แล้วเลือก <b>“เปิดใน Safari”</b> — หรือกดคัดลอกลิงก์ แล้ววางในช่องที่อยู่ของ Safari' : 'ถ้ากดแล้วไม่เปิด: แตะ <b>⋮</b> แล้วเลือก <b>“เปิดใน Chrome”</b> — หรือกดคัดลอกลิงก์ แล้ววางในช่องที่อยู่ของ Chrome';
  $('#bLink').textContent = url.href;
  $('#bCopy').onclick = async () => { try { await navigator.clipboard.writeText(url.href); toast('คัดลอกลิงก์แล้ว'); } catch { toast('คัดลอกไม่ได้ — กดค้างที่ลิงก์เพื่อคัดลอกเอง'); } };
  show('browser');
  // ลองพาไปเปิดในเบราว์เซอร์ที่ถูกต้องให้เองหนึ่งครั้ง (บางแอปไม่ยอมถ้าไม่ได้แตะ — ยังมีปุ่มให้แตะเอง)
  if (!sessionStorage.getItem('gc_bjump' + pin)) { try { sessionStorage.setItem('gc_bjump' + pin, '1'); } catch {} setTimeout(() => { location.href = $('#bOpen').href; }, 400); }
}

/* ───────── เข้าห้อง ───────── */
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
$('#pinForm').onsubmit = async (e) => {
  e.preventDefault(); if (!(await ready)) return;
  const p = $('#pinIn').value.replace(/\D/g, '');
  if (p.length !== 6) return toast('PIN มี 6 หลัก');
  const m = await DB.get(`quiz/exams/${p}/meta`);
  if (!m) return toast('ไม่พบห้องสอบนี้ ตรวจ PIN อีกครั้ง');
  pin = p; R = `quiz/exams/${p}`; meta = m;
  if ((m.strictBrowser || m.voidOnLeave) && badBrowser()) return showBrowserBlock();
  const mine = await DB.get(`${R}/students/${uid}`);
  if (mine) return enter(true);
  if (m.state !== 'open') return toast('ห้องสอบนี้ปิดแล้ว');
  $('#infoTitle').textContent = '📝 ' + m.title;
  try { const s = JSON.parse(localStorage.getItem('gc_exam_me') || '{}'); $('#sidIn').value = s.sid || ''; $('#nameIn').value = s.name || ''; } catch {}
  show('info'); $('#sidIn').focus(); lookupWho();
};
/* ── พิมพ์เลขประจำตัวแล้วขึ้นชื่อเอง (ครูส่งรายชื่อจากสมุดคะแนนมาตอนเปิดห้อง · อ่านได้ทีละคน) ── */
let found = null, whoT = null, whoSeq = 0;
function whoUi(name, hint) {
  found = name || null;
  $('#whoBox').hidden = !found; $('#whoName').textContent = found || '';
  $('#nameField').hidden = !!found; $('#whoHint').textContent = hint || '';
}
async function lookupWho() {
  const sid = $('#sidIn').value.replace(/\s/g, ''), my = ++whoSeq;
  if (!meta?.roster) return whoUi(null, '');
  if (!/^\d{4,10}$/.test(sid)) return whoUi(null, '');
  $('#whoHint').textContent = 'กำลังค้นหาชื่อ…';
  let r = null, err = false; try { r = await DB.get(`${R}/roster/${sid}`); } catch { err = true; }
  if (my !== whoSeq) return;
  if (err) return whoUi(null, '');   // อ่านรายชื่อไม่ได้ (เช่น ยังไม่อัปเดตกฎฐานข้อมูล) → ให้พิมพ์ชื่อเองตามเดิม
  const n = typeof r === 'string' ? r : r?.name;
  if (n) whoUi(n, ''); else whoUi(null, 'ไม่พบเลขนี้ในรายชื่อห้อง — ตรวจเลขอีกครั้ง หรือพิมพ์ชื่อ-สกุลเอง');
}
$('#sidIn').addEventListener('input', () => { clearTimeout(whoT); found = null; $('#whoBox').hidden = true; $('#nameField').hidden = false; whoT = setTimeout(lookupWho, 350); });
$('#notMe').onclick = () => { $('#sidIn').value = ''; whoUi(null, 'พิมพ์เลขประจำตัวของตัวเองอีกครั้ง'); $('#sidIn').focus(); };
$('#infoForm').onsubmit = async (e) => {
  e.preventDefault();
  const sid = $('#sidIn').value.replace(/\s/g, '');
  if (!/^\d{1,10}$/.test(sid)) return toast('ใส่เลขประจำตัวเป็นตัวเลขเท่านั้น');
  if (meta.roster && !found) await lookupWho();
  const name = (found || $('#nameIn').value).trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!name) { $('#nameField').hidden = false; $('#nameIn').focus(); return toast('พิมพ์ชื่อ-สกุลก่อน'); }
  if (meta.retakeOf && !(myKind = await DB.get(`${R}/allow/${sid}`))) return toast('เลขประจำตัวนี้ไม่อยู่ในรายชื่อสอบแก้ตัว — ตรวจเลขอีกครั้ง หรือแจ้งครู', 4500);
  const all = (await DB.get(`${R}/students`)) || {};
  if (Object.entries(all).some(([u, s]) => u !== uid && String(s.sid) === sid)) return toast('เลขประจำตัวนี้เข้าห้องสอบแล้ว — แจ้งครูคุมสอบ', 4000);
  paper = (await DB.get(`${R}/paper`)) || [];
  const order = paper.map((_, i) => i); if (meta.shuffleQ) shuffle(order);
  const corder = paper.map((q) => { const idx = q.choices.map((c, i) => (String(c).trim() ? i : -1)).filter((i) => i >= 0); return meta.shuffleC && q.type !== 'tf' ? shuffle(idx) : idx; });
  try {
    await DB.set(`${R}/students/${uid}`, { sid, name, status: 'ready', leaves: 0, order, corder, joinedAt: TS });
    keep('gc_exam_me', JSON.stringify({ sid, name }));
  } catch (err) { console.error(err); return toast('เข้าห้องสอบไม่ได้ (ห้องอาจปิดแล้ว)'); }
  enter(false);
};

async function enter(resume) {
  resumed = resume;
  if (meta?.retakeOf && !myKind) { const mine = await DB.get(`${R}/students/${uid}`); if (mine?.sid) myKind = await DB.get(`${R}/allow/${mine.sid}`); }
  if (!paper.length) paper = (await DB.get(`${R}/paper`)) || [];
  subs.forEach((u) => typeof u === 'function' && u()); subs = [];
  subs.push(DB.on(`${R}/meta`, (m) => { if (m) { meta = m; route(); renderScore(); } }));
  subs.push(DB.on(`${R}/students/${uid}`, (s) => { if (s?.sid) { me = s; route(); } else if (me) wiped(); }));
  subs.push(DB.on(`${R}/ans/${uid}`, (v) => { ans = v || {}; if (routed === 'exam') { renderQ(); renderGrid(); } }));
  subs.push(DB.on(`${R}/results/${uid}`, (r) => { myRes = r; renderScore(); }));
  subs.push(DB.on(`${R}/reveal`, (v) => { revealKey = v?.key || null; renderScore(); }));
  try { Promise.resolve(DB.set(`${R}/students/${uid}/online`, true)).catch(() => {}); Promise.resolve(DB.onDisconnect(`${R}/students/${uid}/online`, false)).catch(() => {}); } catch {}
}

// ครูกด "ล้างสิทธิ์": กลับไปหน้ากรอกข้อมูล เพื่อเข้าห้องสอบใหม่ตั้งแต่ต้น
function wiped() {
  subs.forEach((u) => typeof u === 'function' && u()); subs = [];
  const old = me; disarm(); me = null; ans = {}; myRes = null; routed = ''; cur = 0; lockedBefore = false;
  clearInterval(timerH);
  ['#warnOv', '#lockOv', '#fsOv'].forEach((k) => ($(k).hidden = true)); document.body.classList.remove('ex-nofs', 'ex-shield');
  if ($('#confirmDlg').open) $('#confirmDlg').close();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('#infoTitle').textContent = '📝 ' + (meta?.title || 'ข้อสอบ');
  if (old) { $('#sidIn').value = old.sid || ''; $('#nameIn').value = old.name || ''; }
  show('info'); toast('ครูล้างสิทธิ์ให้แล้ว — กด “เข้าห้องสอบ” เพื่อเริ่มใหม่', 5000);
}

/* ───────── เปลี่ยนหน้าตามสถานะ ───────── */
function route() {
  if (!me || !meta) return;
  const st = me.status;
  $('#lockOv').hidden = st !== 'locked';
  if (st === 'submitted') { disarm(); $('#warnOv').hidden = true; if (routed !== 'done') { routed = 'done'; $('#dWho').textContent = `${me.name} · ${me.sid}`; show('done'); } return; }
  if (st === 'ready') {
    if (routed !== 'rules') {
      routed = 'rules';
      $('#rTitle').textContent = '📝 ' + meta.title; $('#rWho').textContent = `${me.name} · เลขประจำตัว ${me.sid}`;
      $('#rList').innerHTML = [
        `ข้อสอบ <b>${meta.n} ข้อ</b> เวลา <b>${meta.duration} นาที</b> ${meta.sync ? '(<b>เริ่มพร้อมกันทุกคน</b> เมื่อครูกดเริ่ม)' : '(เริ่มนับเมื่อกดเริ่ม)'}`,
        `${meta.shuffleQ || meta.shuffleC ? 'ข้อสอบของแต่ละคน<b>สลับลำดับไม่เหมือนกัน</b>' : 'ตอบทุกข้อให้ครบ'}`,
        `ระหว่างสอบ <b>ห้ามสลับแอป เปิดแท็บอื่น ออกจากเต็มจอ แบ่งจอ/เปิดหน้าต่างซ้อน หรือรีเฟรช</b>`,
        `<b>ห้ามแคปหน้าจอ/ถ่ายรูปข้อสอบ</b> — ข้อสอบมี<b>ชื่อและเลขประจำตัวของเราทับอยู่</b> ภาพหลุดไปที่ไหนรู้ทันทีว่าของใคร · กดปุ่มเสียงระหว่างสอบ ข้อสอบจะถูกซ่อนชั่วคราวและแจ้งครู`,
        ...(document.fullscreenEnabled && !IOS ? ['ข้อสอบ<b>แสดงเฉพาะในโหมดเต็มจอ</b> — ออกจากเต็มจอ (เช่น จะเปิดเมนู/ปุ่ม Gemini หรือ Google Lens ของเบราว์เซอร์) ข้อสอบจะถูกซ่อนและนับว่าออกนอกจอ'] : []),
        `ออกนอกหน้าจอ ระบบจะ<b>เตือนและแจ้งครูคุมสอบ</b> (ยังทำข้อสอบต่อได้ คำตอบไม่หาย) — ออกได้ไม่เกิน <b>${meta.maxLeave} ครั้ง</b> ถ้าเกิน<b>จะถูกตัดสิทธิ์สอบ</b>`,
        ...(meta.strictBrowser ? ['ต้องทำในเบราว์เซอร์ <b>Safari (iPhone) หรือ Chrome (Android)</b> เท่านั้น — ห้ามใช้แอป Google, LINE, Facebook'] : []),
        ...(!meta.strictBrowser && meta.voidOnLeave ? ['ต้องทำในเบราว์เซอร์ <b>Safari (iPhone) หรือ Chrome (Android)</b> เท่านั้น — ห้ามใช้แอป Google, LINE, Facebook', '<b>ใช้ AI / Google Lens / วงกลมเพื่อค้นหา / แคปจอ / สลับแอป</b> ระหว่างเปิดข้อไหน <b>ข้อนั้นถูกตัดสิทธิ์ทันที (ได้ 0 คะแนน แก้คำตอบไม่ได้)</b>'] : []),
        'คำตอบบันทึกอัตโนมัติทุกครั้งที่เลือก <b>หมดเวลาระบบส่งให้อัตโนมัติ</b>',
        `เกณฑ์ผ่าน <b>${passScore()} คะแนน</b> จาก ${meta.n}${!meta.round ? ' · ไม่ผ่านสอบแก้ตัวได้' : myKind === 'makeup' ? ' · <b>สอบซ่อม: ได้คะแนนตามที่ทำได้จริง</b>' : ' · <b>สอบแก้ตัว: ทำได้เกินเกณฑ์จะได้คะแนนเท่าเกณฑ์ผ่าน</b>'}`,
      ].map((t) => `<li>${t}</li>`).join('');
      $('#rWait').textContent = meta.state === 'open' ? '' : 'ห้องสอบปิดแล้ว';
      show('rules');
    }
    syncWait();
    return;
  }
  // doing / locked
  if (routed !== 'exam') {
    routed = 'exam'; cur = 0;
    $('#eTitle').textContent = meta.title; $('#eWho').textContent = `${me.name} · ${me.sid}`;
    show('exam'); renderQ(); renderGrid(); arm();
    clearInterval(timerH); timerH = setInterval(tick, 500); tick();
    // รีเฟรช/เปิดหน้าใหม่ = นับ 1 ครั้ง — ถ้าเพิ่งบันทึกออกนอกจอตอนหน้าปิด (ภายใน 15 วิ) ไม่นับซ้ำ
    if (resumed && st === 'doing') { resumed = false; setTimeout(() => { if (!(me?.lastLeaveAt && DB.now() - me.lastLeaveAt < 15000)) violation('reload'); }, 300); }
  }
  if (st === 'doing' && lockedBefore) { lockedBefore = false; $('#warnTxt').innerHTML = '🔓 ครูคุมสอบให้สอบต่อแล้ว<br><b>ถ้าออกนอกหน้าจออีกครั้ง จะถูกตัดสิทธิ์สอบทันที</b>'; $('#warnOv').hidden = false; }
  if (st === 'locked') { lockedBefore = true; $('#warnOv').hidden = true; $('#lockTxt').textContent = `ออกนอกจอ ${me.leaves} ครั้ง (อนุญาต ${limit()} ครั้ง)`; }
  renderLeave();
}
let lockedBefore = false;
const limit = () => (meta?.maxLeave || 0) + (me?.extra || 0);
function renderLeave() {
  const left = limit() - (me.leaves || 0);
  $('#eLeave').textContent = left > 0 ? `⚠️ ออกนอกจอได้อีก ${left} ครั้ง` : '⛔ ห้ามออกนอกจออีก';
  $('#eLeave').className = 'ex-leave' + (left <= 0 ? ' last' : '');
}

/* ───────── ข้อสอบ ───────── */
const qIndex = (k) => (me.order || [])[k];
function renderQ() {
  if (!me || !paper.length) return;
  const n = paper.length, qi = qIndex(cur), q = paper[qi]; if (!q) return;
  const pick = ans['q' + qi], vd = isVoid(qi);
  $('#eQ').classList.toggle('void', vd);
  $('#eQ').style.setProperty('--wm', wmURL());
  $('#eQ').innerHTML = `<div class="ex-shield-msg" aria-hidden="true">🙈 ซ่อนข้อสอบไว้ — กลับมาที่หน้านี้เพื่อทำต่อ</div>
    ${vd ? '<div class="ex-void">🚫 ข้อนี้ถูกตัดสิทธิ์ — ออกนอกหน้าจอระหว่างเปิดข้อนี้ (ได้ 0 คะแนน)</div>' : ''}
    <div class="ex-qn">ข้อ ${cur + 1} / ${n}</div>
    <h2 class="ex-qt"><canvas class="ex-tx" data-tx="q" role="img" aria-label="โจทย์ (แสดงเป็นภาพ)"></canvas></h2>${q.image ? `<img class="ex-img" src="${esc(q.image)}" alt="" draggable="false">` : ''}
    <div class="ex-ch">${(me.corder?.[qi] || []).map((ci, k) => `<button type="button" class="ex-opt${pick === ci ? ' on' : ''}" data-ci="${ci}" aria-pressed="${pick === ci}"${vd ? ' disabled' : ''}>
      <span class="lb">${LABEL[k]}</span><span class="ex-cv"><canvas class="ex-tx" data-tx="${ci}" role="img" aria-label="ตัวเลือก ${LABEL[k]}"></canvas></span></button>`).join('')}</div>`;
  paintQ(q);
  $('#prevBtn').disabled = cur === 0; $('#nextBtn').disabled = cur === n - 1;
  const done = Object.values(ans).filter((v) => v != null).length;
  $('#eProg').style.width = (done / n) * 100 + '%';
}
/* ── วาดโจทย์/ตัวเลือกเป็น "ภาพ" (canvas) ไม่ใช่ตัวอักษรในหน้าเว็บ ──
   ส่วนเสริม AI ในเบราว์เซอร์ / ปุ่ม "ถามเกี่ยวกับหน้านี้" / แปลภาษา อ่านจากตัวอักษรในหน้าเว็บ → อ่านโจทย์ไม่ได้
   (AI ที่ "มองภาพหน้าจอ" ต้องเปิดทับหน้าจอ → ระบบซ่อนข้อสอบ + นับออกนอกจออยู่แล้ว) */
const SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
const GSEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null;
const pieces = (t) => (SEG ? [...SEG.segment(t)].map((x) => x.segment) : t.split(/(\s+)/));
const graphemes = (t) => (GSEG ? [...GSEG.segment(t)].map((x) => x.segment) : [...t]);
function wrapLines(ctx, text, max) {
  const out = [];
  for (const para of String(text ?? '').split('\n')) {
    let line = '';
    for (let w of pieces(para)) {
      if (ctx.measureText(line + w).width <= max) { line += w; continue; }
      if (line.trim()) { out.push(line.trimEnd()); line = ''; }
      w = w.replace(/^\s+/, '');
      while (ctx.measureText(w).width > max) {   // คำยาวเกินบรรทัด → ตัดทีละตัวอักษร
        let cut = ''; for (const g of graphemes(w)) { if (ctx.measureText(cut + g).width > max) break; cut += g; }
        if (!cut) break; out.push(cut); w = w.slice(cut.length);
      }
      line = w;
    }
    out.push(line.trimEnd());
  }
  return out;
}
function drawText(cv, text) {
  const box = cv.parentElement; if (!box) return;
  const cs = getComputedStyle(box), W = Math.max(40, box.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
  const fs = parseFloat(cs.fontSize) || 18, lh = (parseFloat(cs.lineHeight) || fs * 1.55), dpr = Math.min(3, devicePixelRatio || 1);
  const ctx = cv.getContext('2d'), font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
  ctx.font = font;
  const lines = wrapLines(ctx, text, W), H = Math.max(1, lines.length) * lh;
  cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = font; ctx.fillStyle = cs.color; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, 0, i * lh + lh / 2));
  cv._w = box.clientWidth;
}
let paintedQ = null;
function paintQ(q) {
  paintedQ = q;
  $$('#eQ canvas.ex-tx').forEach((cv) => drawText(cv, cv.dataset.tx === 'q' ? q.text : q.choices[+cv.dataset.tx]));
}
document.fonts?.ready?.then(() => paintedQ && paintQ(paintedQ));
document.fonts?.addEventListener?.('loadingdone', () => paintedQ && paintQ(paintedQ));
let repaintH = null;
addEventListener('resize', () => { clearTimeout(repaintH); repaintH = setTimeout(() => { if (paintedQ && $$('#eQ canvas.ex-tx').some((cv) => cv.parentElement && cv._w !== cv.parentElement.clientWidth)) paintQ(paintedQ); }, 150); });

function renderGrid() {
  if (!me) return;
  $('#eGrid').innerHTML = `<small>ข้อที่ตอบแล้วเป็นสีเขียว · แตะเลขข้อเพื่อไปยังข้อนั้น</small><div class="ex-nums">${paper.map((_, k) =>
    `<button type="button" class="${isVoid(qIndex(k)) ? 'void' : ans['q' + qIndex(k)] != null ? 'ok' : ''}${k === cur ? ' cur' : ''}" data-go="${k}">${k + 1}</button>`).join('')}</div>`;
}
$('#eQ').onclick = async (e) => {
  const b = e.target.closest('[data-ci]'); if (!b || me.status !== 'doing') return;
  const qi = qIndex(cur), ci = +b.dataset.ci;
  if (isVoid(qi)) return toast('ข้อนี้ถูกตัดสิทธิ์แล้ว');
  ans = { ...ans, ['q' + qi]: ci }; renderQ(); renderGrid();
  try { await DB.set(`${R}/ans/${uid}/q${qi}`, ci); } catch (err) { toast('บันทึกคำตอบไม่ได้ (หมดเวลาหรือถูกล็อก)'); }
};
$('#eGrid').onclick = (e) => { const b = e.target.closest('[data-go]'); if (b) { cur = +b.dataset.go; renderQ(); renderGrid(); } };
$('#prevBtn').onclick = () => { if (cur > 0) { cur--; renderQ(); renderGrid(); } };
$('#nextBtn').onclick = () => { if (cur < paper.length - 1) { cur++; renderQ(); renderGrid(); } };

/* ── เริ่มพร้อมกัน: หน้ารอ → นับถอยหลัง → เริ่มเอง ── */
let syncH = null, syncDone = false;
function syncWait() {
  const box = $('#rSync');
  if (!meta.sync || meta.state !== 'open') { box.hidden = true; $('#startBtn').hidden = false; clearInterval(syncH); return; }
  box.hidden = false; $('#startBtn').hidden = true;
  clearInterval(syncH);
  if (!meta.startedAt) { box.className = 'ex-sync wait'; $('#rSyncT').textContent = 'รอครูกดเริ่มสอบ'; $('#rSyncS').textContent = 'ทุกคนจะเริ่มทำพร้อมกัน · เปิดหน้านี้ค้างไว้ ไม่ต้องกดอะไร'; $('#rSyncN').hidden = true; return; }
  const step = () => {
    const t = meta.startedAt - DB.now();
    if (t > 0) { box.className = 'ex-sync count'; $('#rSyncT').textContent = 'ครูกดเริ่มแล้ว! เตรียมตัว'; $('#rSyncS').textContent = 'ข้อสอบจะขึ้นเองเมื่อนับถึง 0'; const n = Math.ceil(t / 1000); if ($('#rSyncN').textContent !== String(n)) { $('#rSyncN').textContent = n; $('#rSyncN').hidden = false; $('#rSyncN').classList.remove('pop'); void $('#rSyncN').offsetWidth; $('#rSyncN').classList.add('pop'); try { sfx.count(n); } catch {} } return; }
    clearInterval(syncH); syncStart();
  };
  syncH = setInterval(() => { try { step(); } catch (e) { console.warn(e); } }, 200);
  try { step(); } catch (e) { console.warn(e); }
}
async function syncStart() {
  if (syncDone || me?.status !== 'ready' || meta.state !== 'open') return;
  syncDone = true; $('#rSyncT').textContent = 'เริ่มสอบ!'; $('#rSyncN').hidden = true;
  try { fullscreen(); } catch {}
  try { await DB.update(`${R}/students/${uid}`, { status: 'doing', startAt: DB.now() - 1000 }); }
  catch (err) { console.warn(err); }
  // กันเน็ตสะดุด: ถ้า 2.5 วิแล้วยังไม่เริ่ม ลองใหม่เอง (ถ้ายังไม่ได้ ให้กดปุ่มเอง)
  setTimeout(() => { if (me?.status === 'ready' && meta?.state === 'open') { syncDone = false; syncTries++; if (syncTries < 4) syncStart(); else { $('#startBtn').hidden = false; toast('เริ่มสอบอัตโนมัติไม่สำเร็จ — กดปุ่ม “เริ่มทำข้อสอบ”'); } } }, 2500);
}
let syncTries = 0;
const timeBase = () => (meta?.sync && meta?.startedAt ? meta.startedAt : me?.startAt);
function tick() {
  if (!me?.startAt || !meta) return;
  const left = timeBase() + meta.duration * 60000 - DB.now();
  const s = Math.max(0, Math.ceil(left / 1000));
  $('#eTimer').textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('#eTimer').classList.toggle('low', s <= 60);
  if (left <= 0 && me.status === 'doing') submit(true);
}

/* ───────── ส่งข้อสอบ ───────── */
$('#submitBtn').onclick = () => {
  const miss = [];
  paper.forEach((_, k) => { if (ans['q' + qIndex(k)] == null) miss.push(k); });
  $('#confirmTxt').innerHTML = miss.length ? `ยังไม่ได้ตอบ <b>${miss.length} ข้อ</b> จาก ${paper.length} ข้อ` : `✅ ตอบครบทั้ง ${paper.length} ข้อแล้ว`;
  $('#cMiss').innerHTML = miss.length ? `<small>แตะเลขข้อเพื่อกลับไปตอบ</small><div class="ex-nums">${miss.map((k) => `<button type="button" data-miss="${k}">${k + 1}</button>`).join('')}</div>` : '';
  $('#cStep1').hidden = false; $('#cStep2').hidden = true;
  $('#confirmDlg').showModal();
};
let yesH = null;
$('#cNo').onclick = () => $('#confirmDlg').close();
$('#cMiss').onclick = (e) => { const b = e.target.closest('[data-miss]'); if (!b) return; $('#confirmDlg').close(); cur = +b.dataset.miss; renderQ(); renderGrid(); };
$('#cNext').onclick = () => {
  $('#cStep1').hidden = true; $('#cStep2').hidden = false;
  const y = $('#cYes'); y.disabled = true; clearTimeout(yesH); yesH = setTimeout(() => { y.disabled = false; }, 1200);  // กันกดสองทีติดกันทะลุไปส่งเลย
};
$('#cBack').onclick = () => { $('#cStep2').hidden = true; $('#cStep1').hidden = false; };
$('#cYes').onclick = () => { if ($('#cYes').disabled) return; $('#confirmDlg').close(); submit(false); };
let sending = false;
async function submit(auto) {
  if (sending || !me || me.status === 'submitted') return; sending = true;
  disarm();
  try { await DB.update(`${R}/students/${uid}`, { status: 'submitted', submittedAt: TS, ...(auto ? { timeout: true } : {}), away: false }); }
  catch (err) { console.error(err); sending = false; if (!auto) { toast('ส่งไม่สำเร็จ ลองอีกครั้ง'); arm(); } return; }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
let myRes = null, revealKey = null, myKind = null;
const passScore = () => Math.max(1, Math.ceil(((meta?.n || 0) * (meta?.passPct ?? 50)) / 100));
function renderScore() {
  const r = myRes, show = meta && (meta.revealed || meta.showScore);
  if (!show || !r) { $('#dScore').innerHTML = `<p class="hint">${meta?.revealed ? 'กำลังโหลดคะแนน…' : '⏳ คะแนนจะแสดงที่นี่เมื่อทุกคนส่งครบ หรือหมดเวลาสอบ — เปิดหน้านี้ค้างไว้ได้เลย'}</p>`; return; }
  const pass = r.pass ?? passScore(), ok = r.score >= pass;
  let h = `<div class="ex-score"><small>คะแนนที่ทำได้</small><b>${r.score}</b><span>/ ${r.total}</span></div>
    <span class="ex-pass ${ok ? 'ok' : 'no'}">${ok ? '🎉 ผ่านเกณฑ์' : '❌ ยังไม่ผ่านเกณฑ์'} (เกณฑ์ ${pass} คะแนน)</span>`;
  if (meta.round && ok && r.score > pass && myKind !== 'makeup') h += `<p class="hint">สอบแก้ตัว: ได้คะแนนเท่าเกณฑ์ผ่าน <b>${pass} คะแนน</b></p>`;
  if (!ok && !meta.round) h += '<p class="hint">ครูจะเปิดสอบแก้ตัวให้ภายหลัง</p>';
  if (meta.revealed && r.marks && me?.order) {
    h += `<div class="ex-review"><h3>📋 ตรวจคำตอบ</h3>${me.order.map((qi, k) => {
      const q = paper[qi]; if (!q) return '';
      const good = r.marks[qi] === '1', mine = ans['q' + qi];
      return `<div class="ex-rv ${good ? 'ok' : 'no'}"><span class="mk">${good ? '✓ ถูก' : '✗ ผิด'} · ข้อ ${k + 1}</span><b>${esc(q.text)}</b>
        <small>คำตอบของฉัน: ${mine != null ? esc(q.choices[mine]) : '<i>ไม่ได้ตอบ</i>'}</small>
        ${revealKey && !good ? `<small>คำตอบที่ถูก: <b>${esc(q.choices[revealKey[qi]])}</b></small>` : ''}</div>`;
    }).join('')}</div>`;
  }
  $('#dScore').innerHTML = h;
}

/* ───────── ล็อกหน้าจอ ───────── */
function fullscreen() { const el = document.documentElement; if (!IOS && document.fullscreenEnabled && !document.fullscreenElement) { grace(); el.requestFullscreen({ navigationUI: 'hide' }).then(() => { wasFs = true; fsGate(); }).catch(() => { fsFail = true; fsGate(); }); } }
// บังคับเต็มจอ: แถบเครื่องมือ Chrome (ปุ่ม Gemini / Google Lens / เมนู ⋮) ซ่อนอยู่ในโหมดเต็มจอ
// ถ้าไม่ได้อยู่ในเต็มจอ ข้อสอบจะถูกซ่อนทั้งหน้า จนกว่าจะกลับเข้าเต็มจอ (เบราว์เซอร์ที่เปิดเต็มจอไม่ได้ เช่น iPhone ข้ามขั้นนี้)
let fsFail = false;
function fsGate() {
  const need = !IOS && armed && me?.status === 'doing' && document.fullscreenEnabled && !fsFail && !document.fullscreenElement;
  $('#fsOv').hidden = !need; document.body.classList.toggle('ex-nofs', need);
}
function arm() { armed = true; grace(); history.pushState({ ex: 1 }, ''); baseline(); }
/* แบ่งจอ / หน้าต่างลอย (เช่น เปิด ChatGPT ข้าง ๆ บน iPad หรือ Android) → หน้าเว็บแคบลงทันที นับเป็นออกนอกจอ */
// ใช้ทิศของ "ตัวเครื่อง" ไม่ใช่รูปทรงหน้าต่าง (แบ่งจอบน iPad แนวนอน หน้าต่างจะกลายเป็นแนวตั้ง แต่ตัวเครื่องยังแนวนอน)
let baseW = 0, baseLand = false;
const devLand = () => (screen.orientation?.type ? screen.orientation.type.startsWith('landscape') : Math.abs(window.orientation || 0) === 90);
const baseline = () => { baseW = innerWidth; baseLand = devLand(); };
const reOrient = () => { grace(2000); setTimeout(baseline, 1200); };
addEventListener('orientationchange', reOrient); screen.orientation?.addEventListener?.('change', reOrient);
addEventListener('resize', () => {
  if (!armed || !baseW) return;
  if (devLand() !== baseLand) { reOrient(); return; }   // หมุนเครื่อง ไม่ใช่แบ่งจอ
  if (innerWidth >= baseW * 0.85) { if (innerWidth > baseW) baseW = innerWidth; if (!document.hidden && focused) shield(false); return; }
  shield(true);
  if (Date.now() >= graceUntil) violation('split');
});
// ช่วงเปลี่ยนเข้า/ออกเต็มจอ Android จะเสียโฟกัสแวบเดียว — ไม่นับเป็นการออกนอกจอ
let graceUntil = 0;
const grace = (ms = 2500) => { graceUntil = Math.max(graceUntil, Date.now() + ms); };
function disarm() { armed = false; shield(false); fsGate(); }
const isVoid = (qi) => !!me?.voids?.['q' + qi];
let wmKey = '', wmVal = '';
/* ลายน้ำ "ทับ" บนข้อสอบ: ชื่อ · เลขประจำตัว · PIN · เวลา — ภาพแคป/ถ่ายรูปจอที่หลุดออกไป รู้ทันทีว่าของใคร เมื่อไร */
function wmURL() {
  const hm = new Date(DB?.now?.() || Date.now()).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  const t = `${me?.name || ''} · ${me?.sid || ''}|PIN ${pin} · ${hm} น. · ห้ามเผยแพร่`; if (t === wmKey) return wmVal;
  const x = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const [a, b] = t.split('|').map(x);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="150"><g transform="rotate(-24 130 75)" font-family="sans-serif" text-anchor="middle" fill="rgba(108,77,255,0.15)"><text x="130" y="70" font-size="15" font-weight="700">${a}</text><text x="130" y="90" font-size="11" font-weight="600">${b}</text></g></svg>`;
  wmKey = t; wmVal = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`; return wmVal;
}
setInterval(() => { if (armed && routed === 'exam') $('#eQ').style.setProperty('--wm', wmURL()); }, 20000);// ซ่อนโจทย์ทันทีที่หน้าจอไม่ได้อยู่ในมือ (เช่น เปิด Gemini/ผู้ช่วย AI ทับหน้าจอแล้วกด "ถามเกี่ยวกับหน้าจอ")
function shield(on) { document.body.classList.toggle('ex-shield', !!on && armed); }
// ไม่ใช้ document.hasFocus() เพราะบนมือถือ (ทั้ง iPhone และ Android ตอนเต็มจอ) คืนค่า false เองบ่อย — ทำให้จอกระพริบ/ถูกล็อกเอง
// ใช้สัญญาณ blur/focus แทน: เสียโฟกัสนานเกิน 0.8 วิ ถึงนับว่าออกนอกจอ (แวบเดียวแล้วกลับมาไม่นับ)
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let focused = true, blurH = null;
setInterval(fsGate, 500);
function violation(kind) {
  if (!armed || !me || me.status !== 'doing') return;
  if (kind !== 'reload' && Date.now() < graceUntil) return;
  const t = Date.now(); if (t - lastV < 2500) return; lastV = t;
  const leaves = (me.leaves || 0) + 1, over = leaves > limit();
  // ตัดสิทธิ์ข้อที่เปิดอยู่ตอนออกนอกจอ (กันแคปจอ/วงกลมค้นหา/ถาม AI) — ยกเว้นรีเฟรช เพราะไม่รู้ว่าเปิดข้อไหนอยู่
  const qi = null, vNew = false;   // ไม่ตัดคะแนนรายข้อแล้ว — ออกนอกจอแค่เตือน + แจ้งครู ถ้าเกินจำนวนจึงตัดสิทธิ์
  me = { ...me, leaves, ...(vNew ? { voids: { ...(me.voids || {}), ['q' + qi]: true } } : {}) };
  DB.update(`${R}/students/${uid}`, { leaves, away: true, lastKind: kind, lastLeaveAt: TS, ...(vNew ? { ['voids/q' + qi]: true, lastVoid: cur + 1 } : {}), ...(over ? { status: 'locked' } : {}) }).catch(() => {});
  if (vNew) { ans = { ...ans, [`q${qi}`]: null }; Promise.resolve(DB.set(`${R}/ans/${uid}/q${qi}`, null)).catch(() => {}); }
  renderQ(); renderGrid();
  if (!over) {
    const left = limit() - leaves;
    $('#warnTxt').innerHTML = `ระบบบันทึกว่าออกนอกหน้าจอ <b>ครั้งที่ ${leaves}/${limit()}</b> และแจ้งครูคุมสอบแล้ว${vNew ? `<br>🚫 <b>ข้อ ${cur + 1} ถูกตัดสิทธิ์</b> (ได้ 0 คะแนน)` : ''}<br>${left > 0 ? `ออกได้อีก ${left} ครั้ง — <b>ทำข้อสอบต่อได้ คำตอบเดิมยังอยู่</b>` : '<b>ถ้าออกอีกครั้ง จะถูกตัดสิทธิ์สอบ</b>'}`;
    $('#warnOv').hidden = false;
  }
  renderLeave();
}
function back() { if (document.hidden || !focused) return; shield(false); if (armed && me?.status === 'doing' && me.away) DB.update(`${R}/students/${uid}`, { away: false }).catch(() => {}); }
$('#backBtn').onclick = () => { $('#warnOv').hidden = true; fullscreen(); back(); };
$('#fsBtn').onclick = () => fullscreen();
$('#startBtn').onclick = async () => {
  if (meta.state !== 'open') return toast('ห้องสอบปิดแล้ว');
  fullscreen();
  try { await DB.update(`${R}/students/${uid}`, { status: 'doing', startAt: DB.now() - 3000 }); }
  catch (err) { console.error(err); toast('เริ่มสอบไม่ได้ ลองอีกครั้ง'); }
};
document.addEventListener('visibilitychange', () => (document.hidden ? (shield(true), violation('hidden')) : back()));
window.addEventListener('blur', () => {
  focused = false; if (!armed || Date.now() < graceUntil) return;
  shield(true); clearTimeout(blurH);
  blurH = setTimeout(() => { if (!focused) violation('blur'); else shield(false); }, 800);
});
window.addEventListener('pagehide', () => shield(true));
window.addEventListener('focus', () => { focused = true; clearTimeout(blurH); back(); });
// แตะหน้าจอได้ = หน้านี้อยู่ในมือแน่นอน
document.addEventListener('pointerdown', () => { if (!focused && !document.hidden) { focused = true; clearTimeout(blurH); back(); } }, true);
document.addEventListener('fullscreenchange', () => { if (IOS) return; if (document.fullscreenElement) { wasFs = true; grace(1500); } else if (wasFs) violation('fullscreen'); fsGate(); });
window.addEventListener('popstate', () => { if (armed) { history.pushState({ ex: 1 }, ''); toast('ห้ามย้อนกลับระหว่างสอบ'); } });
window.addEventListener('beforeunload', (e) => { if (armed && me?.status === 'doing') { e.preventDefault(); e.returnValue = ''; } });
// กันคัดลอก/คลิกขวา/พิมพ์ระหว่างสอบ
['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart'].forEach((t) => document.addEventListener(t, (e) => { if (armed) e.preventDefault(); }));
/* ── ส่วนเสริม AI ที่ฝังตัวในหน้าเว็บ (เช่น Monica, Sider, MaxAI, Merlin, HARPA, ChatGPT/Gemini/Copilot sidebar) ──
   ส่วนเสริมพวกนี้แทรกกล่อง/แถบข้างเข้ามาในหน้า → เจอเมื่อไร ซ่อนข้อสอบ แจ้งครู จนกว่าจะปิดส่วนเสริมแล้วรีเฟรช */
const AI_RX = /monica|sider|maxai|merlin|harpa|chatgpt|openai|gpt|copilot|gemini|claude|perplexity|bard|glasp|wiseone|aitopia|chatsonic|quillbot|youai|you-chat|kimi|deepseek|doubao|ai-?(assistant|helper|sidebar|chat)/i;
const isOurs = (n) => n.id === 'toast' || n.classList?.contains('confetti') || ['SCRIPT', 'STYLE', 'LINK', 'DIALOG'].includes(n.nodeName);
function sniff(n) {
  if (n.nodeType !== 1 || isOurs(n)) return null;
  const tag = n.nodeName.toLowerCase(), src = n.getAttribute?.('src') || '';
  const sig = `${tag} ${n.id || ''} ${typeof n.className === 'string' ? n.className : ''} ${src}`;
  if (AI_RX.test(sig)) return 'ai';
  if (/^(chrome|moz|safari-web|ms-browser)-extension:/i.test(src)) return 'ext';
  if (tag.includes('-') || n.shadowRoot) return 'ext';
  return null;
}
let aiHit = false;
function scanInjected(nodes) {
  for (const n of nodes) {
    const k = sniff(n); if (!k) continue;
    if (k === 'ai' && !aiHit) {
      aiHit = true; document.body.classList.add('ex-aiblock');
      if (armed && me?.status === 'doing') violation('aiext');
      if (me && R) DB.update(`${R}/students/${uid}`, { aiExt: String(n.nodeName + ' ' + (n.id || '')).toLowerCase().slice(0, 60) }).catch(() => {});
    } else if (k === 'ext' && me && R && !me.extSeen) {
      me = { ...me, extSeen: true };
      DB.update(`${R}/students/${uid}`, { extSeen: String(n.nodeName).toLowerCase().slice(0, 40) }).catch(() => {});
    }
  }
}
new MutationObserver((ms) => { for (const m of ms) scanInjected(m.addedNodes); }).observe(document.documentElement, { childList: true });
new MutationObserver((ms) => { for (const m of ms) scanInjected(m.addedNodes); }).observe(document.body, { childList: true });
const scanAll = () => scanInjected([...document.documentElement.children, ...document.body.children]);
setTimeout(scanAll, 1500); setInterval(() => { if (me) scanAll(); }, 5000);

/* ── กันแคปหน้าจอ (หน้าเว็บสั่งห้ามแคปไม่ได้ จึงทำเท่าที่ทำได้) ──
   • Android แคปด้วย ปุ่มเปิดปิด+ลดเสียง → เห็นปุ่มเสียงเมื่อไร ซ่อนข้อสอบทันที 2 วิ (ภาพที่แคปได้เป็นจอว่าง) + แจ้งครู ไม่หักสิทธิ์
   • คอมพิวเตอร์: PrintScreen / ⌘⇧3-4-5 / Win+Shift+S = นับเป็นออกนอกจอ
   • หลังแคป ถ้าจะเอาภาพไปถาม AI หรือส่งให้เพื่อน ต้องออกจากหน้านี้ → นับว่าออกนอกจออยู่แล้ว */
let snapH = null, snapAt = 0;
function snapGuard(kind) {
  if (!armed || me?.status !== 'doing') return;
  document.body.classList.add('ex-snap'); clearTimeout(snapH);
  snapH = setTimeout(() => document.body.classList.remove('ex-snap'), 2000);
  if (Date.now() - snapAt < 3000) return; snapAt = Date.now();
  me = { ...me, snaps: (me.snaps || 0) + 1 };
  DB.update(`${R}/students/${uid}`, { snaps: me.snaps, lastSnap: kind, lastSnapAt: TS }).catch(() => {});
}
const VOL = /^(AudioVolume(Down|Up|Mute)|VolumeDown|VolumeUp|VolumeMute)$/;
const isShotKey = (e) => e.key === 'PrintScreen' || e.code === 'PrintScreen' || ((e.metaKey || e.ctrlKey) && e.shiftKey && /^(Digit[345]|KeyS)$/.test(e.code));
document.addEventListener('keyup', (e) => { if (armed && (e.key === 'PrintScreen' || e.code === 'PrintScreen')) { try { navigator.clipboard?.writeText?.('ห้ามแคปหน้าจอข้อสอบ'); } catch {} } });
document.addEventListener('keydown', (e) => {
  if (!armed) return;
  if (VOL.test(e.key) || VOL.test(e.code)) { snapGuard('vol'); return; }
  if (isShotKey(e)) { e.preventDefault(); document.body.classList.add('ex-snap'); violation('capture'); setTimeout(() => document.body.classList.remove('ex-snap'), 2000); return; }
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'p', 's', 'u', 'a', 'f'].includes(k)) e.preventDefault();
  if (k === 'f12' || k === 'printscreen') e.preventDefault();
});

// ลิงก์จาก QR: ใส่ PIN ให้เลย
if (qs.get('pin')) { $('#pinIn').value = qs.get('pin'); ready.then(() => $('#pinForm').requestSubmit()); }
// จำค่าลงเครื่อง (โหมดส่วนตัว/พื้นที่เต็ม: ข้ามไป ไม่ทำให้หน้าค้าง)
function keep(k, v) { try { localStorage.setItem(k, v); } catch (e) { console.warn('storage', e); } }

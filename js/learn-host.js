// โหมดจัดการเรียนรู้ (จอครู): สร้างคำถามเป็นข้อ ๆ → เปิดห้อง (QR) → นักเรียนตอบ (ชื่อเล่น/ไม่ระบุตัวตน) → ผลขึ้นจอสวย ๆ
// ข้อมูลห้อง quiz/learn/{pin}: meta · qs · players/{uid} · ans/{q}/{uid} · hide/{q}/{uid}
import { connect, TS, isTeacher } from './db.js';
import { sfx, unlock } from './sound.js';
import { $, $$, esc, show, toast, confetti } from './ui.js';
import { TYPES, tally, vizHtml, layoutCloud, CHOICE_C } from './learn-viz.js?v=20261203c';

const qs = new URLSearchParams(location.search);
let DB = null, authed = '', anon = false, qList = [], saved = {};
let pin = '', R = '', meta = {}, room = [], players = {}, ans = {}, hide = {}, unsubs = [], ansUnsub = null, hideUnsub = null, vKey = '';

/* ───────── ล็อกอิน ───────── */
const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); return d; })
  .catch((e) => { console.error(e); document.documentElement.classList.remove('gc-wait'); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });
async function onUser(u) {
  if (u && isTeacher(u)) {
    if (authed === u.uid) return;
    authed = u.uid; document.documentElement.classList.remove('gc-wait');
    const last = sessionStorage.getItem('gc_learn_pin');
    if (last) { const m = await DB.get(`quiz/learn/${last}/meta`).catch(() => null); if (m && m.state !== 'end' && m.hostUid === DB.uid) { pin = last; return enterLive(); } }
    show('setup'); loadSaved(); if (!qList.length) { qList = [newQ('poll'), newQ('word'), newQ('text'), newQ('scale')]; drawQs(); }
    return;
  }
  authed = ''; show('login'); document.documentElement.classList.remove('gc-wait');
  const wrong = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrong ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์` : '';
  $('#loginBtn').hidden = !!wrong; $('#switchBtn').hidden = !wrong;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

/* ───────── สร้างคำถาม ───────── */
const PH = { poll: 'เช่น ข้อใดคือสาเหตุสำคัญของยุคฟื้นฟูศิลปวิทยาการ', text: 'เช่น วันนี้ได้เรียนรู้อะไรบ้าง', word: 'เช่น นึกถึงคำว่า “Renaissance” แล้วนึกถึงคำว่าอะไร (ตอบได้ 3 คำ)', scale: 'เช่น วันนี้เข้าใจบทเรียนมากแค่ไหน' };
function newQ(type) { return type === 'poll' ? { type, text: '', choices: ['', '', ''], correct: null } : { type, text: '' }; }
function drawQs() {
  $('#lrQs').innerHTML = qList.map((q, i) => `<article class="lr-q" data-i="${i}" style="--c:${CHOICE_C[i % 6]}">
    <div class="lq-h"><b>ข้อ ${i + 1}</b><span class="lq-type">${TYPES[q.type].icon} ${TYPES[q.type].name}</span><span class="sp"></span>
      <button class="btn light sm" data-up ${i ? '' : 'disabled'} title="เลื่อนขึ้น">↑</button><button class="btn light sm" data-down ${i < qList.length - 1 ? '' : 'disabled'} title="เลื่อนลง">↓</button><button class="btn light sm ex-danger" data-rm title="ลบข้อนี้">🗑</button></div>
    <textarea class="input" data-f="text" rows="2" maxlength="200" placeholder="${esc(PH[q.type])}">${esc(q.text)}</textarea>
    ${q.type === 'poll' ? `<div class="lr-chs">${q.choices.map((c, k) => `<label class="lr-c"><b style="--c:${CHOICE_C[k % 6]}">${String.fromCharCode(65 + k)}</b><input class="input" data-c="${k}" value="${esc(c)}" maxlength="80" placeholder="ตัวเลือก ${String.fromCharCode(65 + k)}">
        <button type="button" class="lr-ok ${q.correct === k ? 'on' : ''}" data-ok="${k}" title="ตั้งเป็นคำตอบที่ถูก (ไม่บังคับ)">✓</button>${q.choices.length > 2 ? `<button type="button" class="lr-del" data-cdel="${k}" title="ลบตัวเลือก">✕</button>` : ''}</label>`).join('')}
      ${q.choices.length < 6 ? '<button type="button" class="btn light sm" data-cadd>＋ ตัวเลือก</button>' : ''}<small class="hint">กด ✓ เพื่อตั้งคำตอบที่ถูก (ไม่บังคับ — ใช้กับคำถามสำรวจความเห็นไม่ต้องตั้ง)</small></div>` : ''}
    ${q.type === 'word' ? '<small class="hint">นักเรียนพิมพ์ได้คนละไม่เกิน 3 คำ · คำที่ตอบซ้ำกันมากจะตัวใหญ่</small>' : q.type === 'text' ? '<small class="hint">ขึ้นเป็นโน้ตบนกำแพง · ครูกด ✕ ซ่อนคำตอบที่ไม่เหมาะสมได้</small>' : q.type === 'scale' ? '<small class="hint">นักเรียนเลือก 1–5 (😣 → 🤩) · แสดงค่าเฉลี่ยและกราฟ</small>' : ''}
  </article>`).join('') || '<p class="bk-empty">ยังไม่มีคำถาม — กดเพิ่มด้านล่าง</p>';
}
$('#lrQs').oninput = (e) => {
  const q = qList[+e.target.closest('[data-i]')?.dataset.i]; if (!q) return;
  if (e.target.dataset.f === 'text') q.text = e.target.value;
  if (e.target.dataset.c != null) q.choices[+e.target.dataset.c] = e.target.value;
};
$('#lrQs').onclick = (e) => {
  const art = e.target.closest('[data-i]'); if (!art) return;
  const i = +art.dataset.i, q = qList[i], b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-up')) [qList[i - 1], qList[i]] = [qList[i], qList[i - 1]];
  else if (b.hasAttribute('data-down')) [qList[i + 1], qList[i]] = [qList[i], qList[i + 1]];
  else if (b.hasAttribute('data-rm')) qList.splice(i, 1);
  else if (b.dataset.ok != null) q.correct = q.correct === +b.dataset.ok ? null : +b.dataset.ok;
  else if (b.dataset.cdel != null) { const k = +b.dataset.cdel; q.choices.splice(k, 1); if (q.correct === k) q.correct = null; else if (q.correct > k) q.correct--; }
  else if (b.hasAttribute('data-cadd')) q.choices.push('');
  else return;
  drawQs();
};
$('.lr-add').onclick = (e) => { const b = e.target.closest('[data-add]'); if (!b) return; qList.push(newQ(b.dataset.add)); drawQs(); $$('.lr-q').at(-1)?.querySelector('textarea')?.focus(); };
$('#lrAnon').onclick = (e) => { const b = e.target.closest('[data-anon]'); if (!b) return; anon = b.dataset.anon === '1'; $$('#lrAnon button').forEach((x) => x.classList.toggle('on', x === b)); };
const clean = () => qList.map((q) => (q.type === 'poll' ? { type: 'poll', text: q.text.trim(), choices: q.choices.map((c) => c.trim()).filter(Boolean), ...(q.correct != null && q.choices[q.correct]?.trim() ? { correct: q.choices.map((c) => c.trim()).filter(Boolean).indexOf(q.choices[q.correct].trim()) } : {}) } : { type: q.type, text: q.text.trim() }));
function check(list) {
  if (!list.length) return 'เพิ่มคำถามอย่างน้อย 1 ข้อ';
  const bad = list.findIndex((q) => !q.text || (q.type === 'poll' && q.choices.length < 2));
  return bad >= 0 ? `ข้อ ${bad + 1}: ${!list[bad].text ? 'ยังไม่ได้พิมพ์คำถาม' : 'ต้องมีตัวเลือกอย่างน้อย 2 ข้อ'}` : '';
}
async function loadSaved() {
  saved = (await DB.get(`quiz/banks/${DB.uid}/learnSets`).catch(() => null)) || {};
  $('#lrSaved').innerHTML = '<option value="">— สร้างใหม่ —</option>' + Object.entries(saved).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).map(([id, s]) => `<option value="${esc(id)}">${esc(s.title)} (${s.qs.length} ข้อ)</option>`).join('');
}
$('#lrSaved').onchange = (e) => {
  const s = saved[e.target.value]; if (!s) return;
  $('#lrTitle').value = s.title; qList = structuredClone(s.qs).map((q) => (q.type === 'poll' ? { ...q, correct: q.correct ?? null } : q));
  anon = !!s.anon; $$('#lrAnon button').forEach((x) => x.classList.toggle('on', (x.dataset.anon === '1') === anon)); drawQs();
};
$('#lrSave').onclick = async () => {
  const list = clean(), err = check(list); if (err) return toast(err, 3500);
  const title = $('#lrTitle').value.trim() || 'ถาม–ตอบในห้องเรียน', id = $('#lrSaved').value || 'l' + Date.now().toString(36);
  await DB.set(`quiz/banks/${DB.uid}/learnSets/${id}`, { title, anon, qs: list, updatedAt: Date.now() });
  await loadSaved(); $('#lrSaved').value = id; toast('💾 บันทึกชุดคำถามแล้ว — ใช้ซ้ำได้ครั้งหน้า');
};
$('#lrOpen').onclick = async () => {
  unlock();
  const list = clean(), err = check(list); if (err) return toast(err, 3500);
  const title = $('#lrTitle').value.trim() || 'ถาม–ตอบในห้องเรียน';
  $('#lrOpen').disabled = true;
  try {
    do { pin = String(100000 + Math.floor(Math.random() * 900000)); } while (await DB.get(`quiz/learn/${pin}/meta`));
    await DB.set(`quiz/learn/${pin}`, { meta: { hostUid: DB.uid, title, anon, cur: 0, open: true, show: true, state: 'live', createdAt: TS }, qs: list });
    enterLive();
  } catch (e2) { console.error(e2); toast('เปิดห้องไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  $('#lrOpen').disabled = false;
};

/* ───────── จอหน้าห้อง ───────── */
async function enterLive() {
  R = `quiz/learn/${pin}`; sessionStorage.setItem('gc_learn_pin', pin);
  $('#lvPin').textContent = pin; show('live');
  const on = (p, cb) => unsubs.push(DB.on(`${R}/${p}`, cb));
  on('qs', (v) => { room = v || []; vKey = ''; draw(); });
  on('players', (v) => { players = v || {}; $('#lvJoined').textContent = Object.values(players).filter((p) => p.online !== false).length; drawCtrl(); });
  on('meta', (v) => {
    const prev = meta.cur; meta = v || {};
    $('#lvTitle').textContent = meta.title || ''; $('#lvSub').textContent = meta.anon ? '🙈 ไม่ระบุตัวตน' : '🙋 ใส่ชื่อเล่น';
    if (meta.cur !== prev) {
      ansUnsub && ansUnsub(); hideUnsub && hideUnsub(); ans = {}; hide = {};
      ansUnsub = DB.on(`${R}/ans/${meta.cur}`, (a) => { const n0 = Object.keys(ans).length; ans = a || {}; if (Object.keys(ans).length > n0) sfx.pop(); draw(); });
      hideUnsub = DB.on(`${R}/hide/${meta.cur}`, (h) => { hide = h || {}; vKey = ''; draw(); });
    }
    vKey = ''; draw();
  });
}
const qNow = () => room[meta.cur] || null;
let cloudT = null;
function draw() { drawStage(); drawCtrl(); }
function drawStage() {
  const q = qNow(), box = $('#lrStage'); if (!q) return;
  const t = tally(q, ans, hide), key = `${meta.cur}|${meta.show}|${q.reveal}|${q.type}`;
  const head = `<div class="ls-head"><span class="ls-no">ข้อ ${meta.cur + 1}/${room.length}</span><span class="ls-type">${TYPES[q.type].icon} ${TYPES[q.type].name}</span>
    <span class="ls-n">👥 ตอบแล้ว <b>${t.n}</b> คน</span>${meta.open ? '' : '<span class="ls-closed">⏸ ปิดรับคำตอบ</span>'}</div><h2 class="ls-q">${esc(q.text)}</h2>`;
  if (!meta.show) {
    box.innerHTML = head + `<div class="ls-hidden"><div class="lh-ico">🙈</div><b>ซ่อนผลไว้ก่อน</b><p>นักเรียนกำลังตอบ… กด “👁 แสดงผล” เมื่อพร้อม</p><div class="lh-dots">${Array.from({ length: Math.min(t.n, 60) }, (_, i) => `<i style="--c:${CHOICE_C[i % 6]};--i:${i}"></i>`).join('')}</div></div>`;
    vKey = key; return;
  }
  // อัปเดตแบบไม่วาดใหม่ทั้งหมด (กราฟเลื่อนนุ่ม ๆ)
  if (vKey === key && (q.type === 'poll' || q.type === 'scale') && box.querySelector('.vz-poll, .vz-scale')) {
    box.querySelector('.ls-n b').textContent = t.n;
    const tmp = document.createElement('div'); tmp.innerHTML = vizHtml(q, t);
    if (q.type === 'poll') { const max = Math.max(1, ...t.c); box.querySelectorAll('.vp-row').forEach((r, i) => { r.querySelector('.vp-bar i').style.width = (t.c[i] / max) * 100 + '%'; r.querySelector('.vp-n').innerHTML = tmp.querySelectorAll('.vp-n')[i].innerHTML; }); }
    else { box.querySelector('.vs-avg').innerHTML = tmp.querySelector('.vs-avg').innerHTML; const max = Math.max(1, ...t.c); box.querySelectorAll('.vs-col').forEach((c, i) => { c.querySelector('i').style.height = (t.c[i] / max) * 100 + '%'; c.querySelector('span').textContent = t.c[i]; }); }
    return;
  }
  if (vKey === key && q.type === 'text' && box.querySelector('.vz-wall')) {
    box.querySelector('.ls-n b').textContent = t.n;
    const have = new Set([...box.querySelectorAll('.vn-x')].map((x) => x.dataset.hide));
    const tmp = document.createElement('div'); tmp.innerHTML = vizHtml(q, t, { showNames: !meta.anon, host: true });
    tmp.querySelectorAll('.vn').forEach((n) => { if (!have.has(n.querySelector('.vn-x').dataset.hide)) box.querySelector('.vz-wall').append(n); });
    return;
  }
  vKey = key;
  box.innerHTML = head + vizHtml(q, t, { showNames: !meta.anon, host: true });
  if (q.type === 'word') { clearTimeout(cloudT); cloudT = setTimeout(() => layoutCloud(box), 30); }
}
addEventListener('resize', () => { if (qNow()?.type === 'word') layoutCloud($('#lrStage')); });
$('#lrStage').onclick = async (e) => {
  const x = e.target.closest('[data-hide]'); if (!x) return;
  await DB.set(`${R}/hide/${meta.cur}/${x.dataset.hide}`, true); toast('ซ่อนคำตอบแล้ว');
};
function drawCtrl() {
  const q = qNow(); if (!q) return;
  const online = Object.values(players).filter((p) => p.online !== false).length, n = Object.keys(ans).length;
  $('#lrCtrl').innerHTML = `<button class="btn light" id="cPrev" ${meta.cur > 0 ? '' : 'disabled'}>◀ ข้อก่อน</button>
    <div class="lc-dots">${room.map((r, i) => `<button class="${i === meta.cur ? 'on' : ''}" data-go="${i}" title="ข้อ ${i + 1}: ${esc(r.text)}">${TYPES[r.type].icon}</button>`).join('')}</div>
    <span class="lc-n">ตอบแล้ว <b>${n}</b>/${online}</span>
    <button class="btn ${meta.show ? 'light' : 'green'}" id="cShow">${meta.show ? '🙈 ซ่อนผล' : '👁 แสดงผล'}</button>
    <button class="btn light" id="cOpen">${meta.open ? '⏸ ปิดรับคำตอบ' : '▶ เปิดรับคำตอบ'}</button>
    ${q.type === 'poll' && q.correct != null ? `<button class="btn ${q.reveal ? 'light' : 'gold'}" id="cReveal">${q.reveal ? '↺ ซ่อนเฉลย' : '✅ เฉลย'}</button>` : ''}
    <button class="btn gold" id="cNext" ${meta.cur < room.length - 1 ? '' : 'disabled'}>ข้อต่อไป ▶</button>`;
  $('#cPrev').onclick = () => go(meta.cur - 1);
  $('#cNext').onclick = () => go(meta.cur + 1);
  $('#cShow').onclick = () => DB.update(`${R}/meta`, { show: !meta.show });
  $('#cOpen').onclick = () => DB.update(`${R}/meta`, { open: !meta.open });
  $('#cReveal') && ($('#cReveal').onclick = async () => { await DB.set(`${R}/qs/${meta.cur}/reveal`, !q.reveal); if (!q.reveal) { sfx.correct(); confetti(100, 2500); } });
  $$('#lrCtrl [data-go]').forEach((b) => (b.onclick = () => go(+b.dataset.go)));
}
async function go(i) { if (i < 0 || i >= room.length) return; await DB.update(`${R}/meta`, { cur: i, open: true }); sfx.whoosh(); }

/* ───────── QR · จบกิจกรรม ───────── */
const joinUrl = () => { const u = new URL('lq.html', location.href); u.search = ''; u.searchParams.set('pin', pin); if (DB?.mode === 'local' && qs.has('local')) u.searchParams.set('local', '1'); return u.href; };
$('#pinPill').onclick = () => {
  $('#qrBigImg').innerHTML = '';
  const size = Math.floor(Math.min(innerWidth * 0.55, innerHeight * 0.78));
  if (window.QRCode) new window.QRCode($('#qrBigImg'), { text: joinUrl(), width: size, height: size, colorDark: '#2B2350', colorLight: '#ffffff' });
  const u = new URL('lq.html', location.href); $('#qrBigUrl').textContent = u.host + u.pathname;
  $('#qrBigPin').textContent = pin.replace(/(\d{3})(\d{3})/, '$1 $2'); $('#qrBig').hidden = false;
};
$('#qrClose').onclick = () => ($('#qrBig').hidden = true);
$('#qrBig').onclick = (e) => e.target === $('#qrBig') && ($('#qrBig').hidden = true);
addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#qrBig').hidden = true; if (e.target.matches?.('input,textarea')) return; if ($('#scr-live').classList.contains('on')) { if (e.key === 'ArrowRight') go(meta.cur + 1); if (e.key === 'ArrowLeft') go(meta.cur - 1); } });
$('#lvEnd').onclick = async () => {
  const all = (await DB.get(`${R}/ans`)) || {}, hid = (await DB.get(`${R}/hide`)) || {};
  $('#endBody').innerHTML = `<h2>🏁 สรุปกิจกรรม</h2><p class="muted">${esc(meta.title || '')} · ${room.length} ข้อ · ผู้ร่วม ${Object.keys(players).length} คน</p>
    <ol class="lr-sum">${room.map((q, i) => `<li><span>${TYPES[q.type].icon}</span><b>${esc(q.text)}</b><em>${Object.keys(all[i] || {}).length} คำตอบ</em></li>`).join('')}</ol>
    <div class="row end"><button class="btn light" id="endCsv">⤓ ดาวน์โหลดคำตอบ (CSV)</button><button class="btn light" id="endBack">กลับไปต่อ</button><button class="btn red" id="endGo">จบกิจกรรม</button></div>`;
  $('#endDlg').showModal();
  $('#endBack').onclick = () => $('#endDlg').close();
  $('#endCsv').onclick = () => {
    const rows = [['ข้อ', 'ประเภท', 'คำถาม', 'ชื่อเล่น', 'คำตอบ', 'เวลา']];
    room.forEach((q, i) => Object.entries(all[i] || {}).forEach(([u, a]) => { if (hid[i]?.[u]) return; rows.push([i + 1, TYPES[q.type].name, q.text, meta.anon ? '' : (a.name || players[u]?.name || ''), q.type === 'poll' ? q.choices[a.v] : String(a.v).replace(/\|/g, ', '), new Date(a.at).toLocaleTimeString('th-TH')]); }));
    const s = '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); a.download = `คำตอบ-${meta.title || pin}.csv`; a.click();
  };
  $('#endGo').onclick = async () => {
    await DB.update(`${R}/meta`, { state: 'end', open: false });
    unsubs.forEach((u) => u && u()); unsubs = []; ansUnsub && ansUnsub(); hideUnsub && hideUnsub();
    sessionStorage.removeItem('gc_learn_pin'); $('#endDlg').close(); R = ''; pin = ''; meta = {}; show('setup'); loadSaved(); toast('จบกิจกรรมแล้ว');
  };
};

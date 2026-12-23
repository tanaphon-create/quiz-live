// สอบนอกตาราง — จอครู: เลือกชุดข้อสอบ เปิดห้อง คุมสอบแบบเรียลไทม์ ตรวจคะแนน เฉลย สอบแก้ตัว บันทึกลงสมุดคะแนน
// เฉลยเก็บที่ quiz/banks/{uid}/exams/{pin} (อ่านได้เฉพาะครู) — ห้องสอบ quiz/exams/{pin} มีแต่โจทย์
// คำตอบ/ผลของนักเรียนแต่ละคน อ่านได้เฉพาะเจ้าของและครู (กฎฐานข้อมูล)
import { toTrash, openTrash } from './trash.js';
import { connect, isTeacher } from './db.js';
import { $, esc, show, toast } from './ui.js';
import { sfx, unlock } from './sound.js';
import { SCOREBOOK_API } from './config.js';
import { usable, renderBank, openEditor, subjectList } from './exam-bank.js?v=20261223b';
import { initPaper, renderPaper, newPaper } from './paper-exam.js?v=20261223b';
import { KINDS, CATS, kindOf, link } from './exam-kind.js?v=20261223b';
import { loadRooms, roomsHtml, buildOverview, overviewHtml, cellDetailHtml, subjOf, NOSUBJ, todoBanner } from './exam-overview.js?v=20261223b';

// หน้านี้ทำงาน 3 หมวด: ?kind=mid (กลางภาค) · final (ปลายภาค) · quiz (นอกตาราง)
const Q = new URLSearchParams(location.search), EK = KINDS[Q.get('kind')] ? Q.get('kind') : 'quiz', K = KINDS[EK], TABK = 'gc_exam_tab_' + EK;
const roomKind = (p) => kindOf({ kind: exams[p]?.kind, title: exams[p]?.title });
const mine = () => Object.fromEntries(Object.entries(exams).filter(([p]) => roomKind(p) === EK));
document.title = `${K.name} · Ghost Class`; document.documentElement.dataset.kind = EK;
document.querySelectorAll('[data-kname]').forEach((e) => (e.textContent = K.name));
document.querySelectorAll('#ekNav a').forEach((a) => { a.href = link('exam.html?kind=' + a.dataset.k); if (a.dataset.k === EK) a.setAttribute('aria-current', 'page'); });

let DB, me = null, quizzes = [], exams = {}, sets = {};
let pin = '', meta = null, key = [], students = {}, ans = {}, results = {}, unsubs = [], family = null;
const seenLeaves = {}, seenStatus = {}, seenSnaps = {}, seenAi = {}, seenExt = {}, feed = [];
let autoAt = 0, autoHold = false, revealing = false, allowMap = {};
const AUTO_MS = 15000;   // ส่งครบแล้ว → ประกาศคะแนนอัตโนมัติใน 15 วิ (ครูกด “รอก่อน” ได้)

const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); return d; })
  .catch((e) => { console.error(e); document.documentElement.classList.remove('gc-wait'); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });

async function onUser(u) {
  if (u && isTeacher(u)) {
    if (me === u.uid) return;
    me = u.uid; $('#who').textContent = u.email;
    await loadSetup();
    const last = sessionStorage.getItem('gc_exam_pin');
    if (last && exams[last] && roomKind(last) === EK) openProctor(last); else show('setup');
    document.documentElement.classList.remove('gc-wait');
    return;
  }
  me = null; show('login'); document.documentElement.classList.remove('gc-wait');
  const wrong = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrong ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์เข้าหน้าครู` : '';
  $('#loginBtn').hidden = !!wrong; $('#switchBtn').hidden = !wrong;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

/* ───────── ตั้งค่า ───────── */
const passOf = (m, total) => Math.max(1, Math.ceil((total * (m?.passPct ?? 50)) / 100));
async function loadSetup() {
  sets = (await DB.get(`quiz/banks/${me}/examSets`)) || {};
  Object.values(sets).forEach((s) => { s.questions = s.questions || []; });
  drawBank();
  quizzes = Object.values(sets).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).filter((q) => q.questions.some(usable));
  exams = (await DB.get(`quiz/banks/${me}/exams`)) || {};
  const qsubj = [...new Set(quizzes.map(subjOf))].sort((a, b) => (a === NOSUBJ) - (b === NOSUBJ) || a.localeCompare(b, 'th'));
  $('#quizSel').innerHTML = quizzes.length
    ? qsubj.map((g) => `<optgroup label="📘 ${esc(g)}">${quizzes.filter((q) => subjOf(q) === g).map((q) => `<option value="${esc(q.id)}">${esc(q.title)} (${q.questions.filter(usable).length} ข้อ)</option>`).join('')}</optgroup>`).join('')
    : '<option value="">ยังไม่มีชุดข้อสอบ สร้างในคลังข้อสอบก่อน</option>';
  $('#subjList').innerHTML = subjectList(sets).map((s) => `<option value="${esc(s)}">`).join('');
  $('#openBtn').disabled = !quizzes.length; $('#qEdit').hidden = !quizzes.length;
  drawOpen();
  if (roomsData) drawRooms(); else await renderOpenList();
  setTab(exTab || (EK !== 'quiz' ? 'paper' : quizzes.length ? 'open' : 'bank'));
}
/* ── แท็บ: ภาพรวมห้องเรียน · ห้องสอบ · คลังข้อสอบ · เปิดห้องสอบ ── */
let exTab = ['ov', 'rooms', 'bank', 'open', 'paper'].includes(Q.get('tab')) ? Q.get('tab') : sessionStorage.getItem(TABK) || '', paperInit = false;
function setTab(t) {
  exTab = t; try { sessionStorage.setItem(TABK, t); } catch {}
  document.querySelectorAll('#exTabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === t));
  document.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== t; });
  if (t === 'ov') renderOverview();
  if (t === 'paper') { if (!paperInit) { initPaper({ DB, me: () => me, sets: () => sets, bookApi, kind: EK, box: $('#paperPane') }); paperInit = true; } renderPaper(); }
  if (t === 'rooms' && !roomsData) renderOpenList();
}
$('#exTabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); };
let bookClasses = null, ovUi = { subject: '', allClasses: false }, ovData = null;
async function renderOverview(force) {
  const body = $('#ovBody');
  if (force || !bookClasses) {
    body.innerHTML = '<p class="muted">กำลังโหลดรายชื่อห้องเรียนจากสมุดคะแนน และผลสอบทุกห้อง…</p>';
    try { bookClasses = (await bookApi({ action: 'classes' })).classes || []; } catch (e) { console.warn(e); bookClasses = bookClasses || null; }
    if (force) roomsData = await loadRooms(DB, mine());
  }
  if (!roomsData) { roomsData = await loadRooms(DB, mine()); drawRooms(); }
  ovData = buildOverview(roomsData, sets, bookClasses || []);
  if (!ovUi.subject) ovUi.subject = Object.keys(ovData.data)[0] || '';
  body.innerHTML = todoBanner(roomsData) + overviewHtml(ovData, bookClasses, ovUi);
}
$('#ovReload').onclick = () => renderOverview(true);
$('#overview').onclick = (e) => {
  const bk = e.target.closest('[data-book]'); if (bk) { openProctor(bk.dataset.book); return openDlg('book'); }
  const s = e.target.closest('[data-osubj]'); if (s) { ovUi.subject = s.dataset.osubj; return renderOverview(); }
  const c = e.target.closest('[data-cell]');
  if (c) { const [cid, k] = c.dataset.cell.split('|'); $('#ovDetail').innerHTML = cellDetailHtml(ovData, bookClasses, ovUi.subject, cid, k); $('#ovDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
  if (e.target.closest('[data-ovclose]')) $('#ovDetail').innerHTML = '';
  const all = e.target.closest('[data-ovall]');
  if (all) { const on = all.checked; all.closest('.ov-g').querySelectorAll('[data-ovpick]').forEach((c) => (c.checked = on)); }
  if (e.target.closest('[data-ovpick], [data-ovall]')) ovPickCount();
  const go = e.target.closest('#ovGo'); if (go) return ovOpenRoom(go);
};
function ovPickCount() {
  const n = document.querySelectorAll('#ovDetail [data-ovpick]:checked').length, b = $('#ovGo');
  if (b) { b.disabled = !n; b.textContent = n ? `🔁 เปิดห้องสอบให้ ${n} คนที่เลือก` : '🔁 เลือกนักเรียนก่อน'; }
}
// ห้องหลักล่าสุดของชุดข้อสอบนี้ (ห้องสอบแก้ตัว/ซ่อมจะผูกกับห้องนี้ → คะแนนรวมกับรอบเดิม)
function latestRootOf(setKey) {
  const roots = Object.values(roomsData || {}).filter((r) => !r.meta.retakeOf && ((r.rec?.setId || 't:' + r.meta.title) === setKey));
  return roots.sort((a, b) => (b.meta.createdAt || 0) - (a.meta.createdAt || 0))[0] || null;
}
async function ovOpenRoom(btn) {
  const allow = {};
  document.querySelectorAll('#ovDetail [data-ovpick]:checked').forEach((c) => (allow[c.value] = c.dataset.ovpick));
  const n = Object.keys(allow).length; if (!n) return toast('ยังไม่ได้เลือกนักเรียน');
  const root = latestRootOf(btn.dataset.set); if (!root) return toast('ไม่พบห้องสอบหลักของชุดนี้');
  const nm = Object.values(allow).filter((k) => k === 'makeup').length, nr = n - nm;
  if (!confirm(`เปิดห้องสอบ “${root.meta.title}” รอบใหม่ให้ ${n} คน?\n• สอบซ่อม (ยังไม่สอบ) ${nm} คน — ได้คะแนนตามจริง\n• สอบแก้ตัว (ยังไม่ผ่าน) ${nr} คน — ได้ไม่เกินเกณฑ์ผ่าน\n\nPIN ใหม่ · เข้าได้เฉพาะคนที่เลือก · เวลา ${$('#ovDur').value || root.meta.duration} นาที`)) return;
  btn.disabled = true;
  try {
    const p = await openRetakeRoom(root.pin, allow, +$('#ovDur').value || root.meta.duration);
    toast(`เปิดห้องสอบแล้ว (${n} คน) — PIN ${p}`, 5000); openProctor(p);
  } catch (err) { console.error(err); toast('เปิดห้องสอบไม่สำเร็จ ลองใหม่อีกครั้ง'); btn.disabled = false; }
}
/* สร้างห้องสอบแก้ตัว/ซ่อมใต้ห้องหลัก (ใช้ทั้งจากจอคุมสอบและหน้าภาพรวม) */
async function openRetakeRoom(root, allow, duration) {
  const rootMeta = await DB.get(`quiz/exams/${root}/meta`), rootRec = exams[root];
  const paper = await DB.get(`quiz/exams/${root}/paper`);
  const round = Object.values(exams).filter((x) => x.retakeOf === root).reduce((m, x) => Math.max(m, x.round || 0), 0) + 1;
  const p = await newPin();
  const m = { ...rootMeta, hostUid: me, state: 'open', revealed: false, retakeOf: root, round, duration: Math.max(1, +duration || rootMeta.duration || 30), createdAt: Date.now() };
  delete m.closedAt; delete m.revealedAt; delete m.autoRevealed; delete m.roster; delete m.startedAt;
  await DB.set(`quiz/exams/${p}`, { meta: m, paper, allow });
  const rec = { title: rootRec?.title || rootMeta.title, subject: rootRec?.subject || rootMeta.subject || '', setId: rootRec?.setId || '', kind: roomKind(root), key: rootRec?.key || [], retakeOf: root, round, createdAt: m.createdAt };
  await DB.set(`quiz/banks/${me}/exams/${p}`, rec); exams[p] = rec;
  sendRoster(p);
  roomsData = null;   // ครั้งหน้าที่เปิดแท็บห้องสอบ/ภาพรวม จะโหลดใหม่
  return p;
}
$('#overview').onchange = (e) => { if (e.target.id === 'ovAll') { ovUi.allClasses = e.target.checked; renderOverview(); } };
/* ── เปิดสอบออนไลน์: 3 แบบสำเร็จรูป + ตั้งเอง · จำค่าครั้งล่าสุดแยกตามหมวด ── */
const MODES = { real: { syncStart: true, shufQ: true, shufC: true, voidQ: true, showScore: false, maxLeave: 2 }, easy: { syncStart: false, shufQ: true, shufC: true, voidQ: false, showScore: true, maxLeave: 20 } };
const OFLD = ['syncStart', 'shufQ', 'shufC', 'voidQ', 'showScore', 'maxLeave', 'passPct', 'dur'], OKEY = 'gc_open_' + EK;
const fv = (id) => { const e = $('#' + id); return e.type === 'checkbox' ? e.checked : +e.value; }, fs = (id, v) => { const e = $('#' + id); if (e.type === 'checkbox') e.checked = !!v; else e.value = v; };
let ownMode = false;
const modeNow = () => (ownMode ? 'own' : Object.keys(MODES).find((m) => Object.entries(MODES[m]).every(([k, v]) => fv(k) === v)) || 'own');
function drawOpen() {
  const m = modeNow(), d = fv('dur');
  document.querySelectorAll('#onMode [data-om]').forEach((b) => { const on = b.dataset.om === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.querySelectorAll('#durChips [data-dur]').forEach((b) => { const on = +b.dataset.dur === d; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $('#onSum').textContent = `สรุป: ${d || 0} นาที ${fv('syncStart') ? 'เริ่มพร้อมกันเมื่อครูกด' : 'นับเวลาแยกแต่ละคน'} ออกนอกจอได้ ${fv('maxLeave')} ครั้ง ผ่านที่ ${fv('passPct')}% ${fv('showScore') ? 'เห็นคะแนนทันที' : 'ประกาศคะแนนเมื่อสอบเสร็จ'}`;
  quizInfo();
}
try { const v = JSON.parse(localStorage.getItem(OKEY) || 'null'); if (v) OFLD.forEach((k) => k in v && fs(k, v[k])); } catch {}
$('#onMode').onclick = (e) => { const b = e.target.closest('[data-om]'); if (!b) return; ownMode = b.dataset.om === 'own'; if (ownMode) $('#onAdv').open = true; else Object.entries(MODES[b.dataset.om]).forEach(([k, v]) => fs(k, v)); drawOpen(); };
$('#durChips').onclick = (e) => { const b = e.target.closest('[data-dur]'); if (b) { fs('dur', b.dataset.dur); drawOpen(); } };
$('#setupForm').addEventListener('input', () => { ownMode = false; drawOpen(); });
$('#setupForm').addEventListener('click', (e) => { const t = e.target.closest('[data-gotab]'); if (t) setTab(t.dataset.gotab); });
$('#qEdit').onclick = () => { const s = sets[$('#quizSel').value]; if (s) editSet(structuredClone(s), false); else setTab('bank'); };
function quizInfo() {
  const q = quizzes.find((x) => x.id === $('#quizSel').value);
  if (!q) { $('#quizInfo').textContent = ''; return; }
  const all = q.questions.length, ok = q.questions.filter(usable).length, pass = passOf({ passPct: +$('#passPct').value || 50 }, ok);
  $('#quizInfo').textContent = `${ok} ข้อ (ข้อละ 1 คะแนน) · ผ่านเมื่อได้ ${pass} คะแนนขึ้นไป` + (all > ok ? ` · ข้ามข้อที่ยังไม่สมบูรณ์ ${all - ok} ข้อ` : '');
}
const editSet = (s, isNew) => { show('editor'); openEditor(s, { onSave: async (x) => { await saveSet(x); s.id = x.id; }, onClose: async () => { await loadSetup(); show('setup'); } }); if (isNew) $('#edTitle').select(); };
function drawBank() {
  renderBank($('#bank'), sets, {
    edit: editSet,
    online: (id) => { setTab('open'); $('#quizSel').value = id; drawOpen(); },
    paper: (id) => { setTab('paper'); newPaper(id); },
    save: async (s) => { await saveSet(s); await loadSetup(); },
    remove: async (id) => { try { await toTrash(DB, me, 'examSets', id, sets[id].title, sets[id]); } catch (e) { console.error(e); return toast('ลบไม่สำเร็จ — ตรวจอินเทอร์เน็ต'); } delete sets[id]; await loadSetup(); toast('ย้ายไปถังขยะแล้ว'); },
    trash: () => openTrash(DB, me, ['examSets'], () => loadSetup()),
  });
}
async function saveSet(s) { await DB.set(`quiz/banks/${me}/examSets/${s.id}`, JSON.parse(JSON.stringify(s))); sets[s.id] = s; }


let roomsData = null, roomUi = { subject: 'all', status: 'all' };
async function renderOpenList() {
  if ($('#openList').childElementCount) $('#openList').classList.add('loading');
  roomsData = await loadRooms(DB, mine());
  $('#openList').classList.remove('loading');
  ovData = null;   // ภาพรวมคำนวณใหม่จากข้อมูลชุดใหม่
  drawRooms();
}
/* วาดรายการห้องสอบจากข้อมูลที่โหลดไว้ (กดตัวกรองไม่ต้องโหลดใหม่ → ลื่น) */
function drawRooms() {
  if (!roomsData) return;
  const metas = Object.fromEntries(Object.entries(roomsData).map(([p, r]) => [p, r.meta]));
  const all = Object.keys(metas);
  renderOpenList.metas = metas; renderOpenList.kids = (r) => all.filter((p) => metas[p]?.retakeOf === r);
  const live = all.filter((p) => metas[p].state === 'open').length;
  $('#liveN').hidden = !live; $('#liveN').textContent = live;
  $('#openList').innerHTML = `<div class="bk-head"><div><h2>🗂 ห้องสอบของฉัน <small class="muted">(${all.length} ห้อง)</small></h2><p class="muted">แยกตามรายวิชา → ชุดข้อสอบ · ห้องสอบแก้ตัวอยู่ใต้ห้องหลัก · ติ๊กหลายห้องแล้วลบพร้อมกันได้</p></div><button class="btn light sm" id="roomsReload">🔄 โหลดใหม่</button></div>` + roomsHtml(roomsData, sets, roomUi);
}
// ลบห้องสอบ (ครูกดเอง + ยืนยันก่อนเสมอ) — ลบทั้งห้องใน quiz/exams และเฉลยในคลังครู
async function deleteRooms(pins) {
  const metas = renderOpenList.metas || {}, kids = renderOpenList.kids || (() => []);
  const set = new Set(); pins.forEach((p) => { set.add(p); if (!metas[p]?.retakeOf) kids(p).forEach((k) => set.add(k)); });
  const list = [...set];
  const open = list.filter((p) => metas[p]?.state === 'open').length;
  if (!confirm(`ลบห้องสอบ ${list.length} ห้อง?\n${list.map((p) => `• ${metas[p]?.title || ''}${metas[p]?.round ? ` (สอบแก้ตัวรอบ ${metas[p].round})` : ''} — PIN ${p}`).join('\n')}\n\n${open ? `⚠️ มี ${open} ห้องที่ยังเปิดสอบอยู่\n` : ''}คำตอบและคะแนนในห้องจะหายถาวร กู้คืนไม่ได้\n(คะแนนที่บันทึกลงสมุดคะแนนแล้ว ยังอยู่ในสมุดคะแนนตามเดิม)`)) return;
  for (const p of list) {
    await DB.remove(`quiz/exams/${p}`);
    await DB.remove(`quiz/banks/${me}/exams/${p}`);
    delete exams[p];
    if (sessionStorage.getItem('gc_exam_pin') === p) sessionStorage.removeItem('gc_exam_pin');
  }
  toast(`ลบห้องสอบแล้ว ${list.length} ห้อง`); await renderOpenList();
}
async function closeFromList(p) {
  const st = (await DB.get(`quiz/exams/${p}/students`)) || {};
  const left = Object.values(st).filter((s) => s.status !== 'submitted').length;
  if (!confirm(`ปิดห้องสอบ PIN ${p}?${left ? ` นักเรียน ${left} คนที่ยังไม่ส่ง จะถูกส่งข้อสอบอัตโนมัติ` : ''}`)) return;
  const upd = { 'meta/state': 'closed', 'meta/closedAt': DB.now() };
  for (const [u, s] of Object.entries(st)) if (s.status !== 'submitted') Object.assign(upd, { [`students/${u}/status`]: 'submitted', [`students/${u}/submittedAt`]: DB.now(), [`students/${u}/forced`]: true });
  await DB.update(`quiz/exams/${p}`, upd); toast('ปิดห้องสอบแล้ว'); await renderOpenList();
}
const picked = () => [...document.querySelectorAll('#openList [data-pick]:checked')].map((c) => c.dataset.pick);
$('#openList').onchange = () => { const b = $('#delPicked'); if (b) { const n = picked().length; b.disabled = !n; b.textContent = n ? `🗑 ลบที่เลือก (${n})` : '🗑 ลบที่เลือก'; } };
$('#openList').onclick = (e) => {
  const g = (k) => e.target.closest(`[data-${k}]`)?.dataset[k];
  if (g('book')) { openProctor(g('book')); return openDlg('book'); }
  if (g('skipbook')) return setBooked(g('skipbook'), { skip: true, at: Date.now() });
  if (g('unskip')) return setBooked(g('unskip'), null);
  if (g('pin')) return openProctor(g('pin'));
  if (g('del')) return deleteRooms([g('del')]);
  if (g('close')) return closeFromList(g('close'));
  if (e.target.closest('#delPicked')) return deleteRooms(picked());
  if (e.target.closest('#roomsReload')) return renderOpenList();
  const fs = e.target.closest('[data-fsubj]'); if (fs) { roomUi.subject = fs.dataset.fsubj; return drawRooms(); }
  const ft = e.target.closest('[data-fstat]'); if (ft) { roomUi.status = ft.dataset.fstat; return drawRooms(); }
  if (e.target.closest('#pickAll')) { document.querySelectorAll('#openList [data-pick]').forEach((c) => { c.checked = renderOpenList.metas[c.dataset.pick]?.state !== 'open'; }); $('#openList').onchange(); }
};

async function newPin() {
  for (let i = 0; i < 10; i++) { const c = String(100000 + Math.floor(Math.random() * 900000)); if (!(await DB.get(`quiz/exams/${c}/meta`))) return c; }
  throw new Error('pin');
}
$('#setupForm').onsubmit = async (e) => {
  e.preventDefault(); unlock();
  const q = quizzes.find((x) => x.id === $('#quizSel').value); if (!q) return;
  const qs = q.questions.filter(usable);
  const b = $('#openBtn'); b.disabled = true; b.textContent = 'กำลังเปิด…';
  try {
    const p = await newPin();
    const m = { hostUid: me, title: q.title, subject: String(q.subject || '').trim(), state: 'open', n: qs.length, duration: Math.max(1, +$('#dur').value || 30), maxLeave: Math.max(1, +$('#maxLeave').value || 1),
      passPct: Math.min(100, Math.max(1, +$('#passPct').value || 50)), shuffleQ: $('#shufQ').checked, shuffleC: $('#shufC').checked, strictBrowser: $('#voidQ').checked, voidOnLeave: false, sync: $('#syncStart').checked, showScore: $('#showScore').checked, createdAt: Date.now() };
    const paper = qs.map((x) => ({ type: x.type, text: x.text, image: x.image || '', choices: (x.choices || []).slice(0, x.type === 'tf' ? 2 : 4).map((c) => String(c ?? '')) }));
    await DB.set(`quiz/exams/${p}`, { meta: m, paper });
    const rec = { title: q.title, subject: m.subject, setId: q.id, kind: EK, key: qs.map((x) => +x.correct || 0), createdAt: m.createdAt };
    await DB.set(`quiz/banks/${me}/exams/${p}`, rec); exams[p] = rec;
    try { localStorage.setItem(OKEY, JSON.stringify(Object.fromEntries(OFLD.map((k) => [k, fv(k)])))); } catch {}
    openProctor(p);
    sendRoster(p);
  } catch (err) { console.error(err); toast('เปิดห้องสอบไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  b.disabled = false; b.textContent = 'เปิดห้องสอบ';
};

/* ── รายชื่อนักเรียนจากสมุดคะแนน → ห้องสอบ (นักเรียนพิมพ์เลขประจำตัวแล้วขึ้นชื่อเอง) ── */
async function sendRoster(p) {
  try {
    const classes = (await bookApi({ action: 'classes' })).classes || [], roster = {};
    for (const c of classes) for (const s of c.students || []) { const k = String(s.code || '').replace(/\D/g, ''); if (k && s.name && !roster[k]) roster[k] = String(s.name).slice(0, 40); }
    if (!Object.keys(roster).length) return;
    await DB.set(`quiz/exams/${p}/roster`, roster);
    await DB.update(`quiz/exams/${p}/meta`, { roster: true });
  } catch (e) { console.warn('roster', e); }
}

/* ───────── QR ขยายเต็มจอ ───────── */
let qrHref = '';
function openQr() {
  if (!qrHref) return;
  $('#qrBigImg').innerHTML = '';
  const size = Math.floor(Math.min(innerWidth * 0.55, innerHeight * 0.78));
  if (window.QRCode) new QRCode($('#qrBigImg'), { text: qrHref, width: size, height: size, colorDark: '#2B2350', colorLight: '#ffffff' });
  $('#qrBigUrl').textContent = $('#pUrl').textContent;
  $('#qrBigPin').textContent = $('#pPin').textContent;
  $('#qrBig').hidden = false; sfx.whoosh();
}
const closeQr = () => ($('#qrBig').hidden = true);
$('#pQr').onclick = openQr; $('#pQrBtn').onclick = openQr;
$('#qrClose').onclick = closeQr;
$('#qrBig').onclick = (e) => e.target === $('#qrBig') && closeQr();
addEventListener('keydown', (e) => e.key === 'Escape' && closeQr());

/* ───────── คุมสอบ ───────── */
let tickH = null;
function stop() { unsubs.forEach((u) => typeof u === 'function' && u()); unsubs = []; clearInterval(tickH); }
function openProctor(p) {
  stop();
  pin = p; key = exams[p]?.key || []; students = {}; ans = {}; results = {}; feed.length = 0; family = null; autoAt = 0; autoHold = false; revealing = false;
  Object.keys(seenLeaves).forEach((k) => delete seenLeaves[k]); Object.keys(seenStatus).forEach((k) => delete seenStatus[k]); Object.keys(seenSnaps).forEach((k) => delete seenSnaps[k]); Object.keys(seenAi).forEach((k) => delete seenAi[k]); Object.keys(seenExt).forEach((k) => delete seenExt[k]);
  sessionStorage.setItem('gc_exam_pin', p);
  const url = new URL('take.html', location.href); url.search = '?pin=' + p;
  $('#pUrl').textContent = url.host + url.pathname;
  $('#pPin').textContent = p.replace(/(\d{3})(\d{3})/, '$1 $2');
  $('#pQr').innerHTML = ''; if (window.QRCode) new QRCode($('#pQr'), { text: url.href, width: 150, height: 150, colorDark: '#2B2350', colorLight: '#ffffff' });
  qrHref = url.href;
  $('#pFeed').innerHTML = '<li class="muted">ยังไม่มี</li>'; $('#pAlert').hidden = true; $('#pWarn').hidden = true;
  show('proctor');
  let first = true;
  unsubs.push(DB.on(`quiz/exams/${p}/meta`, (m) => { meta = m; if (!m) return; renderHead(); render(); if (m.revealed && !family) loadFamily(); }));
  unsubs.push(DB.on(`quiz/exams/${p}/students`, (v) => { students = v || {}; detect(first); first = false; keepVoids(); render(); grade(); }));
  unsubs.push(DB.on(`quiz/exams/${p}/ans`, (v) => { ans = v || {}; render(); grade(); }));
  unsubs.push(DB.on(`quiz/exams/${p}/results`, (v) => { results = v || {}; render(); if (family) loadFamily(); }));
  unsubs.push(DB.on(`quiz/exams/${p}/allow`, (v) => { allowMap = v || {}; render(); }));
  tickH = setInterval(() => { render(); autoSubmit(); autoReveal(); }, 1000);
}
const rootOf = (p, m) => (m?.retakeOf || p);
function renderHead() {
  $('#pTitle').innerHTML = esc(meta.title) + (meta.round ? ` <small class="ex-round">${meta.round ? 'สอบแก้ตัว/ซ่อม รอบ ' + meta.round : ''}</small>` : '');
  const pass = passOf(meta, meta.n);
  $('#pState').textContent = meta.state !== 'open' ? (meta.revealed ? '📢 เฉลยแล้ว' : '⚪ ปิดห้องสอบแล้ว')
    : meta.sync && !meta.startedAt ? `⏳ รอครูกดเริ่ม · ${meta.duration} นาที` : meta.sync ? (meta.startedAt > DB.now() ? `🚦 กำลังนับถอยหลัง…` : `⏱ เหลือ ${mmss(syncLeft())} (เวลาร่วม)`) : `🟢 เปิดสอบ · ${meta.duration} นาที`;
  $('#pRule').innerHTML = `${meta.n} ข้อ · ${meta.duration} นาที · ผ่าน ${pass} คะแนน (${meta.passPct ?? 50}%)<br>ออกนอกจอได้ ${meta.maxLeave} ครั้ง · ${meta.shuffleQ ? 'สุ่มข้อ' : 'ไม่สุ่มข้อ'} · ${meta.shuffleC ? 'สุ่มตัวเลือก' : 'ไม่สุ่มตัวเลือก'}${meta.voidOnLeave ? ' · 🛡️ ออกนอกจอ = ตัดสิทธิ์ข้อนั้น' : ''}`
    + (meta.round ? '<br><b>เข้าได้เฉพาะคนในรายชื่อ · แก้ตัว: ได้ไม่เกินเกณฑ์ผ่าน · ซ่อม: ได้คะแนนตามจริง</b>' : '');
  $('#closeBtn').hidden = $('#setRoom').hidden = $('#addTime').hidden = meta.state !== 'open';
}

const answered = (u) => Object.values(ans[u] || {}).filter((v) => v != null).length;
const limitOf = (s) => (meta?.maxLeave || 0) + (s.extra || 0);
// เริ่มพร้อมกัน: ทุกคนหมดเวลาพร้อมกัน (นับจากเวลาที่ครูกดเริ่ม) · แบบเดิม: นับจากตอนที่แต่ละคนกดเริ่ม
const baseOf = (s) => (meta?.sync && meta?.startedAt ? meta.startedAt : s.startAt);
const deadlineOf = (s) => (s.startAt && baseOf(s) ? baseOf(s) + (meta?.duration || 0) * 60000 : null);
const syncLeft = () => (meta?.sync && meta?.startedAt ? meta.startedAt + (meta.duration || 0) * 60000 - DB.now() : null);
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const nameOf = (s) => `${esc(s.name || '-')} <small>(${esc(s.sid || '-')})</small>`;
const KIND = { hidden: 'สลับแอป/แท็บ', blur: 'คลิกออกนอกหน้าต่าง/เปิดแอปทับ', focus: 'มีแอปเปิดทับหน้าจอ', fullscreen: 'ออกจากเต็มจอ', reload: 'รีเฟรช/ปิดหน้า', split: 'แบ่งจอ/เปิดหน้าต่างซ้อน', capture: 'กดปุ่มแคปหน้าจอ', aiext: 'พบส่วนเสริม AI ในเบราว์เซอร์' };
// ข้อที่ถูกตัดสิทธิ์: เก็บสำเนาไว้ฝั่งครูด้วย (นักเรียนแก้ไม่ได้)
const voidsOf = (u) => ({ ...(exams[pin]?.voids?.[u] || {}), ...(students[u]?.voids || {}) });
const voidCount = (u) => Object.keys(voidsOf(u)).length;
function keepVoids() {
  const rec = exams[pin]; if (!rec) return;
  for (const [u, s] of Object.entries(students)) for (const q of Object.keys(s.voids || {})) {
    if (rec.voids?.[u]?.[q]) continue;
    rec.voids = rec.voids || {}; (rec.voids[u] = rec.voids[u] || {})[q] = true;
    Promise.resolve(DB.set(`quiz/banks/${me}/exams/${pin}/voids/${u}/${q}`, true)).catch(() => {});
  }
}
function log(html, cls = '') {
  const t = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  feed.unshift(`<li class="${cls}"><time>${t}</time> ${html}</li>`); feed.length = Math.min(feed.length, 60);
  $('#pFeed').innerHTML = feed.join('');
}
// ตรวจเหตุการณ์ใหม่: ออกนอกจอ (เตือน) / ถูกล็อก / ส่งข้อสอบ
function detect(first) {
  for (const [u, s] of Object.entries(students)) {
    const L = s.leaves || 0, was = seenLeaves[u] ?? (first ? L : 0);
    if (!first && L > was) {
      const over = L > limitOf(s);
      log(`👀 <b>${nameOf(s)}</b> ออกนอกหน้าจอ ครั้งที่ ${L}${over ? ` (เกินที่อนุญาต ${limitOf(s)} ครั้ง)` : `/${limitOf(s)}`}${s.lastKind ? ` <small>(${esc(KIND[s.lastKind] || s.lastKind)})</small>` : ''}${s.lastVoid && meta?.voidOnLeave ? ` · 🚫 ตัดสิทธิ์ข้อ ${s.lastVoid}` : ''}`, over ? 'bad' : 'warn');
      if (!over) { sfx.urgent(); warnBanner(s, L); }
    }
    seenLeaves[u] = L;
    const sn = s.snaps || 0, sn0 = seenSnaps[u] ?? (first ? sn : 0);
    if (!first && sn > sn0 && s.status === 'doing') log(`📸 <b>${nameOf(s)}</b> กดปุ่มเสียง (อาจกำลังแคปหน้าจอ — ระบบซ่อนข้อสอบไว้ 2 วินาที) ครั้งที่ ${sn}`, 'warn');
    seenSnaps[u] = sn;
    if (s.aiExt && !seenAi[u]) { if (!first) { log(`🤖 <b>${nameOf(s)}</b> มีส่วนเสริม AI ในเบราว์เซอร์ <small>(${esc(s.aiExt)})</small> — ระบบซ่อนข้อสอบไว้จนกว่าจะปิด`, 'bad'); sfx.urgent(); } }
    seenAi[u] = !!s.aiExt;
    if (s.extSeen && !seenExt[u] && !first) log(`🧩 <b>${nameOf(s)}</b> มีส่วนเสริมเบราว์เซอร์แทรกในหน้าข้อสอบ <small>(${esc(String(s.extSeen))})</small> — ควรตรวจดู`, 'warn');
    seenExt[u] = !!s.extSeen;
    const st0 = seenStatus[u] ?? (first ? s.status : null);
    if (!first && st0 !== s.status) {
      if (s.status === 'locked') { log(`🔒 <b>${nameOf(s)}</b> ออกนอกจอเกินกำหนด — ถูกล็อก`, 'bad'); sfx.wrong(); flash(s); }
      else if (s.status === 'doing' && st0 === 'ready') log(`▶️ <b>${nameOf(s)}</b> เริ่มทำข้อสอบ`);
      else if (s.status === 'submitted') log(`✅ <b>${nameOf(s)}</b> ${s.timeout ? 'หมดเวลา ระบบส่งให้อัตโนมัติ' : s.forced ? 'ครูส่งแทน' : 'ส่งข้อสอบแล้ว'}`, 'ok');
      else if (!st0) log(`🙋 <b>${nameOf(s)}</b> เข้าห้องสอบ`);
    }
    seenStatus[u] = s.status;
  }
}
let warnH = null;
function warnBanner(s, L) {
  const w = $('#pWarn'), left = limitOf(s) - L;
  w.hidden = false;
  w.innerHTML = `⚠️ <b>${esc(s.name)}</b> (${esc(s.sid)}) ออกนอกหน้าจอ ครั้งที่ ${L}/${limitOf(s)} — ${left > 0 ? `เตือนแล้ว ออกได้อีก ${left} ครั้ง` : 'เตือนครั้งสุดท้าย ออกอีกจะถูกล็อก'} <span class="sp"></span><button class="btn light sm" data-x>รับทราบ</button>`;
  w.querySelector('[data-x]').onclick = () => (w.hidden = true);
  clearTimeout(warnH); warnH = setTimeout(() => (w.hidden = true), 9000);
}
function flash(s) {
  const a = $('#pAlert'); a.hidden = false; $('#pWarn').hidden = true;
  a.innerHTML = `🚨 <b>${esc(s.name)}</b> (${esc(s.sid)}) ออกนอกหน้าจอเกิน ${limitOf(s)} ครั้ง — ข้อสอบถูกล็อก <span class="sp"></span><button class="btn light sm" data-x>รับทราบ</button>`;
  a.querySelector('[data-x]').onclick = () => (a.hidden = true);
}

const STAT = { ready: ['⏳ รอเริ่ม', 'ready'], doing: ['✏️ กำลังทำ', 'doing'], locked: ['🔒 ถูกล็อก', 'locked'], submitted: ['✅ ส่งแล้ว', 'done'] };
const fmt = (ms) => { if (ms <= 0) return 'หมดเวลา'; const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function rows() {
  const order = { locked: 0, doing: 1, ready: 2, submitted: 3 };
  return Object.entries(students).sort((a, b) => (order[a[1].status] ?? 4) - (order[b[1].status] ?? 4) || String(a[1].sid).localeCompare(String(b[1].sid), 'th', { numeric: true }));
}
const allDone = () => { const l = Object.values(students); return l.length > 0 && l.every((s) => s.status === 'submitted'); };
function render() {
  if (!meta) return;
  const list = rows(), now = DB.now(), n = meta.n || 1, pass = passOf(meta, n);
  const cnt = { ready: 0, doing: 0, locked: 0, submitted: 0, away: 0 };
  list.forEach(([, s]) => { cnt[s.status] = (cnt[s.status] || 0) + 1; if (s.away && s.status === 'doing') cnt.away++; });
  $('#pStats').innerHTML = [['🙋', 'เข้าห้อง', list.length, ''], ['✏️', 'กำลังทำ', cnt.doing, 'doing'], ['👀', 'ออกนอกจออยู่', cnt.away, cnt.away ? 'warn' : ''], ['🔒', 'ถูกล็อก', cnt.locked, cnt.locked ? 'locked' : ''], ['✅', 'ส่งแล้ว', cnt.submitted, 'done']]
    .map(([e, t, v, c]) => `<div class="ex-stat ${c}"><span>${e} ${t}</span><b>${v}</b></div>`).join('');
  // แถบเฉลย / สอบแก้ตัว / บันทึก
  const left = list.length - cnt.submitted;
  const fails = family ? familyFails().length : 0;
  if (meta.state === 'open') renderHead();   // อัปเดตเวลาที่เหลือ (เริ่มพร้อมกัน) ทุกวินาที
  const waiting = meta.sync && !meta.startedAt && meta.state === 'open';
  if (waiting) {
    $('#pActions').innerHTML = `<span class="ex-act-note">⏳ นักเรียนรอในหน้ารอ <b>${cnt.ready || 0}</b> คน${cnt.doing ? ` · กำลังทำ ${cnt.doing}` : ''} — กดเริ่มเมื่อทุกคนพร้อม</span><span class="sp"></span>
      <button class="btn gold big ex-go" id="syncGo">▶ เริ่มสอบพร้อมกัน</button>`;
    $('#syncGo').onclick = async () => {
      if (!confirm(`เริ่มสอบพร้อมกัน?\nนักเรียนที่รออยู่ ${cnt.ready || 0} คนจะเริ่มทำหลังนับถอยหลัง 5 วินาที · เวลา ${meta.duration} นาที\n(คนที่เข้ามาทีหลังจะได้เวลาเท่าที่เหลือ)`)) return;
      await DB.update(`quiz/exams/${pin}/meta`, { startedAt: DB.now() + 5000 });
      log(`▶ ครูกดเริ่มสอบพร้อมกัน — เวลา ${meta.duration} นาที`, 'ok'); sfx.go?.();
    };
  } else
  $('#pActions').innerHTML = meta.revealed
    ? `<span class="ex-act-note">📢 เฉลยและแจ้งคะแนนแล้ว</span><span class="sp"></span>
       ${family && !fails ? '<span class="ex-act-note ok">🎉 คนที่สอบผ่านเกณฑ์ทุกคน</span>' : ''}<button class="btn gold" id="retakeBtn">🔁 สอบแก้ตัว / สอบซ่อม${fails ? ` (ไม่ผ่าน ${fails} คน)` : ''}</button>
       <button class="btn green" id="bookBtn">📒 บันทึกลงสมุดคะแนน</button>`
    : `<span class="ex-act-note">${!list.length ? 'ยังไม่มีนักเรียน' : left ? `รอส่งอีก ${left} คน — ส่งครบหรือหมดเวลา ระบบจะประกาศคะแนนให้อัตโนมัติ`
         : autoAt && !autoHold ? `✅ ส่งครบแล้ว — ประกาศคะแนนอัตโนมัติใน <b>${Math.max(0, Math.ceil((autoAt - Date.now()) / 1000))}</b> วิ` : autoHold ? '⏸ หยุดประกาศอัตโนมัติไว้ — กดปุ่มเมื่อพร้อม' : '✅ ส่งครบทุกคนแล้ว'}</span><span class="sp"></span>
       ${autoAt && !autoHold && !left ? '<button class="btn light" id="holdBtn">รอก่อน</button>' : ''}
       <button class="btn gold" id="revealBtn" ${allDone() || (meta.state !== 'open' && list.length) ? '' : 'disabled'}>📢 เฉลยและแจ้งคะแนน</button>`;
  if (!list.length) { $('#pRows').innerHTML = '<tr><td colspan="9" class="muted ex-empty">รอนักเรียนเข้าห้องสอบ…</td></tr>'; return; }
  $('#pRows').innerHTML = list.map(([u, s]) => {
    const done = answered(u), L = s.leaves || 0, lim = limitOf(s), dl = deadlineOf(s);
    const [st, sc] = STAT[s.status] || ['?', ''];
    const r = results[u], fin = family?.final[s.sid];
    const res = r ? (r.score >= pass ? `<span class="chip done">ผ่าน</span>` : `<span class="chip locked">ไม่ผ่าน</span>`) : '-';
    return `<tr class="r-${sc}${s.away && s.status === 'doing' ? ' r-away' : ''}">
      <td>${esc(s.sid)}</td><td><b>${esc(s.name)}</b>${meta.round ? (allowMap[s.sid] === 'makeup' ? ' <span class="chip doing">ซ่อม</span>' : ' <span class="chip warn">แก้ตัว</span>') : ''}${s.online === false && s.status !== 'submitted' ? ' <small class="off">ออฟไลน์</small>' : ''}</td>
      <td><span class="chip ${sc}">${st}</span>${s.away && s.status === 'doing' ? ' <span class="chip warn">👀 ออกนอกจออยู่</span>' : ''}</td>
      <td><div class="ex-bar"><i style="width:${(done / n) * 100}%"></i></div><small>${done}/${n}</small></td>
      <td class="lv ${L > lim ? 'over' : L ? 'some' : ''}">${L}/${lim}${voidCount(u) ? `<br><small title="ข้อที่ถูกตัดสิทธิ์เพราะออกนอกจอ">🚫 ตัด ${voidCount(u)} ข้อ</small>` : ''}</td>
      <td>${s.status === 'submitted' ? '-' : dl ? fmt(dl - now) : '-'}</td>
      <td>${r ? `<b>${r.score}</b>/${r.total}` : '-'}${meta.round && r && r.score > pass && allowMap[s.sid] !== 'makeup' ? ` <small>→ ได้ ${pass}</small>` : ''}</td>
      <td>${res}${fin != null && family.rounds > 0 ? ` <small>สุดท้าย ${fin}</small>` : ''}</td>
      <td class="act">${s.status === 'locked' ? `<button class="btn green sm" data-unlock="${u}">ปลดล็อก</button>` : ''}${s.status === 'doing' || s.status === 'locked' ? `<button class="btn light sm" data-submit="${u}">บังคับส่ง</button>` : ''}<button class="btn light sm ex-reset" data-reset="${u}" title="ลบการเข้าสอบของคนนี้ทั้งหมด ให้เข้าห้องสอบใหม่ได้">↺ ล้างสิทธิ์</button></td>
    </tr>`;
  }).join('');
}
$('#pRows').onclick = async (e) => {
  const u1 = e.target.closest('[data-unlock]')?.dataset.unlock, u2 = e.target.closest('[data-submit]')?.dataset.submit, u3 = e.target.closest('[data-reset]')?.dataset.reset;
  if (u3) {
    const s = students[u3]; if (!s) return;
    if (!confirm(`ล้างสิทธิ์ของ ${s.name} (${s.sid})?\n\nคำตอบ คะแนน จำนวนครั้งที่ออกนอกจอ และข้อที่ถูกตัดสิทธิ์ของคนนี้จะถูกลบทั้งหมด (กู้คืนไม่ได้)\nนักเรียนจะเข้าห้องสอบและเริ่มทำใหม่ได้ตั้งแต่ต้น — ห้องสอบต้องยังเปิดอยู่`)) return;
    try {
      await DB.update(`quiz/exams/${pin}`, { [`students/${u3}`]: null, [`ans/${u3}`]: null, [`results/${u3}`]: null });
      if (exams[pin]?.voids?.[u3]) { delete exams[pin].voids[u3]; Promise.resolve(DB.remove(`quiz/banks/${me}/exams/${pin}/voids/${u3}`)).catch(() => {}); }
      delete seenLeaves[u3]; delete seenStatus[u3]; delete seenSnaps[u3];
      log(`↺ ล้างสิทธิ์ <b>${nameOf(s)}</b> — เข้าห้องสอบใหม่ได้`, 'ok');
    } catch (err) { console.error(err); toast('ล้างสิทธิ์ไม่สำเร็จ ลองอีกครั้ง'); }
    return;
  }
  if (u1) {
    const s = students[u1]; if (!s) return;
    // ปลดล็อก: ให้ทำต่อได้ แต่ถ้าออกนอกจออีกครั้งจะถูกล็อกทันที
    const extra = Math.max(0, (s.leaves || 0) - (meta.maxLeave || 0));
    await DB.update(`quiz/exams/${pin}/students/${u1}`, { status: 'doing', extra, away: false });
    log(`🔓 ปลดล็อกให้ <b>${nameOf(s)}</b> (ถ้าออกอีกครั้งจะถูกล็อกทันที)`, 'ok'); $('#pAlert').hidden = true;
  }
  if (u2) {
    const s = students[u2]; if (!s || !confirm(`บังคับส่งข้อสอบของ ${s.name}?`)) return;
    await DB.update(`quiz/exams/${pin}/students/${u2}`, { status: 'submitted', submittedAt: DB.now(), forced: true });
  }
};

// ตรวจคะแนนคนที่ส่งแล้ว (เฉลยอยู่ที่ครูเท่านั้น) — ผลอ่านได้เฉพาะเจ้าของ
function grade() {
  if (!meta || !key.length) return;
  const pass = passOf(meta, key.length);
  for (const [u, s] of Object.entries(students)) {
    if (s.status !== 'submitted') continue;
    const a = ans[u] || {}, vd = voidsOf(u);
    const marks = key.map((k, i) => (a['q' + i] === k && !vd['q' + i] ? '1' : '0')).join('');
    const score = [...marks].filter((x) => x === '1').length;
    const r = results[u];
    if (!r || r.score !== score || r.marks !== marks || r.total !== key.length || r.pass !== pass)
      DB.set(`quiz/exams/${pin}/results/${u}`, { score, total: key.length, pass, marks, sid: s.sid });
  }
}
// หมดเวลา: ส่งแทนนักเรียนที่ยังไม่ส่ง (กันเครื่องนักเรียนปิดไปก่อน)
function autoSubmit() {
  if (!meta || meta.state !== 'open') return;
  const now = DB.now();
  for (const [u, s] of Object.entries(students)) {
    const dl = deadlineOf(s);
    if ((s.status === 'doing' || s.status === 'locked') && dl && now > dl + 20000 && !s._sent) {
      s._sent = true; DB.update(`quiz/exams/${pin}/students/${u}`, { status: 'submitted', submittedAt: now, timeout: true });
    }
  }
}

$('#setRoom').onclick = () => meta?.state === 'open' && openDlg('room');
$('#addTime').onclick = async () => { if (meta?.state !== 'open') return; await DB.update(`quiz/exams/${pin}/meta`, { duration: (meta.duration || 0) + 5 }); log('⏱ เพิ่มเวลาให้ทุกคน 5 นาที'); };
async function closeRoom() {
  const upd = { 'meta/state': 'closed', 'meta/closedAt': DB.now() };
  for (const [u, s] of Object.entries(students)) if (s.status !== 'submitted') Object.assign(upd, { [`students/${u}/status`]: 'submitted', [`students/${u}/submittedAt`]: DB.now(), [`students/${u}/forced`]: true });
  await DB.update(`quiz/exams/${pin}`, upd);
}
$('#closeBtn').onclick = async () => {
  const left = Object.values(students).filter((s) => s.status !== 'submitted').length;
  if (!confirm(`ปิดห้องสอบ?${left ? ` นักเรียน ${left} คนที่ยังไม่ส่ง จะถูกส่งข้อสอบอัตโนมัติ` : ''}`)) return;
  await closeRoom(); toast('ปิดห้องสอบแล้ว');
};

/* ───────── เฉลย / สอบแก้ตัว / บันทึก ───────── */
$('#pActions').onclick = (e) => {
  if (e.target.closest('#holdBtn')) { autoHold = true; render(); log('⏸ ครูหยุดการประกาศคะแนนอัตโนมัติไว้'); }
  if (e.target.closest('#revealBtn')) openDlg('reveal');
  if (e.target.closest('#retakeBtn')) openDlg('retake');
  if (e.target.closest('#bookBtn')) openDlg('book');
};
function openDlg(kind) {
  const d = $('#exDlg'), body = $('#exDlgBody'); d.showModal();
  const close = () => d.close();
  if (kind === 'reveal') {
    body.innerHTML = `<h3>📢 เฉลยและแจ้งคะแนน</h3>
      <p>นักเรียนทุกคนจะเห็นคะแนนของตัวเอง ผ่าน/ไม่ผ่าน และข้อที่ตอบถูก/ผิด ห้องสอบจะปิดรับคำตอบ</p>
      <label class="ex-chk"><input type="checkbox" id="rvKey"><span>แสดงคำตอบที่ถูกของทุกข้อด้วย<br><small>ถ้าจะเปิดสอบแก้ตัว แนะนำไม่ติ๊ก (คนที่สอบแก้ตัวจะได้ไม่เห็นเฉลยก่อน)</small></span></label>
      <div class="row end"><button class="btn light" data-x>ยกเลิก</button><button class="btn gold" id="rvGo">เฉลยเลย</button></div>`;
    body.querySelector('[data-x]').onclick = close;
    $('#rvGo').onclick = async () => { $('#rvGo').disabled = true; await doReveal($('#rvKey').checked); close(); };
    return;
  }
  if (kind === 'room') {
    const got = Object.keys(results).length, wait = meta.sync && !meta.startedAt;
    body.innerHTML = `<h3>ตั้งค่าห้องสอบนี้</h3><p class="muted">มีผลกับนักเรียนทุกคนในห้องทันที</p>
      <div class="pf-two"><label class="field"><span>เวลาทำ (นาที)</span><input class="input" type="number" id="rmDur" min="1" max="300" value="${meta.duration}">${wait ? '' : '<small class="hint">เริ่มสอบแล้ว ลดเวลาได้แต่นักเรียนจะเหลือเวลาน้อยลงทันที</small>'}</label>
      <label class="field"><span>ออกนอกจอได้ (ครั้ง)</span><input class="input" type="number" id="rmLeave" min="1" max="20" value="${meta.maxLeave}"></label>
      <label class="field"><span>เกณฑ์ผ่าน (%)</span><input class="input" type="number" id="rmPass" min="1" max="100" value="${meta.passPct ?? 50}" ${got ? 'disabled' : ''}>${got ? '<small class="hint">มีคนส่งและตรวจแล้ว เปลี่ยนเกณฑ์ไม่ได้</small>' : ''}</label></div>
      <label class="ex-chk"><input type="checkbox" id="rmShow" ${meta.showScore ? 'checked' : ''}><span>เห็นคะแนนทันทีที่ส่ง</span></label>
      <div class="row end"><button class="btn light" data-x>ยกเลิก</button><button class="btn gold" id="rmGo">บันทึก</button></div>`;
    body.querySelector('[data-x]').onclick = close;
    $('#rmGo').onclick = async () => {
      const c = (id, d, a, b) => Math.min(b, Math.max(a, Math.round(+$(id).value) || d)), up = { duration: c('#rmDur', meta.duration, 1, 300), maxLeave: c('#rmLeave', meta.maxLeave, 1, 20), showScore: $('#rmShow').checked };
      if (!got) up.passPct = c('#rmPass', meta.passPct ?? 50, 1, 100);
      if (!wait && up.duration < meta.duration && !confirm(`ลดเวลาจาก ${meta.duration} เหลือ ${up.duration} นาที คนที่ใช้เวลาเกินแล้วจะถูกส่งข้อสอบทันที ยืนยันไหม`)) return;
      $('#rmGo').disabled = true;
      try { await DB.update(`quiz/exams/${pin}/meta`, up); close(); toast('บันทึกแล้ว'); log('ปรับการตั้งค่าห้องสอบ', 'ok'); } catch (e) { console.error(e); $('#rmGo').disabled = false; toast('บันทึกไม่สำเร็จ ลองใหม่'); }
    };
    return;
  }
  if (kind === 'retake') { retakeDialog(body, close); return; }
  if (kind === 'book') bookDialog(body, close);
}

/* ───────── สอบแก้ตัว (ไม่ผ่าน → ได้ไม่เกินเกณฑ์) + สอบซ่อม (ขาดสอบ → ได้คะแนนจริง) ───────── */
async function retakeDialog(body, close) {
  if (!family) await loadFamily();
  const fails = familyFails();
  body.innerHTML = '<p class="muted">กำลังโหลดรายชื่อห้องจากสมุดคะแนน (เพื่อหาคนที่ขาดสอบ)…</p>';
  let classes = [];
  try { classes = (await bookApi({ action: 'classes' })).classes || []; } catch (e) { classes = []; }
  const took = new Set(Object.keys(family.names));
  const hits = (c) => c.students.filter((s) => took.has(s.code)).length;
  const opts = classes.map((c) => ({ c, n: hits(c) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  let cls = opts[0]?.c || null;
  const draw = () => {
    const absent = cls ? cls.students.filter((s) => s.code && !took.has(s.code)) : [];
    body.innerHTML = `<h3>🔁 เปิดสอบแก้ตัว / สอบซ่อม</h3>
      <p class="muted">ข้อเดิม สุ่มลำดับใหม่ · PIN ใหม่ · เข้าได้เฉพาะคนที่ติ๊กไว้ · บันทึกลงสมุดคะแนนช่องเดิม</p>
      <div class="rt-cols">
        <section><h4>🔁 สอบแก้ตัว <small>(ไม่ผ่าน · ได้ไม่เกิน ${family.pass} คะแนน)</small></h4>
          ${fails.length ? `<label class="rt-all"><input type="checkbox" data-all="retake" checked> เลือกทั้งหมด (${fails.length})</label><ul class="rt-list">${fails.map((f) => `<li><label><input type="checkbox" data-k="retake" value="${esc(f.sid)}" checked> ${esc(f.sid)} ${esc(f.name)} <small>ตอนนี้ ${f.final}</small></label></li>`).join('')}</ul>` : '<p class="hint">ไม่มีคนที่ไม่ผ่าน 🎉</p>'}</section>
        <section><h4>📝 สอบซ่อม <small>(ขาดสอบ · ได้คะแนนตามจริง)</small></h4>
          ${opts.length ? `<select class="input" id="rtCls">${opts.map(({ c, n }) => `<option value="${esc(c.id)}" ${c === cls ? 'selected' : ''}>${esc(c.name)}${c.subject ? ' · ' + esc(c.subject) : ''} (สอบแล้ว ${n} คน)</option>`).join('')}</select>` : '<p class="hint">โหลดรายชื่อห้องจากสมุดคะแนนไม่ได้ — ใส่เลขประจำตัวเองด้านล่าง</p>'}
          ${absent.length ? `<label class="rt-all"><input type="checkbox" data-all="makeup" checked> เลือกทั้งหมด (${absent.length})</label><ul class="rt-list">${absent.map((s) => `<li><label><input type="checkbox" data-k="makeup" value="${esc(s.code)}" checked> ${esc(s.code)} ${esc(s.name)}</label></li>`).join('')}</ul>` : cls ? '<p class="hint">ทุกคนในห้องนี้สอบแล้ว</p>' : ''}
          <label class="field"><span>เพิ่มเลขประจำตัว (สอบซ่อม) คั่นด้วยเว้นวรรคหรือจุลภาค</span><input class="input" id="rtExtra" inputmode="numeric" placeholder="เช่น 51234 51240"></label></section>
      </div>
      <label class="field"><span>เวลาทำ (นาที)</span><input class="input" type="number" id="rtDur" min="1" max="300" value="${family.rootMeta.duration || meta.duration}"></label>
      <div class="row end"><button class="btn light" data-x>ยกเลิก</button><button class="btn gold" id="rtGo">เปิดห้องสอบ</button></div>`;
    body.querySelector('[data-x]').onclick = close;
    $('#rtCls') && ($('#rtCls').onchange = (e) => { cls = classes.find((c) => c.id === e.target.value); draw(); });
    body.onchange = (e) => { const a = e.target.dataset.all; if (a) body.querySelectorAll(`[data-k="${a}"]`).forEach((c) => (c.checked = e.target.checked)); };
    $('#rtGo').onclick = async () => {
      const allow = {};
      body.querySelectorAll('[data-k="makeup"]:checked').forEach((c) => (allow[c.value] = 'makeup'));
      $('#rtExtra').value.split(/[\s,]+/).filter((x) => /^\d{1,10}$/.test(x) && !took.has(x)).forEach((x) => (allow[x] = 'makeup'));
      body.querySelectorAll('[data-k="retake"]:checked').forEach((c) => (allow[c.value] = 'retake'));
      const n = Object.keys(allow).length;
      if (!n) return toast('ยังไม่ได้เลือกนักเรียน');
      $('#rtGo').disabled = true;
      try {
        const p = await openRetakeRoom(family.root, allow, +$('#rtDur').value || meta.duration);
        close(); toast(`เปิดห้องสอบรอบ ${exams[p].round} แล้ว (${n} คน) — PIN ใหม่ ${p}`, 5000); openProctor(p);
      } catch (err) { console.error(err); toast('เปิดห้องสอบไม่สำเร็จ'); $('#rtGo').disabled = false; }
    };
  };
  draw();
}

async function doReveal(showKey, auto = false) {
  if (revealing || meta?.revealed) return; revealing = true;
  try {
    grade(); await closeRoom();
    if (showKey) await DB.set(`quiz/exams/${pin}/reveal`, { key });
    await DB.update(`quiz/exams/${pin}/meta`, { revealed: true, revealedAt: DB.now(), ...(auto ? { autoRevealed: true } : {}) });
    log(auto ? '📢 ส่งครบแล้ว — ประกาศคะแนนให้นักเรียนอัตโนมัติ' : '📢 เฉลยและแจ้งคะแนนแล้ว', 'ok'); sfx.correct(); loadFamily();
  } catch (err) { console.error(err); toast('ประกาศคะแนนไม่สำเร็จ ลองกดอีกครั้ง'); }
  revealing = false;
}
// ส่งครบทุกคน (หรือหมดเวลา → ระบบส่งแทนครบ) และตรวจคะแนนครบแล้ว → นับถอยหลังแล้วประกาศคะแนนเอง
function autoReveal() {
  if (!meta || meta.revealed) { autoAt = 0; return; }
  const graded = Object.entries(students).every(([u, s]) => s.status !== 'submitted' || results[u]);
  if (!allDone() || !graded) { autoAt = 0; autoHold = false; return; }
  if (!autoAt) { autoAt = Date.now() + AUTO_MS; return; }
  if (!autoHold && Date.now() >= autoAt) doReveal(false, true);
}

// รวมผลทั้งชุด (สอบจริง + สอบแก้ตัวทุกรอบ) → คะแนนสุดท้ายต่อเลขประจำตัว
async function loadFamily() {
  // เปิดจากรายการห้อง: ข้อมูลห้องอาจยังโหลดไม่เสร็จ → รอสักครู่
  for (let i = 0; !meta && i < 50; i++) await new Promise((r) => setTimeout(r, 200));
  if (!meta) return;
  const root = rootOf(pin, meta);
  const pins = [root, ...Object.keys(exams).filter((p) => exams[p].retakeOf === root).sort((a, b) => (exams[a].round || 0) - (exams[b].round || 0))];
  const data = await Promise.all(pins.map(async (p) => ({ p, meta: await DB.get(`quiz/exams/${p}/meta`), st: (await DB.get(`quiz/exams/${p}/students`)) || {}, res: (await DB.get(`quiz/exams/${p}/results`)) || {}, allow: (await DB.get(`quiz/exams/${p}/allow`)) || {} })));
  const rootMeta = data[0].meta || meta, total = rootMeta.n, pass = passOf(rootMeta, total);
  const final = {}, names = {}, base = {}, makeup = new Set();
  data.forEach(({ meta: m, st, res, allow }, i) => {
    for (const [u, s] of Object.entries(st)) {
      const r = res[u]; names[s.sid] = s.name; if (!r) continue;
      const got = i === 0 || allow[s.sid] === 'makeup' ? r.score : Math.min(r.score, pass);   // สอบแก้ตัว: ได้ไม่เกินเกณฑ์ผ่าน · สอบซ่อม: ได้ตามจริง
      if (allow[s.sid] === 'makeup') makeup.add(s.sid);
      if (i === 0) base[s.sid] = r.score;
      final[s.sid] = Math.max(final[s.sid] ?? 0, got);
    }
  });
  family = { root, pins, rootMeta, total, pass, final, names, base, makeup, rounds: data.filter((d) => d.meta?.round).length };
  render();
}
const familyFails = () => (family ? Object.entries(family.final).filter(([, v]) => v < family.pass).map(([sid, v]) => ({ sid, name: family.names[sid], final: v })) : []);

// จำว่าชุดสอบนี้บันทึกลงสมุดคะแนนแล้ว (เก็บในคลังของครู) — หน้า “ห้องสอบ” จะเตือนชุดที่ยังไม่บันทึก
async function setBooked(root, v) {
  try { await DB.set(`quiz/banks/${me}/exams/${root}/booked`, v); } catch (e) { toast('บันทึกสถานะไม่สำเร็จ ลองใหม่อีกครั้ง'); return; }
  if (exams[root]) { if (v) exams[root].booked = v; else delete exams[root].booked; }
  if (roomsData?.[root]) roomsData[root].rec = exams[root];
  drawRooms(); if (exTab === 'ov' && bookClasses) renderOverview();
}
async function bookApi(body) {
  const tok = DB.mode === 'firebase' ? await DB.user().getIdToken() : 'local-test';
  const r = await fetch(SCOREBOOK_API, { method: 'POST', body: JSON.stringify({ ...body, idToken: tok }) });
  let j; try { j = await r.json(); } catch { throw { error: 'bad_response' }; }
  if (!j.ok) throw j;
  return j;
}
async function bookDialog(body, close) {
  body.innerHTML = '<p class="muted">กำลังโหลดผลสอบ…</p>';
  if (!family) await loadFamily();
  if (!family) { body.innerHTML = '<p class="ex-warn-line">โหลดผลสอบไม่สำเร็จ ลองใหม่อีกครั้ง</p><div class="row end"><button class="btn light" data-x>ปิด</button></div>'; body.querySelector('[data-x]').onclick = close; return; }
  const entries = Object.entries(family.final).map(([sid, score]) => ({ sid, score, name: family.names[sid] }))
    .sort((a, b) => a.sid.localeCompare(b.sid, 'th', { numeric: true }));
  body.innerHTML = '<p class="muted">กำลังโหลดรายชื่อห้องจากสมุดคะแนน…</p>';
  let classes;
  try { classes = (await bookApi({ action: 'classes' })).classes || []; }
  catch (e) { body.innerHTML = `<p class="ex-warn-line">โหลดสมุดคะแนนไม่ได้ ${e?.error === 'auth' ? '— ต้องล็อกอินด้วยอีเมลครู' : '— ตรวจอินเทอร์เน็ตแล้วลองใหม่'}</p><div class="row end"><button class="btn light" data-x>ปิด</button></div>`; body.querySelector('[data-x]').onclick = close; return; }
  const hits = (c) => { const set = new Set(c.students.map((s) => s.code)); return entries.filter((r) => set.has(r.sid)).length; };
  const opts = classes.map((c) => ({ c, n: hits(c) })).sort((a, b) => b.n - a.n);
  let cls = opts[0]?.c;
  const draw = () => {
    const byCode = new Map((cls?.students || []).map((s) => [s.code, s.name]));
    body.innerHTML = `<h3>📒 บันทึกลงสมุดคะแนน</h3>
      <p class="muted">สร้างช่องคะแนนใหม่ 1 ช่อง (บันทึกซ้ำจะอัปเดตช่องเดิม) · คะแนนสุดท้ายรวมสอบแก้ตัวแล้ว</p>
      <label class="field"><span>ห้อง (จับคู่ด้วยเลขประจำตัว)</span><select class="input" id="bkCls">${opts.map(({ c, n }) => `<option value="${esc(c.id)}" ${c === cls ? 'selected' : ''}>${esc(c.name)}${c.subject ? ' · ' + esc(c.subject) : ''} — ตรง ${n}/${entries.length} คน</option>`).join('')}</select></label>
      <div class="ex-grid2"><label class="field"><span>ชื่อช่องคะแนน</span><input class="input" id="bkName" maxlength="80" value="${esc(K.name + ' เรื่อง ' + family.rootMeta.title)}"></label>
      <label class="field"><span>ประเภท</span><select class="input" id="bkCat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}"${k === K.cat ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
      <div class="ex-tbl-wrap"><table class="ex-tbl"><thead><tr><th>เลขประจำตัว</th><th>ชื่อในข้อสอบ</th><th>ในสมุดคะแนน</th><th>คะแนน (เต็ม ${family.total})</th></tr></thead><tbody>
      ${entries.map((r) => { const nm = byCode.get(r.sid); return `<tr class="${nm ? '' : 'r-locked'}"><td>${esc(r.sid)}</td><td>${esc(r.name)}</td><td>${nm ? esc(nm) : '<b>ไม่พบเลขนี้ในห้อง</b>'}</td><td><b>${r.score}</b>${family.base[r.sid] != null && family.base[r.sid] !== r.score ? ` <small>(เดิม ${family.base[r.sid]} · แก้ตัวแล้ว)</small>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="row end" style="margin-top:12px"><button class="btn light" data-x>ยกเลิก</button><button class="btn green" id="bkGo">💾 บันทึกลงสมุดคะแนน</button></div>`;
    body.querySelector('[data-x]').onclick = close;
    $('#bkCls').onchange = (e) => { cls = classes.find((c) => c.id === e.target.value); draw(); };
    $('#bkGo').onclick = async () => {
      const b = $('#bkGo'); b.disabled = true; b.textContent = 'กำลังบันทึก…';
      try {
        const j = await bookApi({ action: 'setexam', classId: cls.id, ext: 'exam-' + family.root, name: $('#bkName').value.trim() || K.name, max: family.total, cat: $('#bkCat').value,
          entries: entries.filter((r) => byCode.has(r.sid)).map((r) => ({ code: r.sid, score: r.score })) });
        body.innerHTML = `<div class="ex-done-dlg"><div class="ex-big">✅</div><h3>บันทึกช่อง “${esc(j.task)}” ลง “${esc(j.cls)}” แล้ว</h3>
          <p>${j.set.length} คน${j.missing.length ? ` · ไม่พบเลข ${j.missing.map(esc).join(', ')}` : ''}</p><p class="muted">เปิดสมุดคะแนน ช่องใหม่จะเข้ามาเอง (หรือกด 🔄 ซิงก์)</p>
          <div class="row end"><button class="btn gold" data-x>ปิด</button></div></div>`;
        body.querySelector('[data-x]').onclick = close; sfx.correct();
        setBooked(family.root, { at: Date.now(), cls: j.cls, n: j.set.length }); log(`📒 บันทึกคะแนนลงสมุดคะแนน “${esc(j.cls)}” แล้ว`, 'ok');
      } catch (e) { b.disabled = false; b.textContent = '💾 บันทึกลงสมุดคะแนน'; toast(e?.error === 'auth' ? 'ต้องล็อกอินด้วยอีเมลครูก่อน' : e?.error === 'action' ? 'สมุดคะแนนยังไม่รองรับ — ต้องอัปเดต Apps Script' : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    };
  };
  draw();
}

$('#backBtn').onclick = async () => { stop(); roomsData = null; ovData = null; sessionStorage.removeItem('gc_exam_pin'); await loadSetup(); show('setup'); };
$('#csvBtn').onclick = () => {
  const pass = passOf(meta, meta.n);
  const head = ['เลขประจำตัว', 'ชื่อ', 'สถานะ', 'ตอบแล้ว', 'คะแนน', 'เต็ม', 'ผล', ...(family?.rounds ? ['คะแนนสุดท้าย (รวมแก้ตัว)'] : []), 'ออกนอกจอ (ครั้ง)', 'ถูกล็อก', 'หมายเหตุ'];
  const list = Object.entries(students).sort((a, b) => String(a[1].sid).localeCompare(String(b[1].sid), 'th', { numeric: true }));
  const out = [head, ...list.map(([u, s]) => [s.sid, s.name, (STAT[s.status] || [''])[0].replace(/^\S+\s/, ''), answered(u), results[u]?.score ?? '', results[u]?.total ?? meta.n,
    results[u] ? (results[u].score >= pass ? 'ผ่าน' : 'ไม่ผ่าน') : '', ...(family?.rounds ? [family.final[s.sid] ?? ''] : []),
    s.leaves || 0, s.extra || s.status === 'locked' ? 'เคยถูกล็อก' : '', s.timeout ? 'หมดเวลา' : s.forced ? 'ครูส่งแทน' : ''])];
  const csv = '﻿' + out.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `สอบ-${meta.title}${meta.round ? '-แก้ตัว' + meta.round : ''}-${pin}.csv`; a.click();
};

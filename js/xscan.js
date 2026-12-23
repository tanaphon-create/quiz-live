// ตรวจ "กระดาษคำตอบแบบกากบาท" (แบบซื้อจากร้าน 60 ข้อ ไม่มี QR/เลขประจำตัวให้ฝน)
// หน้าแรก: สร้างการตรวจจากรายชื่อในสมุดคะแนน (เลือกรายวิชา → ห้อง) · หน้าตรวจ: ชั้น + เลขที่ → ถ่ายรูป → ตรวจ/แตะแก้ → บันทึก
// ผลอยู่ที่เดียวกับข้อสอบกระดาษ (quiz/banks/{uid}/papers/{pid}/results/{sid}) → ใช้ปุ่ม "บันทึกลงสมุดคะแนน" เดิมในหน้าสอบนอกตารางได้
import { connect, isTeacher } from './db.js';
import { $, esc, show, toast } from './ui.js';
import { SCOREBOOK_API } from './config.js';
import { readXSheet, combineReads, cellQuad, XROWS, XCH, XMAX } from './xmark.js?v=20261223b';

import { KINDS, kindOf, kindFor, link } from './exam-kind.js?v=20261223b';
import { sendToBook } from './to-book.js?v=20261223b';

const TH = ['ก', 'ข', 'ค', 'ง', 'จ'], PASS_AT = 10, NOSUB = 'ไม่ระบุวิชา';
const qs = new URLSearchParams(location.search);
let PID = qs.get('p') || '';
let DB, me = '', book = null, papers = {}, paper = null, results = {}, groups = [], cls = '', sel = '', cur = null, offs = [];

/* ───── เข้าสู่ระบบ ───── */
const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); d.connected?.(netState); return d; })
  .catch((e) => { console.error(e); document.documentElement.classList.remove('gc-wait'); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });
async function onUser(u) {
  document.documentElement.classList.remove('gc-wait');
  if (u && isTeacher(u)) { if (me === u.uid) return; me = u.uid; flushPending(); return PID ? openPaper(PID) : home(); }
  me = ''; show('login');
  const wrong = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrong ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์` : '';
  $('#loginBtn').hidden = !!wrong; $('#switchBtn').hidden = !wrong;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

/* ───── ความเสถียร: สถานะเน็ต · คิวบันทึกในเครื่อง · เตือนก่อนปิดหน้า ───── */
let online = true;
function netState(on) {
  online = on && navigator.onLine !== false;
  for (const id of ['#xsNet', '#xsNet2']) { const n = $(id); if (!n) continue; const q = pendingCount(); n.hidden = online && !q; n.textContent = !online ? `📴 ออฟไลน์ — ตรวจต่อได้ คะแนนเก็บไว้ในเครื่อง${q ? ` (${q} รายการ)` : ''} แล้วจะส่งให้เองเมื่อมีเน็ต` : q ? `⏳ กำลังส่งคะแนนที่ค้าง ${q} รายการ…` : ''; }
  if (online) flushPending();
}
addEventListener('online', () => netState(true)); addEventListener('offline', () => netState(false));
const PKEY = () => `xscan.pending.${me}`;
const readQ = () => { try { return JSON.parse(localStorage.getItem(PKEY()) || '{}'); } catch { return {}; } };
const writeQ = (q) => { try { localStorage.setItem(PKEY(), JSON.stringify(q)); } catch (e) { console.warn('queue', e); } };
const pendingCount = () => (me ? Object.keys(readQ()).length : 0);
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const qKey = (path, kind) => (kind === 'update' ? `${path}#${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` : path);
// เขียนแบบมีคิว: เก็บลงเครื่องก่อน → ส่ง → สำเร็จค่อยลบออกจากคิว (ปิดหน้า/เน็ตหลุดกลางทางก็ไม่หาย)
async function safeWrite(path, val, kind = 'set') {
  const k = qKey(path, kind), q = readQ(), at = Date.now(); q[k] = { p: path, v: val, k: kind, at }; writeQ(q);
  try { await withTimeout(kind === 'update' ? DB.update(path, val) : DB.set(path, val), 9000); const q2 = readQ(); if (q2[k]?.at === at) { delete q2[k]; writeQ(q2); } netState(online); return true; }
  catch (e) { console.warn('write queued', path, e); netState(false); return false; }
}
let flushing = false;
async function flushPending() {
  if (flushing || !me || !DB) return; const q = readQ(), ks = Object.keys(q); if (!ks.length) return;
  flushing = true;
  try { for (const k of ks.sort((a, b) => q[a].at - q[b].at)) { const it = q[k], p = it.p || k; try { await withTimeout(it.k === 'update' ? DB.update(p, it.v) : DB.set(p, it.v), 9000); const q2 = readQ(); if (q2[k]?.at === it.at) { delete q2[k]; writeQ(q2); } } catch { break; } } }
  finally { flushing = false; const n = pendingCount(); for (const id of ['#xsNet', '#xsNet2']) { const el = $(id); if (el && online && !n) el.hidden = true; } }
}
addEventListener('beforeunload', (e) => { if ((cur && !cur.saved) || pendingCount()) { e.preventDefault(); e.returnValue = ''; } });

/* ───── รายชื่อจากสมุดคะแนน (มีสำเนาในเครื่องไว้ใช้ตอนเน็ตไม่ดี) ───── */
async function bookApi(body) {
  const tok = DB.mode === 'firebase' ? await DB.user().getIdToken() : 'local-test';
  const r = await withTimeout(fetch(SCOREBOOK_API, { method: 'POST', body: JSON.stringify({ ...body, idToken: tok }) }), 20000);
  const j = await r.json(); if (!j.ok) throw j; return j;
}
// มีสำเนาในเครื่อง → ใช้ทันที แล้วดึงของใหม่เบื้องหลัง (เน็ตช้าก็เริ่มตรวจได้เลย) · ไม่มีสำเนา → รอดึง
let bookReq = null;
function fetchBook() {
  const CK = `xscan.classes.${me}`;
  return (bookReq ||= bookApi({ action: 'classes' }).then((j) => { const c = j.classes || []; try { localStorage.setItem(CK, JSON.stringify({ at: Date.now(), c })); } catch {} return c; })
    .catch((e) => { console.warn('classes', e); return null; }).finally(() => { bookReq = null; }));
}
async function loadBook(onFresh) {
  if (book && !book.cachedAt) return book;
  if (!book) { try { const c = JSON.parse(localStorage.getItem(`xscan.classes.${me}`) || 'null'); if (c?.c?.length) { book = c.c; book.cachedAt = c.at; } } catch {} }
  if (book) { fetchBook().then((c) => { if (c?.length) { book = c; onFresh?.(); } }); return book; }
  const c = await fetchBook(); if (c) book = c;
  return book;
}
const subjOf = (c) => String(c.subject || '').trim() || NOSUB;
const clsSort = (a, b) => String(a.name).localeCompare(String(b.name), 'th', { numeric: true });
const sidOf = (s) => String(s.code || '').replace(/\D/g, '');

/* ───── เฉลย: ช่องพิมพ์ + ปุ่มกดรายข้อ (ใช้ทั้งตอนสร้างและตอนแก้) ───── */
const parseKey = (t, n) => { const out = []; for (const ch of String(t)) { const i = TH.indexOf(ch); if (i >= 0) out.push(i); else if (/[1-5]/.test(ch)) out.push(+ch - 1); else if (ch === '-' || ch === '_' || ch === '?') out.push(-1); if (out.length >= n) break; } while (out.length < n) out.push(-1); return out; };
const keyTxt = (k) => k.map((v) => (v >= 0 ? TH[v] : '-')).join('');
function keyEditor(inp, grid, cnt, getN, key) {
  const st = { key: key.slice() };
  const draw = () => {
    const n = getN(); st.key = st.key.slice(0, n); while (st.key.length < n) st.key.push(-1);
    grid.innerHTML = st.key.map((k, i) => `<div class="xs-kq${k < 0 ? ' miss' : ''}"><i>${i + 1}</i>${TH.map((t, c) => `<button type="button" data-kq="${i}" data-kc="${c}" class="${k === c ? 'on' : ''}">${t}</button>`).join('')}</div>`).join('');
    cnt.textContent = `ใส่แล้ว ${st.key.filter((k) => k >= 0).length}/${n} ข้อ`;
  };
  inp.value = keyTxt(st.key).replace(/-+$/, '');
  inp.oninput = () => { st.key = parseKey(inp.value, getN()); draw(); };
  grid.onclick = (e) => { const b = e.target.closest('[data-kq]'); if (!b) return; const i = +b.dataset.kq, c = +b.dataset.kc; st.key[i] = st.key[i] === c ? -1 : c; inp.value = keyTxt(st.key).replace(/-+$/, ''); draw(); };
  st.draw = draw; draw(); return st;
}

/* ───── หน้าแรก ───── */
let ked = null;
async function home() {
  stopCam();
  PID = ''; paper = null; offs.forEach((f) => f()); offs = [];
  history.replaceState(null, '', link(location.pathname + (KINDS[qs.get('kind')] ? '?kind=' + qs.get('kind') : '')));
  if (KINDS[qs.get('kind')] && qs.get('kind') !== 'quiz' && !$('#nTitle').value) $('#nTitle').value = KINDS[qs.get('kind')].name;
  show('home'); netState(online);
  ked = keyEditor($('#nKey'), $('#nKgrid'), $('#nKeyN'), () => nVal(), []);
  $('#nN').oninput = () => ked.draw();
  const [ps] = await Promise.all([DB.get(`quiz/banks/${me}/papers`).catch(() => null), loadBook(() => { if (!PID) drawNew(); })]);
  papers = ps || {}; drawList(); drawNew();
}
const nVal = () => Math.max(1, Math.min(XMAX, Math.round(+$('#nN').value || 1)));
function drawNew() {
  const b = book || [];
  if (!b.length) { $('#xsSrc').innerHTML = '⚠️ โหลดรายชื่อจากสมุดคะแนนไม่ได้ <button type="button" class="btn light sm" id="nRetry">ลองใหม่</button>'; $('#nRetry').onclick = async () => { book = null; $('#xsSrc').textContent = 'กำลังโหลด…'; await loadBook(); drawNew(); }; $('#nCreate').disabled = true; $('#nSubj').innerHTML = ''; $('#nCls').innerHTML = ''; return; }
  const subs = [...new Set(b.map(subjOf))].sort((x, y) => (x === NOSUB) - (y === NOSUB) || x.localeCompare(y, 'th', { numeric: true }));
  $('#xsSrc').innerHTML = `👥 รายชื่อจากสมุดคะแนน ${b.length} ห้อง${b.cachedAt ? ` <small>(สำเนาในเครื่อง ${new Date(b.cachedAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })} — เน็ตไม่ดี)</small>` : ''}`;
  const keep = $('#nSubj').value;
  $('#nSubj').innerHTML = subs.map((s) => `<option value="${esc(s)}">${esc(s)} (${b.filter((c) => subjOf(c) === s).length} ห้อง)</option>`).join('');
  if (subs.includes(keep)) $('#nSubj').value = keep;
  $('#nSubj').onchange = drawCls; drawCls();
}
function drawCls() {
  const s = $('#nSubj').value, list = (book || []).filter((c) => subjOf(c) === s).sort(clsSort);
  $('#nCls').innerHTML = list.map((c) => `<label class="xs-chip"><input type="checkbox" data-cls="${esc(c.id)}" checked><span>${esc(c.name)} <small>${(c.students || []).length}</small></span></label>`).join('');
  $('#nCls').onchange = clsCount; clsCount();
}
function clsCount() {
  const ids = [...document.querySelectorAll('#nCls [data-cls]:checked')].map((i) => i.dataset.cls), n = (book || []).filter((c) => ids.includes(c.id)).reduce((t, c) => t + (c.students || []).length, 0);
  $('#nClsN').textContent = ids.length ? `· ${ids.length} ห้อง ${n} คน` : '· ⚠ ยังไม่ได้เลือก'; $('#nCreate').disabled = !ids.length;
}
$('#xsNew').onsubmit = async (e) => {
  e.preventDefault();
  const ids = [...document.querySelectorAll('#nCls [data-cls]:checked')].map((i) => i.dataset.cls); if (!ids.length) return toast('เลือกห้องอย่างน้อย 1 ห้อง');
  const n = nVal(), key = ked.key.slice(0, n), miss = key.filter((k) => k < 0).length, subj = $('#nSubj').value;
  if (miss && !confirm(`ยังไม่ได้ใส่เฉลย ${miss} ข้อ\nสร้างไปก่อนได้ แล้วกด “🔑 เฉลย” ในหน้าตรวจภายหลัง`)) return;
  const roster = {}, rosterCls = {}, classes = {}, picked = (book || []).filter((c) => ids.includes(c.id)).sort(clsSort);
  for (const c of picked) { classes[c.id] = String(c.name || '').slice(0, 40); for (const s of c.students || []) { const k = sidOf(s); if (k) { roster[k] = String(s.name || '').slice(0, 60); rosterCls[k] = c.id; } } }
  const d = new Date(), m = d.getMonth(), be = d.getFullYear() + 543, ay = m < 4 ? { year: String(be - 1), term: '2' } : m < 10 ? { year: String(be), term: '1' } : { year: String(be), term: '2' };
  const sm = /^([ก-ฮA-Za-z]{1,2}\s?\d{4,5})\s+(.+)$/.exec(subj === NOSUB ? '' : subj);
  const title = $('#nTitle').value.trim() || `สอบ ${n} ข้อ`;
  const rec = { title, kind: kindFor(title, KINDS[qs.get('kind')] ? qs.get('kind') : ''), subject: sm ? sm[2] : subj === NOSUB ? '' : subj, subjCode: sm ? sm[1] : '', pts: $('#nPts').value === '0.5' ? 0.5 : 1, term: ay.term, year: ay.year,
    sheetOnly: true, xsheet: true, sheetV: 3, idLen: 5, classId: '', className: picked.map((c) => c.name).join(', '), clsSel: picked.map((c) => c.id), roster, rosterCls, classes, n, key, nch: Array(n).fill(5), createdAt: Date.now() };
  const pid = 'p' + Date.now().toString(36), btn = $('#nCreate'); btn.disabled = true; btn.textContent = 'กำลังสร้าง…';
  const ok = await safeWrite(`quiz/banks/${me}/papers/${pid}`, rec);
  btn.textContent = '＋ สร้างแล้วเริ่มตรวจ'; btn.disabled = false;
  if (!ok) toast('ยังส่งไม่ถึงเซิร์ฟเวอร์ — เก็บไว้ในเครื่องแล้ว จะส่งให้เมื่อมีเน็ต', 4000);
  papers[pid] = rec; $('#nTitle').value = ''; $('#nKey').value = ''; openPaper(pid, rec);
};
function drawList() {
  const list = Object.entries(papers).filter(([, p]) => p && (p.xsheet || ((p.n || 0) <= XMAX && (p.nch || []).length && (p.nch || []).every((c) => c === 5)))).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  $('#xsList').innerHTML = list.length ? list.map(([pid, p]) => { const tot = Object.keys(p.roster || {}).length, done = Object.keys(p.results || {}).length; return `<button type="button" class="xs-item" data-pid="${esc(pid)}"><span><b>${esc(p.title)}</b><small>${KINDS[kindOf(p)].short} · ${esc([p.subjCode, p.subject].filter(Boolean).join(' ') || 'ไม่ระบุวิชา')} · ${esc(p.className || '')}</small></span><em>${done}/${tot}<small>${p.n} ข้อ</small></em></button>`; }).join('')
    : '<p class="xs-hint">ยังไม่มี — สร้างการตรวจใหม่ด้านบน</p>';
  $('#xsList').onclick = (e) => { const b = e.target.closest('[data-pid]'); if (b) openPaper(b.dataset.pid); };
}
$('#xsBack').onclick = (e) => { e.preventDefault(); if (cur && !cur.saved && !confirm('ผลตรวจล่าสุดยังไม่ได้บันทึก — ออกเลยไหม?')) return; cur = null; home(); };

$('#xsBook').onclick = () => { if (paper) sendToBook({ pid: PID, p: paper, results, bookApi, onSent: (b) => safeWrite(`quiz/banks/${me}/papers/${PID}/booked`, b) }); };

/* ───── หน้าตรวจ ───── */
const PTS = () => (+paper.pts === 0.5 ? 0.5 : 1);
const fmtS = (v) => (Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1));
const NQ = () => Math.min(paper.n, XMAX);
const gradeWith = (key, ans) => key.reduce((a, k, i) => a + (i < ans.length && k >= 0 && ans[i] === k ? 1 : 0), 0) * PTS();
const grade = (ans) => gradeWith(paper.key || [], ans);
const total = () => paper.n * PTS();
const stu = (sid) => { for (const g of groups) { const s = g.list.find((x) => x.sid === sid); if (s) return { ...s, cls: g.id }; } return null; };

async function openPaper(pid, rec) {
  PID = pid; cur = null; sel = ''; offs.forEach((f) => f()); offs = [];
  history.replaceState(null, '', `${location.pathname}?p=${encodeURIComponent(pid)}${qs.has('local') ? '&local=1' : ''}`);
  show('scan'); netState(online); $('#xsRes').hidden = true;
  paper = rec || (await DB.get(`quiz/banks/${me}/papers/${pid}`).catch(() => null)) || papers[pid] || null;
  if (!paper) { $('#xsTitle').textContent = 'ไม่พบการตรวจนี้'; $('#xsSub').textContent = 'กด ‹ เพื่อกลับไปสร้างใหม่'; $('#xsPick').hidden = $('#xsShot').hidden = true; return; }
  $('#xsPick').hidden = $('#xsShot').hidden = false;
  if (!paper.key) paper.key = Array(paper.n).fill(-1);
  results = { ...(paper.results || {}), ...localResults() };
  $('#xsTitle').textContent = paper.title;
  drawSub();
  await loadBook(() => { if (PID === pid) { buildGroups(); drawPick(); } }); buildGroups(); autoSel(); drawPick(); setMode(MODE);
  const base = `quiz/banks/${me}/papers/${PID}`;
  const o1 = DB.on(`${base}/results`, (v) => { results = { ...(v || {}), ...localResults() }; drawPick(); });
  const o2 = DB.on(`${base}/key`, (k) => { if (k) { paper.key = k; drawSub(); if (cur) drawRes(); } });
  offs = [o1, o2].filter((f) => typeof f === 'function');
}
function drawSub() {
  const miss = (paper.key || []).slice(0, paper.n).filter((k) => k < 0).length;
  $('#xsSub').textContent = `${[paper.subjCode, paper.subject].filter(Boolean).join(' ') || paper.className} · ${paper.n} ข้อ${miss ? ` · ⚠ ยังไม่มีเฉลย ${miss} ข้อ` : ''}${paper.n > XMAX ? ` (กระดาษนี้มี ${XMAX} ข้อ)` : ''}`;
  $('#xsKeyBtn').classList.toggle('warn', miss > 0);
}
// ผลที่บันทึกไว้ในเครื่องแต่ยังส่งไม่ถึง → ให้เห็นเป็น "ตรวจแล้ว" ด้วย
function localResults() { const q = readQ(), out = {}, pre = `quiz/banks/${me}/papers/${PID}/results/`; for (const k in q) { const p = q[k].p || k; if (p.startsWith(pre) && q[k].k === 'set') out[p.slice(pre.length)] = { ...q[k].v, pending: true }; } return out; }

/* รายชื่อแยกห้อง เรียงตามเลขที่ = ลำดับในสมุดคะแนน (ดึงสดทุกครั้ง นักเรียนที่เพิ่มทีหลังก็มี) */
function buildGroups() {
  const roster = paper.roster || {}, byCls = {};
  for (const sid of Object.keys(roster)) { const c = paper.rosterCls?.[sid] ?? (paper.classId || '_'); (byCls[c] ||= []).push(sid); }
  const ids = [...new Set([...(paper.clsSel || []), ...Object.keys(byCls)])];
  groups = ids.map((c) => {
    const bc = (book || []).find((k) => k.id === c);
    const name = bc?.name || paper.classes?.[c] || paper.className || 'ห้อง';
    let list;
    if (bc) {
      list = (bc.students || []).map((s, i) => ({ sid: sidOf(s), no: i + 1, name: s.name })).filter((s) => s.sid);
      for (const sid of byCls[c] || []) if (!list.some((s) => s.sid === sid)) list.push({ sid, no: '–', name: roster[sid], gone: true });
    } else list = (byCls[c] || []).sort().map((sid, i) => ({ sid, no: i + 1, name: roster[sid], guess: true }));
    return { id: c, name, list };
  }).filter((g) => g.list.length).sort(clsSort);
  if (!groups.some((g) => g.id === cls)) cls = groups[0]?.id || '';
  $('#xsCls').innerHTML = groups.map((g) => `<option value="${esc(g.id)}">${esc(g.name)} (${g.list.filter((s) => !s.gone).length} คน)</option>`).join('');
  $('#xsCls').value = cls;
  $('#xsCls').onchange = (e) => { if (!leaveCur()) { e.target.value = cls; return; } cls = e.target.value; sel = ''; cur = null; $('#xsRes').hidden = true; setPhase('ready'); autoSel(); drawPick(); };
}
const leaveCur = () => { if (cur && !cur.saved && !confirm('ผลตรวจที่ค้างอยู่ยังไม่ได้บันทึก — ทิ้งไปเลยไหม?')) return false; if (cur && !cur.saved) { cur = null; $('#xsRes').hidden = true; } return true; };

function drawPick() {
  const g = groups.find((x) => x.id === cls); if (!g) { $('#xsNums').innerHTML = '<p class="xs-hint">ไม่มีรายชื่อ — ตรวจสมุดคะแนน</p>'; return; }
  const all = groups.flatMap((x) => x.list.filter((s) => !s.gone)), done = all.filter((s) => results[s.sid]).length;
  $('#xsCount').textContent = `✅ ${done}/${all.length}`;
  $('#xsNums').innerHTML = g.list.map((s) => { const r = results[s.sid]; return `<button type="button" role="listitem" class="xs-n${r ? ((+r.score || 0) >= PASS_AT ? ' done pass' : ' done fail') : ''}${r?.pending ? ' pend' : ''}${sel === s.sid ? ' on' : ''}" data-sid="${esc(s.sid)}" title="${esc(s.name)}"><b>${esc(s.no)}</b>${r ? `<small>${fmtS(+r.score || 0)}${r.pending ? '⏳' : ''}</small>` : ''}</button>`; }).join('');
  const s = sel && stu(sel), r = sel && results[sel];
  $('#xsWho').innerHTML = s ? `<b>เลขที่ ${esc(s.no)} · ${esc(s.name)}</b><small>${esc(s.sid)}${r ? ` · ตรวจแล้ว ${fmtS(+r.score || 0)} คะแนน (ถ่ายใหม่ = แทนที่)` : ''}</small>`
    : `เลือกเลขที่ของนักเรียนก่อนถ่ายรูป${g.list.some((x) => x.guess) ? '<small>⚠ โหลดเลขที่จากสมุดคะแนนไม่ได้ — เรียงตามเลขประจำตัวแทน ตรวจชื่อก่อนบันทึก</small>' : ''}`;
  $('#xsCamBtn').classList.toggle('off', !sel);
  // รายชื่อทั้งห้อง: เลือก / ดูคะแนน / ลบรายคน
  const dn = g.list.filter((x) => results[x.sid]).length;
  $('#xsRosterN').textContent = `· ${g.name} ตรวจแล้ว ${dn}/${g.list.filter((x) => !x.gone).length}`;
  $('#xsRoster').innerHTML = g.list.map((x) => { const rr = results[x.sid]; return `<div class="xs-r${sel === x.sid ? ' on' : ''}${x.gone ? ' gone' : ''}" data-rsid="${esc(x.sid)}"><b>${esc(x.no)}</b><span>${esc(x.name)}<small>${esc(x.sid)}</small></span>${rr ? `<em class="${(+rr.score || 0) >= PASS_AT ? 'pass' : 'fail'}">${fmtS(+rr.score || 0)}${rr.pending ? ' ⏳' : ''}</em><button type="button" class="xs-rdel" data-del="${esc(x.sid)}" title="ลบคะแนนของคนนี้" aria-label="ลบคะแนน ${esc(x.name)}">🗑</button>` : '<i>ยังไม่ตรวจ</i>'}</div>`; }).join('');
  drawStep();
  const cw = $('#xsCamWho');
  if (cw) { cw.hidden = !s; if (s) cw.innerHTML = `<small>กำลังตรวจ</small><b>เลขที่ ${esc(s.no)} · ${esc(s.name)}</b>${r ? `<em>⚠ มีคะแนนแล้ว ${fmtS(+r.score || 0)} — จะถามก่อนบันทึกทับ</em>` : ''}`; }
}
$('#xsRoster').onclick = async (e) => {
  const d = e.target.closest('[data-del]');
  if (d) { e.stopPropagation(); return delResult(d.dataset.del); }
  const row = e.target.closest('[data-rsid]'); if (!row || row.dataset.rsid === sel) return;
  if (!leaveCur()) return; pick(row.dataset.rsid);
};
// กล่องยืนยัน (ไม่ปิดกล้อง) → true = ยืนยัน
let asking = false;
function ask(title, html, yes = 'ยืนยัน', danger = false) {
  return new Promise((res) => {
    const d = $('#askDlg'); asking = true;
    $('#askT').textContent = title; $('#askM').innerHTML = html; $('#askYes').textContent = yes; $('#askYes').className = 'btn ' + (danger ? 'red' : 'gold');
    d.returnValue = ''; d.onclose = () => { asking = false; res(d.returnValue === 'yes'); };
    d.showModal();
  });
}
async function delResult(sid) {
  const s = stu(sid), r = results[sid]; if (!r) return;
  if (!(await ask('ลบคะแนนรายคน', `ลบผลตรวจของ <b>เลขที่ ${esc(s?.no ?? '')} · ${esc(s?.name || r.name || sid)}</b> (${fmtS(+r.score || 0)} คะแนน)?<br><small>สแกนใหม่ได้ภายหลัง · ถ้าบันทึกลงสมุดคะแนนไปแล้ว คะแนนในสมุดยังอยู่</small>`, '🗑 ลบ', true))) return;
  const ok = await safeWrite(`quiz/banks/${me}/papers/${PID}/results/${sid}`, null);
  delete results[sid]; liveLog = liveLog.filter((x) => x.sid !== sid); drawLog();
  if (cur?.sid === sid) { cur = null; $('#xsRes').hidden = true; }
  sel = sid; setPhase('ready'); drawPick();
  toast(ok ? `🗑 ลบคะแนนเลขที่ ${s?.no ?? ''} แล้ว — สแกนใหม่ได้เลย` : '📴 ลบในเครื่องแล้ว — จะส่งให้เองเมื่อมีเน็ต', 2500);
}
// ก่อนบันทึก: คนนี้มีคะแนนแล้ว หรือ คำตอบเหมือนแผ่นของคนอื่น (อาจสแกนแผ่นเดิมซ้ำ) → ถามยืนยัน
async function dupOk(sid, ans) {
  const s = stu(sid), old = results[sid], msgs = [];
  if (old) msgs.push(`<b>เลขที่ ${esc(s?.no ?? '')} · ${esc(s?.name || '')}</b> มีคะแนนแล้ว <b>${fmtS(+old.score || 0)}</b> คะแนน`);
  const filled = ans.filter((v) => v !== -1).length;
  if (filled >= 5) {
    const same = Object.entries(results).find(([o, r]) => o !== sid && Array.isArray(r.ans) && ans.reduce((t, v, i) => t + (v !== (r.ans[i] ?? -1) ? 1 : 0), 0) <= 1);
    if (same) { const os = stu(same[0]); msgs.push(`คำตอบ<b>เหมือนแผ่นของเลขที่ ${esc(os?.no ?? '')} · ${esc(os?.name || same[1].name || '')}</b> เกือบทุกข้อ — อาจสแกนแผ่นเดิมซ้ำ`); }
  }
  if (!msgs.length) return true;
  return ask('⚠ ซ้ำ — บันทึกไหม?', `${msgs.join('<br>')}<br><br>คะแนนใหม่: <b>${fmtS(grade(ans))}</b> · กด <b>ยืนยัน</b> เพื่อบันทึกให้เลขที่ ${esc(s?.no ?? '')} หรือ <b>ยกเลิก</b>`, 'ยืนยัน บันทึก');
}
$('#xsNums').onclick = (e) => { const b = e.target.closest('[data-sid]'); if (!b || b.dataset.sid === sel) return; if (!leaveCur()) return; pick(b.dataset.sid); };
// เปลี่ยนคนที่กำลังตรวจ (ครูเป็นคนเลือกเท่านั้น) → หยุดสแกนที่ค้างอยู่ รอกดเริ่มใหม่
function pick(sid) { sel = sid; cur = null; $('#xsRes').hidden = true; setPhase('ready'); drawPick(); }

/* ───── อ่านรูป (ในเธรดแยก ถ้าเครื่องไม่รองรับก็อ่านในหน้า) ───── */
let W = null;
function readAsync(img, n, manual = null, extra = {}) {
  return new Promise((res) => {
    const opt = { type: TYPE, rot: lastRot, ...extra };
    const local = () => { try { const v = readXSheet(img, n, manual, opt); if (v?.ok) lastRot = v.rot || 0; res(v); } catch (err) { console.error(err); res({ ok: false, why: 'error' }); } };
    try { W ||= new Worker(new URL('./xmark-worker.js?v=20261223b', import.meta.url), { type: 'module' }); } catch { W = null; }
    if (!W) return local();
    const t = setTimeout(() => { W?.terminate(); W = null; res({ ok: false, why: 'timeout' }); }, 25000);
    W.onmessage = (e) => { clearTimeout(t); if (e.data?.ok) lastRot = e.data.rot || 0; res(e.data); };
    W.onerror = (e) => { e.preventDefault?.(); clearTimeout(t); W?.terminate(); W = null; local(); };
    W.postMessage({ img, n, manual, opt });
  });
}
let lastRot = 0;
// หมุนภาพแสดงผลให้ตรงกับมุมที่ระบบอ่านได้ (กระดาษตะแคง/กลับหัว)
function rotC(src, deg) {
  if (!deg) return src;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = deg === 180 ? src.width : src.height; c.height = deg === 180 ? src.height : src.width;
  g.translate(c.width / 2, c.height / 2); g.rotate((deg * Math.PI) / 180); g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}
let busy = false, shot = null;   // shot = รูปล่าสุด (ใช้ซ้ำตอนครูแตะเลขข้อเอง)
async function onPhoto(e) {
  const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
  if (!sel) return toast('เลือกเลขที่ของนักเรียนก่อน');
  if (busy) return; busy = true;
  const sid = sel, url = URL.createObjectURL(f), img = new Image();
  $('#xsRes').hidden = false; $('#xsRes').innerHTML = '<p class="xs-busy">⏳ กำลังหาตารางและเครื่องหมายกากบาท…</p>';
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h);
    shot = { sid, cv, w, h };
    const r = await readAsync({ data: cx.getImageData(0, 0, w, h).data, w, h }, NQ());
    if (sid !== sel) return; // ระหว่างรอ ครูเปลี่ยนนักเรียน
    if (!r?.ok) { cur = null; return tapNumbers(true); }
    showRead(r, sid, rotC(cv, r.rot), false);
  } catch (err) {
    console.error(err); cur = null;
    $('#xsRes').innerHTML = '<div class="xs-err"><b>เปิดรูปไม่ได้</b><p>ลองถ่ายใหม่ หรือเลือกรูป .jpg / .png จากเครื่อง</p></div>';
  } finally { URL.revokeObjectURL(url); busy = false; }
}
function showRead(r, sid, cv, manual) {
  const s = stu(sid);
  cur = { sid, cls: s?.cls, name: s?.name || paper.roster?.[sid] || '', no: s?.no, ans: r.ans.slice(0, NQ()), unsure: (r.unsure || []).slice(0, NQ()), scores: r.scores, on: r.on, blocks: r.blocks, cv, edited: false, saved: false, manual };
  drawRes();
  $('#xsRes').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ───── แตะเลขข้อเอง: กระดาษกากบาทไม่มีจุดจับ → ใช้ "เลขข้อ" 1 · 15 · 46 · 60 เป็นจุดอ้างอิง
   แตะคร่าว ๆ บนรูปเต็ม → ขยายรอบจุดนั้น → แตะกลางเลขให้ตรงอีกครั้ง ───── */
const TAPS = ['1', '15', '46', '60'], TAP_HINT = ['ซ้ายบน — ข้อแรก', 'ซ้ายล่าง — ท้ายแถวแรก', 'ขวาบน — ต้นแถวสุดท้าย', 'ขวาล่าง — ข้อสุดท้าย'];
function tapNumbers(failed) {
  if (!shot || shot.sid !== sel) return toast('ถ่ายรูปก่อน');
  const st = { pts: [], zoom: null };
  const draw = () => {
    const i = st.pts.length;
    $('#xsRes').innerHTML = `
      ${failed ? '<div class="xs-err"><b>หาแถบเลขข้ออัตโนมัติไม่เจอ</b><p>ไม่เป็นไร — แตะ <b>กลางเลขข้อ</b> 4 จุดบนรูปแทน (หรือถ่ายใหม่ให้เห็นตารางครบ ตรง ๆ แสงพอ)</p></div>' : ''}
      <div class="xs-tapbar"><b>${i < 4 ? `แตะกลางเลข <span class="xs-tnum">${TAPS[i]}</span>` : 'กำลังอ่าน…'}</b><small>${i < 4 ? TAP_HINT[i] : ''} · จุดที่ ${Math.min(i + 1, 4)}/4</small></div>
      <div class="xs-steps">${TAPS.map((t, k) => `<span class="${k < i ? 'ok' : k === i ? 'on' : ''}">${t}</span>`).join('')}</div>
      <div class="xs-tapwrap"><canvas id="xsTapCv" class="xs-tapcv"></canvas></div>
      <p class="sr-tip">${st.zoom ? 'แตะ <b>กลางเลข</b> ในภาพขยายให้ตรงที่สุด' : 'แตะใกล้ ๆ เลขนั้น แล้วระบบจะขยายให้แตะอีกครั้ง'}</p>
      <div class="sr-acts"><button class="btn light" id="xsTapBack" type="button">↶ ย้อน</button><label class="btn light">📸 ถ่ายใหม่<input type="file" accept="image/*" capture="environment" id="xsFile4" hidden></label></div>`;
    $('#xsFile4').onchange = onPhoto;
    $('#xsTapBack').onclick = () => { if (st.zoom) st.zoom = null; else st.pts.pop(); draw(); };
    const cv = $('#xsTapCv'), src = shot.cv;
    // มุมมอง: ทั้งรูป หรือ ขยายรอบจุดที่แตะ (กว้าง 1/5 ของรูป)
    const v = st.zoom ? (() => { const zw = Math.round(shot.w / 5), zh = Math.round(zw * 0.75); return { x: Math.max(0, Math.min(shot.w - zw, st.zoom[0] - zw / 2)), y: Math.max(0, Math.min(shot.h - zh, st.zoom[1] - zh / 2)), w: zw, h: zh }; })() : { x: 0, y: 0, w: shot.w, h: shot.h };
    const W0 = Math.min(1000, Math.max(320, v.w)), s = W0 / v.w; cv.width = W0; cv.height = Math.round(v.h * s);
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, v.x, v.y, v.w, v.h, 0, 0, cv.width, cv.height);
    const mark = (p, label, col) => { const x = (p[0] - v.x) * s, y = (p[1] - v.y) * s, R = st.zoom ? 16 : 9; g.lineWidth = 3; g.strokeStyle = col; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - R * 1.6, y); g.lineTo(x + R * 1.6, y); g.moveTo(x, y - R * 1.6); g.lineTo(x, y + R * 1.6); g.stroke(); g.font = `700 ${st.zoom ? 22 : 15}px sans-serif`; g.fillStyle = col; g.fillText(label, x + R + 4, y - R); };
    st.pts.forEach((p, k) => mark(p, TAPS[k], '#16A34A'));
    if (st.zoom) { g.strokeStyle = 'rgba(108,77,255,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cv.width / 2, 0); g.lineTo(cv.width / 2, cv.height); g.moveTo(0, cv.height / 2); g.lineTo(cv.width, cv.height / 2); g.stroke(); }
    cv.onclick = (e) => {
      const rc = cv.getBoundingClientRect(), p = [v.x + (e.clientX - rc.left) * (cv.width / rc.width) / s, v.y + (e.clientY - rc.top) * (cv.height / rc.height) / s];
      if (!st.zoom) { st.zoom = p; return draw(); }
      st.pts.push(p); st.zoom = null;
      if (st.pts.length < 4) return draw();
      draw(); run();
    };
  };
  const run = async () => {
    const sid = shot.sid, cx = shot.cv.getContext('2d', { willReadFrequently: true });
    const r = await readAsync({ data: cx.getImageData(0, 0, shot.w, shot.h).data, w: shot.w, h: shot.h }, NQ(), { nums: st.pts });
    if (sid !== sel) return;
    if (!r?.ok) { toast('อ่านไม่ได้ — ลองแตะใหม่'); st.pts = []; return draw(); }
    showRead(r, sid, shot.cv, true);
  };
  draw();
  $('#xsRes').hidden = false; $('#xsRes').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
for (const id of ['#xsFile', '#xsFile2']) $(id).onchange = onPhoto;

function drawRes() {
  const c = cur; if (!c) return;
  c.score = grade(c.ans); if (c.live) drawFreeze();
  const ok = c.score >= PASS_AT, nUns = c.unsure.filter((u, i) => u && !c.fixed?.[i]).length, dup = c.ans.map((a, i) => (a === -2 ? i + 1 : 0)).filter(Boolean);
  const prev = results[c.sid], key = paper.key || [];
  $('#xsRes').innerHTML = `
    <div class="sr-head"><div class="sr-who"><b>เลขที่ ${esc(c.no ?? '')} · ${esc(c.name)}</b><small>${esc(c.sid)}${prev ? ` · เดิม ${fmtS(+prev.score || 0)} คะแนน` : ''}</small></div>
      <div class="sr-score ${ok ? 'pass' : 'fail'}"><b>${fmtS(c.score)}</b><small>/ ${fmtS(total())} · ${ok ? 'ผ่าน' : 'ไม่ผ่าน'}</small></div></div>
    <p class="xs-legend"><span class="g">■ ถูก</span><span class="r">■ ผิด</span><span class="b">□ เฉลย</span><span class="o">□ ไม่แน่ใจ</span><span class="p">■ กาเกิน</span></p>
    <canvas id="xsCv" class="xs-cv" aria-label="ภาพตารางคำตอบที่ระบบอ่าน แตะช่องเพื่อแก้คำตอบ"></canvas>
    <p class="sr-tip">แตะช่องในภาพ หรือแตะข้อด้านล่าง เพื่อแก้คำตอบ</p>
    ${nUns ? `<div class="xs-warn">⚠ ระบบไม่แน่ใจ ${nUns} ข้อ (กรอบส้ม) — ดูภาพแล้วแก้ถ้าไม่ตรง</div>` : ''}
    ${dup.length ? `<div class="sr-dup">✋ กาเกิน 1 ช่อง ${dup.length} ข้อ — นับเป็นผิด: ข้อ ${dup.join(', ')}</div>` : ''}
    ${key.slice(0, paper.n).some((k) => k < 0) ? '<div class="sr-nokey">ยังมีข้อที่ไม่มีเฉลย — ข้อนั้นยังไม่นับคะแนน (กด 🔑 เฉลย ด้านบน)</div>' : ''}
    <div class="sr-grid">${c.ans.map((a, i) => { const k = key[i] ?? -1; const cl = a === -2 ? 'dup' : a < 0 ? 'blank' : k < 0 ? 'nk' : a === k ? 'ok' : 'bad'; return `<button type="button" class="sr-q ${cl}${c.unsure[i] && !c.fixed?.[i] ? ' uns' : ''}" data-q="${i}"><i>${i + 1}</i><b>${a >= 0 ? TH[a] : a === -2 ? 'เกิน' : '–'}</b><small>${k >= 0 && a !== k ? 'เฉลย ' + TH[k] : ''}</small></button>`; }).join('')}</div>
    <div class="sr-acts"><button class="btn green" id="xsSave">💾 บันทึกคะแนน</button><label class="btn light">📸 ถ่ายใหม่<input type="file" accept="image/*" capture="environment" id="xsFile3" hidden></label></div>
    <button class="btn light sm xs-retap" id="xsRetap" type="button">📍 ตารางไม่ตรงช่อง? แตะเลขข้อ 1 · 15 · 46 · 60 เอง</button>`;
  paint();
  $('#xsSave').onclick = save;
  $('#xsFile3').onchange = onPhoto;
  $('#xsRetap').onclick = () => { if (cur?.edited && !confirm('คำตอบที่แก้ไว้จะหาย — แตะเลขข้อใหม่เลยไหม?')) return; cur = null; tapNumbers(false); };
  $('#xsRes').querySelector('.sr-grid').onclick = (e) => { const b = e.target.closest('[data-q]'); if (!b) return; const i = +b.dataset.q, a = c.ans[i]; setAns(i, a < 0 ? 0 : a >= XCH - 1 ? -1 : a + 1); };
}
function setAns(i, a) { cur.ans[i] = a; cur.edited = true; (cur.fixed ||= {})[i] = true; drawRes(); }

/* วาดภาพตาราง (ครอบเฉพาะตาราง) + กรอบผลรายช่อง */
function paint() { paintTo($('#xsCv'), cur, true); }
// วาดผลตรวจลงภาพ: เขียว = ถูก · แดง = ผิด · ฟ้าเส้นประ = เฉลย · ม่วง = กาเกิน · ส้ม = ไม่แน่ใจ
function paintTo(cv, c, tap, maxW = 1100) {
  if (!cv || !c?.blocks?.length || !c.cv) return;
  const key = paper.key || [], pts = c.blocks.flatMap((b) => [...b.left, ...b.right]);
  const x0 = Math.max(0, Math.min(...pts.map((p) => p[0])) - 70), x1 = Math.min(c.cv.width, Math.max(...pts.map((p) => p[0])) + 20);
  const y0 = Math.max(0, Math.min(...pts.map((p) => p[1])) - 20), y1 = Math.min(c.cv.height, Math.max(...pts.map((p) => p[1])) + 20);
  const W0 = Math.max(1, Math.min(maxW, x1 - x0)), s = W0 / Math.max(1, x1 - x0), H = Math.max(1, Math.round((y1 - y0) * s));
  cv.width = W0; cv.height = H;
  const g = cv.getContext('2d'); g.drawImage(c.cv, x0, y0, x1 - x0, y1 - y0, 0, 0, W0, H);
  const P = (p) => [(p[0] - x0) * s, (p[1] - y0) * s];
  const path = (q) => { g.beginPath(); q.map(P).forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
  const quad = (q, col, lw, dash) => { path(q); g.setLineDash(dash || []); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); g.setLineDash([]); };
  const fill = (q, col) => { path(q); g.fillStyle = col; g.fill(); };
  for (let i = 0; i < c.ans.length; i++) {
    const bl = c.blocks[Math.floor(i / XROWS)]; if (!bl) continue;
    const r = i % XROWS, a = c.ans[i], k = key[i] ?? -1, q = (ch) => cellQuad(bl, r, ch);
    if (a === -2) { (c.scores[i] || []).forEach((v, ch) => { if (v >= c.on * 0.8) { fill(q(ch), 'rgba(162,28,175,.22)'); quad(q(ch), '#A21CAF', 3); } }); }
    else if (a >= 0) { const good = k < 0 || a === k; fill(q(a), good ? 'rgba(22,163,74,.22)' : 'rgba(225,29,72,.22)'); quad(q(a), good ? '#16A34A' : '#E11D48', 3); }
    if (k >= 0 && a !== k) quad(q(k), '#0EA5E9', 3, [6, 4]);
    if (c.unsure[i] && !c.fixed?.[i]) { const row = [q(0)[0], q(XCH - 1)[1], q(XCH - 1)[2], q(0)[3]]; quad(row, '#F59E0B', 3, [3, 3]); }
  }
  if (!tap) { cv.onclick = null; return; }
  cv.onclick = (e) => {
    const rc = cv.getBoundingClientRect(), px = (e.clientX - rc.left) * (cv.width / rc.width) / s + x0, py = (e.clientY - rc.top) * (cv.height / rc.height) / s + y0;
    for (let i = 0; i < c.ans.length; i++) {
      const bl = c.blocks[Math.floor(i / XROWS)]; if (!bl) continue;
      for (let ch = 0; ch < XCH; ch++) if (inQuad([px, py], cellQuad(bl, i % XROWS, ch))) return setAns(i, c.ans[i] === ch ? -1 : ch);
    }
  };
}
function inQuad(p, q) {
  let inside = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const [xi, yi] = q[i], [xj, yj] = q[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

async function writeResult(c) {
  const base = `quiz/banks/${me}/papers/${PID}`;
  const ans = Array.from({ length: paper.n }, (_, i) => (i < c.ans.length ? c.ans[i] : -1));
  const rec = { sid: c.sid, name: c.name, ans, score: c.score, at: Date.now(), src: 'xmark', picked: true, ...(c.edited ? { edited: true } : {}), ...(c.unsure?.some(Boolean) && !c.edited ? { unsure: c.unsure.filter(Boolean).length } : {}) };
  if (!paper.roster?.[c.sid] && c.cls) { const up = { [`roster/${c.sid}`]: c.name, [`rosterCls/${c.sid}`]: c.cls }; (paper.roster ||= {})[c.sid] = c.name; (paper.rosterCls ||= {})[c.sid] = c.cls; safeWrite(base, up, 'update'); }
  const ok = await safeWrite(`${base}/results/${c.sid}`, rec);
  results[c.sid] = ok ? rec : { ...rec, pending: true };
  return ok;
}
async function save() {
  const c = cur; if (!c || c.saving) return;
  if (!c.fromLog && !(await dupOk(c.sid, c.ans))) return;
  c.saving = true; for (const b of document.querySelectorAll('#xsSave, #xsSave2')) { b.disabled = true; b.textContent = 'กำลังบันทึก…'; }
  const ok = await writeResult(c);
  c.saved = true;
  toast(ok ? `💾 บันทึกแล้ว · เลขที่ ${c.no ?? ''} ได้ ${fmtS(c.score)} คะแนน` : `📴 เก็บไว้ในเครื่องแล้ว (เลขที่ ${c.no ?? ''}) — จะส่งให้เองเมื่อมีเน็ต`, 3000);
  const g = groups.find((x) => x.id === cls), idx = g ? g.list.findIndex((s) => s.sid === c.sid) : -1;
  const next = g?.list.slice(idx + 1).find((s) => !results[s.sid] && !s.gone);
  sel = next?.sid || ''; cur = null; $('#xsRes').hidden = true; autoSel(); drawPick();
  liveLog = [{ ...c, ans: c.ans.slice(), nUns: c.edited ? 0 : c.unsure.filter(Boolean).length, ok }, ...liveLog.filter((x) => x.sid !== c.sid)].slice(0, 6); drawLog();
  if (MODE === 'live') { setPhase('ready'); if (!sel) hint('🎉 ตรวจครบทุกคนในห้องนี้แล้ว', true); $('#xsCam').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ───── แก้เฉลย (คิดคะแนนคนที่ตรวจแล้วใหม่) ───── */
let kst = null;
$('#xsKeyBtn').onclick = () => {
  if (!paper) return;
  kst = keyEditor($('#kKey'), $('#kKgrid'), $('#kKeyN'), () => Math.min(paper.n, XMAX), (paper.key || []).slice(0, paper.n));
  $('#keyDlg').showModal();
};
$('#keyForm').onsubmit = async (e) => {
  if (e.submitter?.value !== 'save' || !kst) return;
  const key = Array.from({ length: paper.n }, (_, i) => kst.key[i] ?? paper.key?.[i] ?? -1), base = `quiz/banks/${me}/papers/${PID}`, up = { key };
  for (const [sid, r] of Object.entries(results)) if (Array.isArray(r?.ans) && !r.pending) { const sc = gradeWith(key, r.ans); if (sc !== r.score) up[`results/${sid}/score`] = sc; }
  paper.key = key; drawSub(); if (cur) drawRes();
  const ok = await safeWrite(base, up, 'update');
  toast(ok ? `🔑 บันทึกเฉลยแล้ว${Object.keys(up).length > 1 ? ` · คิดคะแนนใหม่ ${Object.keys(up).length - 1} คน` : ''}` : '📴 เก็บเฉลยไว้ในเครื่อง จะส่งให้เมื่อมีเน็ต', 3000);
};


/* ───── ชนิดกระดาษ + วิธีตรวจ (จำไว้ในเครื่อง) ───── */
let TYPE = localStorage.getItem('xscan.type') || 'brown', MODE = localStorage.getItem('xscan.mode') || 'live';
const segOn = (box, attr, v) => box.querySelectorAll(`[data-${attr}]`).forEach((b) => b.classList.toggle('on', b.dataset[attr] === v));
segOn($('#xsType'), 'type', TYPE);
function keep(k, v) { try { localStorage.setItem(k, v); } catch {} }   // จำตัวเลือกไว้ในเครื่อง
$('#xsType').onclick = (e) => { const b = e.target.closest('[data-type]'); if (!b) return; TYPE = b.dataset.type; keep('xscan.type', TYPE); segOn($('#xsType'), 'type', TYPE); reads = []; track = null; miss = 0; };
$('#xsMode').onclick = (e) => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); };
function setMode(m) {
  MODE = m === 'photo' ? 'photo' : 'live'; keep('xscan.mode', MODE); segOn($('#xsMode'), 'mode', MODE);
  $('#xsLive').hidden = MODE !== 'live'; $('#xsPhoto').hidden = MODE !== 'photo';
  if (MODE !== 'live') stopCam(); else { setPhase(cur?.live ? 'review' : 'ready'); autoSel(); drawPick(); }
}
// โหมดอัตโนมัติ: เลือกเลขที่แรกที่ยังไม่ได้ตรวจให้เอง
function autoSel() {
  if (MODE !== 'live' || (sel && !results[sel])) return;
  const g = groups.find((x) => x.id === cls); const s = g?.list.find((x) => !results[x.sid] && !x.gone); if (s) sel = s.sid;
}

/* ───── กล้องสดแบบทีละคน ─────
   ready  = รอครูเลือกเลขที่แล้วกด "เริ่มสแกน" (กล้องเปิดอยู่ แต่ไม่อ่าน ไม่เปลี่ยนคน)
   scan   = อ่านหลายเฟรมของแผ่นเดียว แล้วเฉลี่ย
   review = ภาพหยุดนิ่ง แสดงผลตรวจ รอครูกดบันทึก/สแกนใหม่ */
const NEED = 4;   // จำนวนเฟรมที่ต้องอ่านได้ตรงกัน
let phase = 'ready', reads = [], track = null, bentN = 0, blurAt = 0, cam = null, liveOn = false, liveBusy = false, liveLog = [], miss = 0;
const video = $('#xsVideo'), fcv = document.createElement('canvas');
const hint = (t, ok) => { const h = $('#xsHint'); h.textContent = t; h.classList.toggle('xs-hint-ok', !!ok); };
$('#xsCamOn').onclick = startCam;
async function startCam() {
  $('#xsCamErr').textContent = '';
  try {
    cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    video.srcObject = cam; await video.play();
    focusMode('continuous'); sharpMax = 0; camTools();
    $('#xsCamOff').hidden = true; liveOn = true; setPhase(cur?.live ? 'review' : 'ready'); tick();
    $('#xsRosterBox').open = false; $('#xsCam').scrollIntoView({ behavior: 'smooth', block: 'start' });   // พับรายชื่อ ให้กล้อง+ปุ่มอยู่ในจอเดียว (ชื่อคนที่ตรวจอยู่ใต้กล้อง)
  } catch (e) {
    console.warn('camera', e);
    $('#xsCamErr').textContent = e?.name === 'NotAllowedError' ? 'ไม่ได้รับอนุญาตให้ใช้กล้อง — กดอนุญาตในเบราว์เซอร์ หรือใช้ "ถ่ายทีละรูป"' : 'เปิดกล้องไม่ได้ — ลองรีเฟรช หรือใช้ "ถ่ายทีละรูป"';
  }
}
// ไฟฉายและซูม (แสดงเฉพาะเครื่องที่รองรับ)
function camTools() {
  const t = cam?.getVideoTracks?.()[0], caps = t?.getCapabilities?.() || {}, box = $('#xsCamTools'), T = $('#xsTorch'), Z = $('#xsZoom'), set = (o) => t.applyConstraints({ advanced: [o] }).catch(() => {});
  let on = false, x = 1; T.hidden = !caps.torch; Z.hidden = !(caps.zoom?.max >= 1.5); box.hidden = T.hidden && Z.hidden; T.setAttribute('aria-pressed', 'false'); Z.textContent = 'ซูม 1×';
  T.onclick = () => { on = !on; T.setAttribute('aria-pressed', on); set({ torch: on }); };
  Z.onclick = () => { x = x > 1 ? 1 : 2; Z.textContent = `ซูม ${x}×`; set({ zoom: Math.min(caps.zoom.max, Math.max(caps.zoom.min || 1, x)) }); };
}
// ขอให้กล้องโฟกัสอัตโนมัติต่อเนื่อง (มือถือที่ไม่รองรับก็ข้ามไป) · แตะภาพกล้อง = โฟกัสใหม่
async function focusMode(m) {
  const t = cam?.getVideoTracks?.()[0], caps = t?.getCapabilities?.() || {};
  try { if (caps.focusMode?.includes(m)) await t.applyConstraints({ advanced: [{ focusMode: m }] }); } catch {}
}
$('#xsVideo')?.addEventListener('click', async () => { sharpMax = 0; hint('📷 กำลังโฟกัสใหม่…'); await focusMode('single-shot'); setTimeout(() => focusMode('continuous'), 700); });
let sharpMax = 0;
// ความคมของภาพ: ค่าเฉลี่ยความต่างของพิกเซลข้างเคียง (บริเวณกลางภาพ, ย่อขนาด)
function sharpness(g, w, h) {
  const x0 = Math.round(w * 0.2), y0 = Math.round(h * 0.2), cw = Math.round(w * 0.6), ch = Math.round(h * 0.6);
  const d = g.getImageData(x0, y0, cw, ch).data; let sum = 0, n = 0;
  for (let y = 1; y < ch - 1; y += 3) for (let x = 1; x < cw - 1; x += 3) {
    const i = (y * cw + x) * 4, c = d[i + 1], r = d[i + 5], b = d[i + cw * 4 + 1];
    sum += Math.abs(c - r) + Math.abs(c - b); n++;
  }
  return n ? sum / n : 0;
}
function focusUi(ok) { const f = $('#xsFocus'); if (!f) return; f.hidden = false; f.className = 'xs-focus ' + (ok ? 'ok' : 'wait'); f.textContent = ok ? '● โฟกัสแล้ว' : '◌ กำลังโฟกัส'; }
function stopCam() { liveOn = false; cam?.getTracks().forEach((t) => t.stop()); cam = null; if (video) video.srcObject = null; const o = $('#xsCamOff'); if (o) o.hidden = false; const f = $('#xsFocus'); if (f) f.hidden = true; if (phase === 'scan') setPhase('ready'); else drawStep(); }
addEventListener('pagehide', stopCam);
const listNow = () => (groups.find((x) => x.id === cls)?.list || []).filter((x) => !x.gone);
function setPhase(p) {
  phase = p; reads = []; track = null; bentN = 0; miss = 0; blurAt = 0;
  $('#xsCam').classList.toggle('scan', p === 'scan'); $('#xsCam').classList.toggle('review', p === 'review');
  if (p !== 'review') $('#xsFlash').hidden = true;
  if (p === 'ready') hint(sel ? 'วางกระดาษให้เห็นตารางครบ แล้วกด "เริ่มสแกน"' : 'เลือกเลขที่ก่อน');
  if (p === 'scan') hint('ส่องให้เห็นตารางคำตอบครบ 4 แถว');
  drawStep();
}
function drawStep() {
  const who = $('#xsStepWho'), go = $('#xsGo'); if (!who || !go) return;
  const L = listNow(), i = L.findIndex((x) => x.sid === sel), s = L[i], r = s && results[sel];
  who.innerHTML = s ? `<b>เลขที่ ${esc(s.no)}</b><span>${esc(s.name)}</span>${r ? `<small>ตรวจแล้ว ${fmtS(+r.score || 0)} คะแนน</small>` : ''}` : '<b>เลือกเลขที่</b><span>กด › หรือเลือกจากรายการด้านบน</span>';
  $('#xsPrev').disabled = i <= 0; $('#xsNext').disabled = !L.length || i === L.length - 1;
  go.innerHTML = !liveOn ? '' : phase === 'review' ? '<button class="btn light" type="button" id="xsAgain">🔄 สแกนใหม่</button><button class="btn green" type="button" id="xsSave2">💾 บันทึก</button>'
    : phase === 'scan' ? '<button class="btn light" type="button" id="xsStop">✋ หยุด</button>'
      : `<button class="btn green" type="button" id="xsStart"${s ? '' : ' disabled'}>▶ เริ่มสแกน${s ? `เลขที่ ${esc(s.no)}` : ''}</button>`;
}
const stepTo = (d) => { const L = listNow(), i = L.findIndex((x) => x.sid === sel), n = L[i < 0 ? 0 : i + d]; if (!n || !leaveCur()) return; pick(n.sid); };
$('#xsPrev').onclick = () => stepTo(-1);
$('#xsNext').onclick = () => stepTo(1);
$('#xsGo').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'xsStart') { if (sel) { cur = null; $('#xsRes').hidden = true; setPhase('scan'); } }
  else if (b.id === 'xsStop') setPhase('ready');
  else if (b.id === 'xsAgain') { if (cur?.edited && !confirm('คำตอบที่แก้ไว้จะหาย — สแกนใหม่เลยไหม?')) return; cur = null; $('#xsRes').hidden = true; setPhase('scan'); }
  else if (b.id === 'xsSave2') save();
};
async function tick() {
  if (!liveOn) return;
  const wait = (ms) => setTimeout(tick, ms);
  if (phase !== 'scan' || !paper || document.hidden || asking || !sel) return wait(150);
  const vw = video.videoWidth, vh = video.videoHeight; if (!vw || liveBusy) return wait(200);
  const k = Math.min(1, 1280 / Math.max(vw, vh)), w = Math.round(vw * k), h = Math.round(vh * k);
  fcv.width = w; fcv.height = h; const g = fcv.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0, w, h);
  // โฟกัสก่อน: ภาพต้องคมพอเทียบกับช่วงที่ผ่านมา · ถ้ารอเกิน 1.5 วิ ให้ลองอ่านเลย (ตัวอ่านปฏิเสธภาพที่ใช้ไม่ได้เอง) จะได้ไม่ค้าง
  const sh = sharpness(g, w, h), now = performance.now(); sharpMax = Math.max(sh, sharpMax * 0.97);
  const focused = sh >= sharpMax * 0.62 && sh > 1.5; focusUi(focused);
  if (!focused) { blurAt ||= now; if (now - blurAt < 1500) { hint('📷 กำลังโฟกัส… ถือนิ่ง ๆ'); return wait(80); } } else blurAt = 0;
  liveBusy = true; const sid = sel; let r;
  try { r = await readAsync({ data: g.getImageData(0, 0, w, h).data, w, h }, NQ(), null, miss % 4 === 3 ? {} : { rots: [lastRot], track }); } catch { r = null; }
  liveBusy = false;
  if (!liveOn) return;
  if (sid !== sel || phase !== 'scan') return wait(100);
  if (!r?.ok) {
    miss++; track = null; if (miss > 3) reads = [];
    const f = r?.found || 0;
    hint(f ? `เห็นตารางไม่ครบ (แถบเลขข้อ ${f}/4) — ถอยกล้องให้เห็นหัวตารางถึงข้อสุดท้าย` : miss > 12 ? `ยังหาตารางไม่เจอ — ลองเปลี่ยนชนิดกระดาษ (ตอนนี้: ${TYPE === 'brown' ? 'แถบน้ำตาล' : TYPE === 'gray' ? 'ขาวดำ' : 'ไม่แน่ใจ'}) หรือเพิ่มแสง` : 'ส่องให้เห็นตารางคำตอบครบ 4 แถว');
    return wait(80);
  }
  miss = 0; track = r.track;
  // กระดาษม้วน/ยับ: รอให้กดเรียบก่อน (รอไม่เกิน 6 เฟรม แล้วอ่านให้ โดยติดป้ายไม่แน่ใจ)
  if (r.bent && bentN++ < 6) { hint('📄 กระดาษม้วนหรือยับ — กดให้เรียบอีกนิด'); return wait(60); }
  // เฟรมนี้ต่างจากที่เก็บไว้มาก = ขยับ/เปลี่ยนแผ่น → เริ่มนับใหม่
  if (reads.length && r.ans.reduce((t, v, i) => t + (v !== reads[0].ans[i] ? 1 : 0), 0) > 3) reads = [];
  reads.push(r); hint(`🔍 กำลังอ่าน ${reads.length}/${NEED} — ถือนิ่ง ๆ`);
  if (reads.length < NEED) return wait(30);
  const m = combineReads(reads, NQ()), snap = document.createElement('canvas'); snap.width = w; snap.height = h; snap.getContext('2d').drawImage(fcv, 0, 0);
  const s = stu(sid);
  cur = { sid, cls: s?.cls, name: s?.name || paper.roster?.[sid] || '', no: s?.no, ans: m.ans, unsure: m.unsure, scores: m.scores, on: m.on, blocks: m.blocks, cv: rotC(snap, r.rot), edited: false, saved: false, live: true };
  setPhase('review'); navigator.vibrate?.(60);
  $('#xsRes').hidden = false; drawRes();
  wait(150);
}
// ภาพหยุดนิ่งพร้อมผลตรวจบนกล้อง (แก้คำตอบด้านล่างแล้วอัปเดตตาม)
function drawFreeze() {
  const c = cur, f = $('#xsFlash'), n = c.unsure.filter((u, i) => u && !c.fixed?.[i]).length, bl = c.ans.filter((a) => a === -1).length;
  f.hidden = false; f.className = 'xs-flash xs-flash-res';
  f.innerHTML = `<canvas class="xs-flash-cv"></canvas><div class="xs-flash-bar ${c.score >= PASS_AT ? 'pass' : 'fail'}">เลขที่ ${esc(c.no ?? '')} · ${fmtS(c.score)}/${fmtS(total())}<small>${esc(c.name)} · ยังไม่บันทึก</small></div>`;
  paintTo(f.querySelector('canvas'), c, false, 1000);
  hint(n || bl ? `⚠ ดูก่อนบันทึก:${n ? ` ไม่แน่ใจ ${n} ข้อ` : ''}${bl ? ` ไม่ได้กา ${bl} ข้อ` : ''} (แก้ได้ด้านล่าง)` : 'ตรวจดูแล้วกด "บันทึก"', !(n || bl));
}
function drawLog() {
  const box = $('#xsLast'); box.hidden = !liveLog.length;
  box.innerHTML = (liveLog[0] ? `<div class="xs-last-img"><div class="xs-last-cap">แผ่นล่าสุด · <span class="lg g">■ ถูก</span> <span class="lg r">■ ผิด</span> <span class="lg b">□ เฉลย</span> <span class="lg o">□ ไม่แน่ใจ</span> <span class="lg p">■ กาเกิน</span></div><canvas id="xsLastCv"></canvas></div>` : '') + liveLog.map((c, i) => `<div class="xs-last-row"><span><b class="${c.score >= PASS_AT ? 'pass' : 'fail'}">เลขที่ ${esc(c.no ?? '')} · ${fmtS(c.score)}/${fmtS(total())}</b><small>${esc(c.name)}${c.ok ? '' : ' · ⏳ รอส่ง'}</small>${c.nUns ? `<em class="warn">⚠ ไม่แน่ใจ ${c.nUns} ข้อ — ควรดู</em>` : ''}</span><button class="btn light sm" type="button" data-log="${i}">ดู/แก้</button></div>`).join('');
  if (liveLog[0]) paintTo($('#xsLastCv'), liveLog[0], false, 900);
  box.onclick = (e) => { const b = e.target.closest('[data-log]'); if (!b) return; const c = liveLog[+b.dataset.log]; if (cur?.sid !== c.sid && !leaveCur()) return; sel = c.sid; setPhase('ready'); cur = { ...c, ans: c.ans.slice(), saved: false, saving: false, edited: false, fixed: {}, fromLog: true, live: false }; drawPick(); drawRes(); $('#xsRes').hidden = false; $('#xsRes').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
}

// ตรวจ "กระดาษคำตอบแบบกากบาท" (แบบซื้อจากร้าน 60 ข้อ ไม่มี QR/เลขประจำตัวให้ฝน)
// ครูเลือก ชั้น + เลขที่ → ถ่ายรูป → ระบบหาตาราง + จุดกากบาท → ครูตรวจ/แตะแก้ → บันทึกลงผลสอบชุดนี้
// ผลอยู่ที่เดียวกับการสแกนแบบปกติ (quiz/banks/{uid}/papers/{pid}/results/{sid}) จึงใช้ปุ่ม "บันทึกลงสมุดคะแนน" เดิมได้เลย
import { connect, isTeacher } from './db.js';
import { $, esc, show, toast } from './ui.js';
import { SCOREBOOK_API } from './config.js';
import { readXSheet, cellQuad, XROWS, XCH, XMAX } from './xmark.js?v=20261221a';

const TH = ['ก', 'ข', 'ค', 'ง', 'จ'], PASS_AT = 10;
const qs = new URLSearchParams(location.search), PID = qs.get('p') || '';
let DB, me = '', paper = null, results = {}, groups = [], cls = '', sel = '', cur = null;

const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); return d; })
  .catch((e) => { console.error(e); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });
async function onUser(u) {
  if (u && isTeacher(u)) { if (me === u.uid) return; me = u.uid; return start(); }
  me = ''; show('login');
  const wrong = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrong ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์` : '';
  $('#loginBtn').hidden = !!wrong; $('#switchBtn').hidden = !wrong;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

const PTS = () => (+paper.pts === 0.5 ? 0.5 : 1);
const fmtS = (v) => (Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1));
const NQ = () => Math.min(paper.n, XMAX);
const grade = (ans) => paper.key.reduce((a, k, i) => a + (i < ans.length && k >= 0 && ans[i] === k ? 1 : 0), 0) * PTS();
const total = () => paper.n * PTS();
const stu = (sid) => { for (const g of groups) { const s = g.list.find((x) => x.sid === sid); if (s) return s; } return null; };

async function bookApi(body) {
  const tok = DB.mode === 'firebase' ? await DB.user().getIdToken() : 'local-test';
  const r = await fetch(SCOREBOOK_API, { method: 'POST', body: JSON.stringify({ ...body, idToken: tok }) });
  const j = await r.json(); if (!j.ok) throw j; return j;
}

async function start() {
  show('scan');
  paper = PID ? await DB.get(`quiz/banks/${me}/papers/${PID}`) : null;
  if (!paper) { $('#xsTitle').textContent = 'ไม่พบชุดข้อสอบนี้'; $('#xsSub').textContent = 'เปิดจากหน้า สอบนอกตาราง → ข้อสอบกระดาษ'; $('#xsPick').hidden = $('#xsShot').hidden = true; return; }
  $('#xsTitle').textContent = paper.title;
  $('#xsSub').textContent = `${paper.className} · ${paper.n} ข้อ${paper.n > XMAX ? ` (กระดาษนี้มี ${XMAX} ข้อ)` : ''}`;
  await buildGroups();
  DB.on(`quiz/banks/${me}/papers/${PID}/results`, (v) => { results = v || {}; drawPick(); });
  DB.on(`quiz/banks/${me}/papers/${PID}/key`, (k) => { if (k) { paper.key = k; if (cur) drawRes(); } });
}

/* รายชื่อแยกห้อง เรียงตามเลขที่ (ลำดับในสมุดคะแนน) */
async function buildGroups() {
  const roster = paper.roster || {}, byCls = {};
  for (const sid of Object.keys(roster)) { const c = paper.rosterCls?.[sid] ?? (paper.classId || '_'); (byCls[c] ||= []).push(sid); }
  let book = null; try { book = (await bookApi({ action: 'classes' })).classes || null; } catch (e) { console.warn('classes', e); }
  const ids = (paper.clsSel?.length ? paper.clsSel : Object.keys(byCls)).filter((c) => byCls[c]?.length);
  groups = ids.map((c) => {
    const name = paper.classes?.[c] || paper.className || 'ห้อง';
    const bc = book?.find((k) => k.id === c);
    let list;
    if (bc) {
      const inSet = new Set(byCls[c]);
      list = (bc.students || []).map((s, i) => ({ sid: String(s.code || '').replace(/\D/g, ''), no: s.no ?? i + 1, name: s.name })).filter((s) => inSet.has(s.sid));
      for (const sid of byCls[c]) if (!list.some((s) => s.sid === sid)) list.push({ sid, no: list.length + 1, name: roster[sid] });
    } else list = byCls[c].sort().map((sid, i) => ({ sid, no: i + 1, name: roster[sid], guess: true }));
    return { id: c, name, list };
  }).sort((a, b) => a.name.localeCompare(b.name, 'th', { numeric: true }));
  cls = groups[0]?.id || '';
  $('#xsCls').innerHTML = groups.map((g) => `<option value="${esc(g.id)}">${esc(g.name)} (${g.list.length} คน)</option>`).join('');
  $('#xsCls').onchange = (e) => { cls = e.target.value; sel = ''; drawPick(); };
}

function drawPick() {
  const g = groups.find((x) => x.id === cls); if (!g) return;
  const done = Object.keys(results).filter((s) => paper.roster?.[s]).length, all = groups.reduce((a, x) => a + x.list.length, 0);
  $('#xsCount').textContent = `✅ ${done}/${all}`;
  $('#xsNums').innerHTML = g.list.map((s) => { const r = results[s.sid]; return `<button type="button" role="listitem" class="xs-n${r ? ((+r.score || 0) >= PASS_AT ? ' done pass' : ' done fail') : ''}${sel === s.sid ? ' on' : ''}" data-sid="${esc(s.sid)}" title="${esc(s.name)}"><b>${esc(s.no)}</b>${r ? `<small>${fmtS(+r.score || 0)}</small>` : ''}</button>`; }).join('');
  const s = sel && stu(sel), r = sel && results[sel];
  $('#xsWho').innerHTML = s ? `<b>เลขที่ ${esc(s.no)} · ${esc(s.name)}</b><small>${esc(s.sid)}${r ? ` · ตรวจแล้ว ${fmtS(+r.score || 0)} คะแนน (ถ่ายใหม่ = แทนที่)` : ''}</small>`
    : `เลือกเลขที่ของนักเรียนก่อนถ่ายรูป${g.list.some((x) => x.guess) ? '<small>⚠ โหลดเลขที่จากสมุดคะแนนไม่ได้ — เรียงตามเลขประจำตัวแทน ตรวจชื่อก่อนบันทึก</small>' : ''}`;
  $('#xsCamBtn').classList.toggle('off', !sel);
}
$('#xsNums').onclick = (e) => { const b = e.target.closest('[data-sid]'); if (!b) return; sel = b.dataset.sid; drawPick(); if (cur && cur.sid !== sel) { cur = null; $('#xsRes').hidden = true; } };

/* ───── ถ่ายรูป / อ่าน ───── */
for (const id of ['#xsFile', '#xsFile2']) $(id).onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!sel) return toast('เลือกเลขที่ของนักเรียนก่อน');
  const img = new Image(); img.src = URL.createObjectURL(f);
  try { await img.decode(); } catch { return toast('เปิดรูปไม่ได้'); }
  const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(img.src);
  $('#xsRes').hidden = false; $('#xsRes').innerHTML = '<p class="xs-busy">⏳ กำลังหาตารางและเครื่องหมายกากบาท…</p>';
  await new Promise((r) => setTimeout(r, 30));
  let r; try { r = readXSheet({ data: cx.getImageData(0, 0, w, h).data, w, h }, NQ()); } catch (err) { console.error(err); r = { ok: false }; }
  if (!r.ok) {
    cur = null;
    $('#xsRes').innerHTML = `<div class="xs-err"><b>หาตารางคำตอบไม่เจอ</b><p>ถ่ายใหม่ให้เห็น <b>แถบเลขข้อสีน้ำตาลครบทั้ง 4 แถว</b> (ข้อ 1–15, 16–30, 31–45, 46–60) ตรง ๆ ไม่เอียงมาก แสงพอ ไม่มีเงามือบัง</p></div>`;
    return;
  }
  const s = stu(sel);
  cur = { sid: sel, name: s?.name || paper.roster?.[sel] || '', no: s?.no, ans: r.ans.slice(0, NQ()), unsure: r.unsure.slice(0, NQ()), scores: r.scores, on: r.on, blocks: r.blocks, cv, edited: false };
  drawRes();
  $('#xsRes').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function drawRes() {
  const c = cur; if (!c) return;
  c.score = grade(c.ans);
  const ok = c.score >= PASS_AT, nUns = c.unsure.filter((u, i) => u && !c.fixed?.[i]).length, dup = c.ans.map((a, i) => (a === -2 ? i + 1 : 0)).filter(Boolean);
  const prev = results[c.sid];
  $('#xsRes').innerHTML = `
    <div class="sr-head"><div class="sr-who"><b>เลขที่ ${esc(c.no ?? '')} · ${esc(c.name)}</b><small>${esc(c.sid)}${prev ? ` · เดิม ${fmtS(+prev.score || 0)} คะแนน` : ''}</small></div>
      <div class="sr-score ${ok ? 'pass' : 'fail'}"><b>${fmtS(c.score)}</b><small>/ ${fmtS(total())} · ${ok ? 'ผ่าน' : 'ไม่ผ่าน'}</small></div></div>
    <p class="xs-legend"><span class="g">■ ถูก</span><span class="r">■ ผิด</span><span class="b">□ เฉลย</span><span class="o">□ ไม่แน่ใจ</span><span class="p">■ กาเกิน</span></p>
    <canvas id="xsCv" class="xs-cv" aria-label="ภาพตารางคำตอบที่ระบบอ่าน แตะช่องเพื่อแก้คำตอบ"></canvas>
    <p class="sr-tip">แตะช่องในภาพ หรือแตะข้อด้านล่าง เพื่อแก้คำตอบ</p>
    ${nUns ? `<div class="xs-warn">⚠ ระบบไม่แน่ใจ ${nUns} ข้อ (กรอบส้ม) — ดูภาพแล้วแก้ถ้าไม่ตรง</div>` : ''}
    ${dup.length ? `<div class="sr-dup">✋ กาเกิน 1 ช่อง ${dup.length} ข้อ — นับเป็นผิด: ข้อ ${dup.join(', ')}</div>` : ''}
    <div class="sr-grid">${c.ans.map((a, i) => { const k = paper.key[i]; const cl = a === -2 ? 'dup' : a < 0 ? 'blank' : k < 0 ? 'nk' : a === k ? 'ok' : 'bad'; return `<button type="button" class="sr-q ${cl}${c.unsure[i] && !c.fixed?.[i] ? ' uns' : ''}" data-q="${i}"><i>${i + 1}</i><b>${a >= 0 ? TH[a] : a === -2 ? 'เกิน' : '–'}</b><small>${k >= 0 && a !== k ? 'เฉลย ' + TH[k] : ''}</small></button>`; }).join('')}</div>
    <div class="sr-acts"><button class="btn green" id="xsSave">💾 บันทึกคะแนน</button><label class="btn light">📸 ถ่ายใหม่<input type="file" accept="image/*" capture="environment" id="xsFile3" hidden></label></div>`;
  paint();
  $('#xsSave').onclick = save;
  $('#xsFile3').onchange = $('#xsFile').onchange;
  $('#xsRes').querySelector('.sr-grid').onclick = (e) => { const b = e.target.closest('[data-q]'); if (!b) return; const i = +b.dataset.q, a = c.ans[i]; setAns(i, a < 0 ? 0 : a >= XCH - 1 ? -1 : a + 1); };
}
function setAns(i, a) { cur.ans[i] = a; cur.edited = true; (cur.fixed ||= {})[i] = true; drawRes(); }

/* วาดภาพตาราง (ครอบเฉพาะตาราง) + กรอบผลรายช่อง */
function paint() {
  const c = cur, cv = $('#xsCv'); if (!cv) return;
  const pts = c.blocks.flatMap((b) => [...b.left, ...b.right]);
  const x0 = Math.max(0, Math.min(...pts.map((p) => p[0])) - 70), x1 = Math.min(c.cv.width, Math.max(...pts.map((p) => p[0])) + 20);
  const y0 = Math.max(0, Math.min(...pts.map((p) => p[1])) - 20), y1 = Math.min(c.cv.height, Math.max(...pts.map((p) => p[1])) + 20);
  const W = Math.min(1100, x1 - x0), s = W / (x1 - x0), H = Math.round((y1 - y0) * s);
  cv.width = W; cv.height = H; c.view = { x0, y0, s };
  const g = cv.getContext('2d'); g.drawImage(c.cv, x0, y0, x1 - x0, y1 - y0, 0, 0, W, H);
  const P = (p) => [(p[0] - x0) * s, (p[1] - y0) * s];
  const quad = (q, col, lw, dash) => { g.beginPath(); q.map(P).forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.setLineDash(dash || []); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); g.setLineDash([]); };
  const fill = (q, col) => { g.beginPath(); q.map(P).forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = col; g.fill(); };
  for (let i = 0; i < c.ans.length; i++) {
    const bl = c.blocks[Math.floor(i / XROWS)]; if (!bl) continue;
    const r = i % XROWS, a = c.ans[i], k = paper.key[i], q = (ch) => cellQuad(bl, r, ch);
    if (a === -2) { c.scores[i].forEach((v, ch) => { if (v >= c.on * 0.8) { fill(q(ch), 'rgba(162,28,175,.22)'); quad(q(ch), '#A21CAF', 3); } }); }
    else if (a >= 0) { const good = k < 0 || a === k; fill(q(a), good ? 'rgba(22,163,74,.22)' : 'rgba(225,29,72,.22)'); quad(q(a), good ? '#16A34A' : '#E11D48', 3); }
    if (k >= 0 && a !== k) quad(q(k), '#0EA5E9', 3, [6, 4]);
    if (c.unsure[i] && !c.fixed?.[i]) { const row = [q(0)[0], q(XCH - 1)[1], q(XCH - 1)[2], q(0)[3]]; quad(row, '#F59E0B', 3, [3, 3]); }
  }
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

async function save() {
  const c = cur; if (!c) return;
  const b = $('#xsSave'); b.disabled = true; b.textContent = 'กำลังบันทึก…';
  try {
    const ans = Array.from({ length: paper.n }, (_, i) => (i < c.ans.length ? c.ans[i] : -1));
    await DB.set(`quiz/banks/${me}/papers/${PID}/results/${c.sid}`, { sid: c.sid, name: c.name, ans, score: c.score, at: Date.now(), src: 'xmark', picked: true, ...(c.edited ? { edited: true } : {}) });
    toast(`💾 บันทึกแล้ว · เลขที่ ${c.no ?? ''} ได้ ${fmtS(c.score)} คะแนน`);
    // ไปเลขที่ถัดไปที่ยังไม่ได้ตรวจ
    const g = groups.find((x) => x.id === cls), idx = g ? g.list.findIndex((s) => s.sid === c.sid) : -1;
    const next = g?.list.slice(idx + 1).find((s) => !results[s.sid] && s.sid !== c.sid);
    sel = next?.sid || ''; cur = null; $('#xsRes').hidden = true; drawPick();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) { console.error(e); toast('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'); b.disabled = false; b.textContent = '💾 บันทึกคะแนน'; }
}

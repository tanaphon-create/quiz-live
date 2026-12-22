// ข้อสอบกระดาษ (จอครู): เลือกชุดข้อสอบ + ห้อง → พิมพ์ข้อสอบ/กระดาษคำตอบ (แผ่นเดียวกันทั้งห้อง: นักเรียนฝนเลขประจำตัว + กากบาทคำตอบ) → สแกนตรวจด้วยกล้อง → ผล/บันทึกลงสมุดคะแนน
// เก็บที่ quiz/banks/{uid}/papers/{pid} (เฉพาะครู) · ผลสแกนอยู่ใน papers/{pid}/results/{sid}
import { $, esc, toast } from './ui.js';
import { toTrash, openTrash } from './trash.js';
import { TH, MAXQ, sheetHtml3, idLenOf, SHEET_CSS, FMT, fmtOf, layout3 } from './omr.js?v=20261222a';

const CATS = { quiz: 'สอบย่อย', mid: 'สอบกลางภาค', final: 'สอบปลายภาค', work: 'งาน/การบ้าน', ex: 'แบบฝึกหัด', att: 'จิตพิสัย' };
let brand = { school: '', logo: '' };   // หัวกระดาษคำตอบ: ชื่อโรงเรียน + โลโก้ (quiz/banks/{uid}/settings/sheetBrand)
let X = null, papers = {}, classes = null, view = { open: '' }, mode = 'sheet', draft = { n: 20, nc: 4, key: Array(20).fill(-1) }, keyEdit = null;
// เฉลยแบบพิมพ์เร็ว: ก ข ค ง / a b c d / 1 2 3 4 · ขีด/? = ยังไม่ใส่
const parseKey = (txt, n, nch) => { const out = []; for (const ch of String(txt).replace(/[\s,.|/]/g, '')) { const k = 'กขคงจ'.indexOf(ch) >= 0 ? 'กขคงจ'.indexOf(ch) : 'abcde'.indexOf(ch.toLowerCase()) >= 0 ? 'abcde'.indexOf(ch.toLowerCase()) : '12345'.indexOf(ch) >= 0 ? '12345'.indexOf(ch) : ch === '-' || ch === '?' ? -1 : null; if (k !== null) out.push(k); } return Array.from({ length: n }, (_, i) => (out[i] != null && out[i] < (nch[i] || 4) ? out[i] : -1)); };
// คะแนน: ข้อละ 1 หรือ ข้อละ 0.5 (= คะแนนรวม ÷ 2)
const ptsOf = (p) => (+p?.pts === 0.5 ? 0.5 : 1);
const fmtS = (v) => (Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1));
const scoreOf = (p, key, ans) => key.reduce((a, k, i) => a + (k >= 0 && ans?.[i] === k ? 1 : 0), 0) * ptsOf(p);
const keyTxt = (key) => key.map((k) => (k >= 0 ? TH[k] : '-')).join('');
function keyGrid(key, nch, id) {
  return `<div class="pp-kgrid" data-kgrid="${id}">${key.map((k, i) => `<div class="kq${k < 0 ? ' miss' : ''}"><i>${i + 1}</i>${Array.from({ length: nch[i] || 4 }, (_, c) => `<button type="button" class="${k === c ? 'on' : ''}" data-kq="${i}" data-kc="${c}">${TH[c]}</button>`).join('')}</div>`).join('')}</div>`;
}
const subjOf = (s) => String(s?.subject || '').trim() || 'ไม่ระบุวิชา';
/* ── รายชื่อ: ทุกห้องที่สอน (จากสมุดคะแนน) · นักเรียนเขียนชั้นเอง ระบบรู้ห้องจากเลขประจำตัว ── */
const ALL_CLS = 'ทุกห้องที่สอน';
function allRoster(sel) {
  const roster = {}, rosterCls = {}, cmap = {};
  for (const c of (classes || []).filter((c) => !sel || sel.includes(c.id))) {
    cmap[c.id] = String(c.name || '').slice(0, 40);
    for (const s of c.students || []) { const k = String(s.code || '').replace(/\D/g, ''); if (k) { roster[k] = String(s.name || '').slice(0, 60); rosterCls[k] = c.id; } }
  }
  return { roster, rosterCls, classes: cmap };
}
const clsIdOf = (p, sid) => p.rosterCls?.[sid] ?? p.classId ?? '';
const clsNameOf = (p, sid) => p.classes?.[clsIdOf(p, sid)] || (p.rosterCls ? '' : p.className) || '';
// ชุดที่เลือกห้องไว้ = ทุกคนในห้องที่เลือก · ชุดเก่า (ทุกห้อง): เฉพาะห้องที่มีคนส่งแล้ว — เรียงตามห้อง แล้วเลขประจำตัว
function activeRoster(p) {
  const res = p.results || {}, act = new Set(Object.keys(res).map((s) => clsIdOf(p, s))), all = Object.entries(p.roster || {});
  const list = p.clsSel || !act.size ? all : all.filter(([s]) => act.has(clsIdOf(p, s)));
  return list.sort((a, b) => clsNameOf(p, a[0]).localeCompare(clsNameOf(p, b[0]), 'th', { numeric: true }) || a[0].localeCompare(b[0]));
}
/* ── เลือกห้องที่เข้าสอบ: ระบบใช้ตรวจ/เช็คชื่อ/บันทึกคะแนน · ไม่พิมพ์บนกระดาษ (นักเรียนเขียนชั้นเอง) ── */
const clsLabel = (sel) => (!classes?.length || sel.length === classes.length ? ALL_CLS : sel.map((id) => classes.find((c) => c.id === id)?.name || id).join(', '));
function clsPick(pre, sel = []) {
  if (!classes?.length) return `<p class="hint pp-roster">${rosterInfo()}</p>`;
  const on = new Set(sel), n = classes.filter((c) => on.has(c.id)).reduce((t, c) => t + (c.students || []).length, 0);
  return `<div class="field pp-cls" id="${pre}Cls"><span>🏫 ห้องที่เข้าสอบชุดนี้ <small class="muted">(ระบบใช้ตรวจ เช็คชื่อ และบันทึกคะแนน — ไม่แสดงบนกระดาษ)</small></span>
    <div class="pp-chips">${classes.map((c) => `<label class="pp-chip"><input type="checkbox" data-cls="${esc(c.id)}" ${on.has(c.id) ? 'checked' : ''}><span>${esc(c.name)} <small>${(c.students || []).length}</small></span></label>`).join('')}
    <button type="button" class="btn light sm" data-clsall="${pre}">${on.size === classes.length ? 'ล้าง' : 'เลือกทุกห้อง'}</button></div>
    <small class="muted" data-clsn>${on.size ? `เลือก ${on.size} ห้อง · ${n} คน` : '⚠️ ยังไม่ได้เลือกห้อง'}</small></div>`;
}
const readPick = (pre) => [...document.querySelectorAll(`#${pre}Cls [data-cls]:checked`)].map((i) => i.dataset.cls);
function pickCount(box) {
  const sel = [...box.querySelectorAll('[data-cls]:checked')].map((i) => i.dataset.cls), n = classes.filter((c) => sel.includes(c.id)).reduce((t, c) => t + (c.students || []).length, 0);
  box.querySelector('[data-clsn]').textContent = sel.length ? `เลือก ${sel.length} ห้อง · ${n} คน` : '⚠️ ยังไม่ได้เลือกห้อง';
  box.querySelector('[data-clsall]').textContent = sel.length === classes.length ? 'ล้าง' : 'เลือกทุกห้อง';
}
const rosterInfo = () => { if (classes === null) return 'กำลังโหลดรายชื่อจากสมุดคะแนน…'; if (!classes.length) return '⚠️ โหลดรายชื่อจากสมุดคะแนนไม่ได้'; const n = classes.reduce((t, c) => t + (c.students || []).length, 0); return `👥 ใช้รายชื่อ <b>ทุกห้องที่สอน</b> ${classes.length} ห้อง · ${n} คน (จากสมุดคะแนน) — นักเรียนเขียนชั้นเอง ระบบรู้ห้องจากเลขประจำตัว`; };
/* ── หัวกระดาษ: ประเภทการสอบ · วิชา · ภาคเรียน/ปีการศึกษา · เวลา · ตัวชี้วัด ── */
const curAY = () => { const d = new Date(), m = d.getMonth(), be = d.getFullYear() + 543; return m < 4 ? { year: String(be - 1), term: '2' } : m < 10 ? { year: String(be), term: '1' } : { year: String(be), term: '2' }; };
const EXAM_TYPES = ['สอบกลางภาค', 'สอบปลายภาค', 'สอบย่อยครั้งที่ 1', 'สอบย่อยครั้งที่ 2', 'สอบก่อนเรียน', 'สอบหลังเรียน', 'สอบแก้ตัว'];
function headFields(p = {}, pre = 'pp', bank = false) {
  const ay = curAY(), term = p.term || ay.term;
  return `<div class="ex-grid2">
    <label class="field"><span>ประเภทการสอบ</span><input class="input" id="${pre}Title" maxlength="80" list="examTypes" value="${esc(p.title || '')}" placeholder="${bank ? 'เว้นว่าง = ใช้ชื่อชุดข้อสอบ' : 'เช่น สอบกลางภาค'}"></label>
    <label class="field"><span>รายวิชา (ชื่อวิชา)</span><input class="input" id="${pre}Subj" maxlength="60" list="subjList" value="${esc(p.subject || '')}" placeholder="${bank ? 'เว้นว่าง = ใช้วิชาของชุดข้อสอบ' : 'เช่น ประวัติศาสตร์สากล'}"></label>
    <label class="field"><span>รหัสวิชา</span><input class="input" id="${pre}SCode" maxlength="20" value="${esc(p.subjCode || '')}" placeholder="เช่น ส32104"></label>
    <label class="field"><span>การให้คะแนน</span><select class="input" id="${pre}Pts"><option value="1" ${ptsOf(p) === 1 ? 'selected' : ''}>ข้อละ 1 คะแนน</option><option value="0.5" ${ptsOf(p) === 0.5 ? 'selected' : ''}>หาร 2 (ข้อละ 0.5 คะแนน)</option></select></label>
    <label class="field"><span>ภาคเรียน</span><select class="input" id="${pre}Term">${[['1', 'ภาคเรียนที่ 1'], ['2', 'ภาคเรียนที่ 2'], ['3', 'ภาคเรียนฤดูร้อน']].map(([v, t]) => `<option value="${v}" ${term === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="field"><span>ปีการศึกษา</span><input class="input" id="${pre}Year" inputmode="numeric" maxlength="4" value="${esc(p.year || ay.year)}"></label>
    <label class="field"><span>เวลาสอบ (นาที · ไม่บังคับ)</span><input class="input" id="${pre}Min" type="number" min="0" max="600" value="${p.minutes || ''}" placeholder="เช่น 60"></label>
  </div>
  <label class="field"><span>ตัวชี้วัดที่ออกสอบ (ไม่บังคับ · แสดงบนหัวกระดาษ)</span><textarea class="input" id="${pre}Ind" rows="2" maxlength="300" placeholder="เช่น ส 4.2 ม.4-6/1 วิเคราะห์อิทธิพลของอารยธรรมโบราณ, ส 4.2 ม.4-6/2 …">${esc(p.indicators || '')}</textarea></label>
  <datalist id="examTypes">${EXAM_TYPES.map((v) => `<option value="${v}">`).join('')}</datalist>`;
}
const readHead = (pre = 'pp') => {
  const v = (k) => (document.getElementById(pre + k)?.value || '').trim();
  // พิมพ์ "ส32104 ประวัติศาสตร์สากล" ในช่องวิชา → แยกรหัสให้เอง
  let subject = v('Subj'), subjCode = v('SCode'); const m = /^([ก-ฮA-Za-z]{1,2}\s?\d{4,5})\s+(.+)$/.exec(subject); if (m && !subjCode) { subjCode = m[1]; subject = m[2]; }
  return { title: v('Title'), subject, subjCode, pts: v('Pts') === '0.5' ? 0.5 : 1, term: v('Term') || '1', year: v('Year').replace(/\D/g, '').slice(0, 4), minutes: Math.max(0, Math.min(600, +v('Min') || 0)), indicators: v('Ind').slice(0, 300) };
};
const usableQ = (q) => q && String(q.text || '').trim() && (q.choices || []).filter((c) => String(c ?? '').trim()).length >= 2;

export function initPaper(ctx) { X = ctx; X.box.addEventListener('click', onClick); X.box.addEventListener('change', onChange); }
export async function renderPaper(reload = true) {
  if (!X) return;
  if (reload) { const [ps, br] = await Promise.all([X.DB.get(`quiz/banks/${X.me()}/papers`), X.DB.get(`quiz/banks/${X.me()}/settings/sheetBrand`).catch(() => null)]); papers = ps || {}; brand = { school: br?.school || '', logo: br?.logo || '' }; }
  if (!classes) X.bookApi({ action: 'classes' }).then((j) => { classes = j.classes || []; draw(); }).catch(() => { classes = []; draw(); });
  draw();
}
function draw() {
  const sets = Object.values(X.sets()).filter((s) => (s.questions || []).some(usableQ));
  const subs = [...new Set(sets.map(subjOf))].sort((a, b) => a.localeCompare(b, 'th'));
  const list = Object.entries(papers).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  X.box.innerHTML = `<div class="bk-head"><div><h2>🖨 ข้อสอบกระดาษ · สแกนตรวจด้วยกล้อง</h2><p class="muted">พิมพ์กระดาษคำตอบ <b>แบบเดียวกันทั้งห้อง</b> (พิมพ์ 1 แผ่นไปถ่ายเอกสารได้) → นักเรียนเขียน+ฝนเลขประจำตัวเอง แล้ว<b>ฝนวงกลม</b>คำตอบ → ครูสแกนด้วยมือถือ ตรวจและบันทึกคะแนนทันที</p></div>
      <button type="button" class="btn light sm" data-pp="trash">🗑 ถังขยะ</button>
      <a class="btn light sm pp-xs-link" href="xscan.html" target="_blank" rel="noopener" title="กระดาษคำตอบแบบกากบาท 60 ข้อ (ซื้อจากร้าน) — เลือกรายวิชา/ห้องจากสมุดคะแนน แล้วถ่ายรูปตรวจ">✍️ ตรวจกระดาษกากบาท</a>
      <button type="button" class="pp-brand-btn" data-ppbrand title="ตั้งค่าชื่อโรงเรียนและโลโก้บนหัวกระดาษคำตอบ">${/^data:image\//.test(brand.logo) ? `<img src="${brand.logo}" alt="">` : '<i>🏫</i>'}<span><b>หัวกระดาษคำตอบ</b><small>${brand.school ? esc(brand.school) : 'ใส่ชื่อโรงเรียน + โลโก้'}</small></span><em>ตั้งค่า</em></button></div>
    <form class="pp-new" id="ppNew">
      <h3>＋ สร้างชุดข้อสอบกระดาษ</h3>
      <div class="seg pp-mode" role="group" aria-label="แบบการสร้าง">
        <button type="button" data-ppmode="sheet" class="${mode === 'sheet' ? 'on' : ''}">📄 กระดาษคำตอบอย่างเดียว (ใส่เฉลยเอง)</button>
        <button type="button" data-ppmode="bank" class="${mode === 'bank' ? 'on' : ''}">📚 ใช้ชุดข้อสอบจากคลัง</button>
      </div>
      <div class="pp-sheettype"><span>ชนิดกระดาษคำตอบที่นักเรียนใช้</span><div class="seg" role="group" aria-label="ชนิดกระดาษคำตอบ">
        ${Object.entries(FMT).map(([k, f]) => `<button type="button" data-ppsheet="${k}" aria-pressed="${sheetType === k}" class="${sheetType === k ? 'on' : ''}">${mini(k)}<b>${f.name}</b><small>${f.sub} · ไม่เกิน ${f.max} ข้อ</small></button>`).join('')}
        <button type="button" data-ppsheet="x" aria-pressed="${sheetType === 'x'}" class="${sheetType === 'x' ? 'on' : ''}">${mini('x')}<b>แถบน้ำตาล (ซื้อจากร้าน)</b><small>กากบาท ✕ · ไม่เกิน 60 ข้อ</small></button>
      </div></div>
      ${mode === 'sheet' ? `<p class="hint">ใช้กับข้อสอบที่ครูมีอยู่แล้ว (ข้อสอบกระดาษ/สไลด์) — ระบบทำกระดาษคำตอบ (แผ่นเดียวกันทั้งห้อง) + สแกนตรวจ · เฉลยใส่ตอนนี้หรือใส่ภายหลังก็ได้</p>
      ${headFields(saved.head)}
      <div class="ex-grid2">
        <label class="field"><span>จำนวนข้อ (1–${maxN()})</span><input class="input" type="number" id="ppN" min="1" max="${maxN()}" value="${draft.n}"></label>
        <label class="field"><span>จำนวนตัวเลือกต่อข้อ</span><select class="input" id="ppNC">${[5, 4, 3, 2].map((v) => `<option value="${v}" ${draft.nc === v ? 'selected' : ''}>${v} ตัวเลือก (${TH.slice(0, v).join(' ')})</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>🔑 เฉลย — พิมพ์เร็ว (ก ข ค ง จ หรือ 1 2 3 4 5 · ขีด - = ยังไม่ใส่) หรือกดเลือกด้านล่าง</span><input class="input pp-ktxt" id="ppKeyTxt" value="${esc(keyTxt(draft.key))}" autocomplete="off" spellcheck="false"></label>
      ${keyGrid(draft.key, Array(draft.n).fill(draft.nc), 'new')}
      ${clsPick('pp', saved.cls)}
      <div class="row end"><button class="btn gold" id="ppCreate" ${classes?.length ? '' : 'disabled'}>＋ สร้างกระดาษคำตอบ</button></div>` : `
      <div class="ex-grid2" style="grid-template-columns:1fr">
        <label class="field"><span>ชุดข้อสอบ (จากคลังข้อสอบ)</span><select class="input" id="ppSet" required>${subs.map((g) => `<optgroup label="📘 ${esc(g)}">${sets.filter((s) => subjOf(s) === g).map((s) => `<option value="${esc(s.id)}">${esc(s.title)} (${s.questions.filter(usableQ).length} ข้อ)</option>`).join('')}</optgroup>`).join('') || '<option value="">— ยังไม่มีชุดข้อสอบ —</option>'}</select></label>
      </div>
      ${clsPick('pp', saved.cls)}
      ${headFields(saved.head, 'pp', true)}
      <p class="hint">ข้อสอบไม่เกิน ${maxN()} ข้อ ตามรูปแบบกระดาษที่เลือก</p>
      <div class="row end"><button class="btn gold" id="ppCreate" ${sets.length && classes?.length ? '' : 'disabled'}>＋ สร้าง</button></div>`}
    </form>
    ${list.length ? `<div class="pp-list">${list.map(([pid, p]) => card(pid, p)).join('')}</div>` : '<p class="bk-empty">ยังไม่มีชุดข้อสอบกระดาษ</p>'}`;
  if (view.open) drawQr(view.open);
}
/* ── สร้างแบบกระดาษคำตอบอย่างเดียว ── */
async function createSheet() {
  readDraft();
  if (!classes?.length) return toast('โหลดรายชื่อจากสมุดคะแนนไม่ได้ — ลองรีเฟรช');
  const sel = readPick('pp'); if (!sel.length) { document.getElementById('ppCls')?.scrollIntoView({ block: 'center' }); return toast('เลือกห้องที่เข้าสอบอย่างน้อย 1 ห้อง'); }
  const head = readHead(), title = head.title || `สอบ ${draft.n} ข้อ`, miss = draft.key.filter((k) => k < 0).length;
  if (miss && !confirm(`ยังไม่ได้ใส่เฉลย ${miss} ข้อ\nสร้างไปก่อนได้ — พิมพ์กระดาษคำตอบได้เลย แล้วกด “🔑 แก้เฉลย” ภายหลัง (ข้อที่ยังไม่มีเฉลยจะยังไม่นับคะแนน)`)) return;
  const R = allRoster(sel), roster = R.roster;
  const pid = 'p' + Date.now().toString(36);
  const rec = { ...head, title, sheetOnly: true, ...typeRec(), sheetV: 3, idLen: idLenOf({ roster: allRoster().roster }), classId: '', className: clsLabel(sel), clsSel: sel, ...R, n: draft.n, key: draft.key.slice(), nch: Array(draft.n).fill(draft.nc), createdAt: Date.now() };
  $('#ppCreate').disabled = true;
  try { await X.DB.set(`quiz/banks/${X.me()}/papers/${pid}`, rec); papers[pid] = rec; view.open = pid; saved = {}; draft = { n: 20, nc: 4, key: Array(20).fill(-1) }; draw(); toast('สร้างแล้ว — กด “🖨 พิมพ์กระดาษคำตอบ” ได้เลย (แผ่นเดียวกันทั้งห้อง)', 4000); }
  catch (err) { console.error(err); toast('สร้างไม่สำเร็จ ลองใหม่อีกครั้ง'); $('#ppCreate').disabled = false; }
}
/* ── แก้หัวกระดาษ (ชุดที่สร้างไว้แล้ว) ── */
function openHeadDlg(pid, p) {
  let dlg = document.getElementById('ppHeadDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'ppHeadDlg'; dlg.className = 'ex-dlg pp-kdlg'; document.body.append(dlg); dlg.addEventListener('click', onClick); dlg.addEventListener('change', onChange); }
  dlg.innerHTML = `<h3>✏️ หัวกระดาษคำตอบ · ${esc(p.className)}</h3><p class="muted">แก้แล้วกด “🖨 พิมพ์กระดาษคำตอบ” ใหม่ — ผลที่สแกนไปแล้วไม่เปลี่ยน</p>
    ${headFields(p, 'hd')}
    ${clsPick('hd', p.clsSel || (p.className === ALL_CLS ? (classes || []).map((c) => c.id) : p.classId ? [p.classId] : []))}
    <div class="row end"><button type="button" class="btn light" id="hdX">ยกเลิก</button><button type="button" class="btn gold" id="hdSave">💾 บันทึก</button></div>`;
  dlg.querySelector('#hdX').onclick = () => dlg.close();
  dlg.querySelector('#hdSave').onclick = async () => {
    const h = readHead('hd'); if (!h.title) h.title = p.title;
    const up = { ...h }, re = ptsOf(h) !== ptsOf(p);
    if (classes?.length && document.getElementById('hdCls')) {
      const sel = readPick('hd'); if (!sel.length) return toast('เลือกห้องที่เข้าสอบอย่างน้อย 1 ห้อง');
      const R = allRoster(sel), out = Object.keys(p.results || {}).filter((s) => !R.roster[s]);
      if (out.length && !confirm(`มีผลสแกนของนักเรียนนอกห้องที่เลือก ${out.length} คน — ผลยังเก็บไว้ แต่จะไม่แสดง/ไม่บันทึกลงสมุดคะแนน\nดำเนินการต่อ?`)) return;
      Object.assign(h, R, { clsSel: sel, className: clsLabel(sel) }); Object.assign(up, h);
    }
    if (re) for (const [sid, r] of Object.entries(p.results || {})) up[`results/${sid}/score`] = scoreOf(h, p.key, r.ans);
    try { await X.DB.update(`quiz/banks/${X.me()}/papers/${pid}`, up); Object.assign(p, h); if (re) for (const [sid, r] of Object.entries(p.results || {})) r.score = up[`results/${sid}/score`]; dlg.close(); draw(); toast('💾 บันทึกหัวกระดาษแล้ว'); }
    catch (err) { console.error(err); toast('บันทึกไม่สำเร็จ ลองใหม่'); }
  };
  dlg.showModal();
}
/* ── แก้เฉลยภายหลัง + ตรวจใหม่ทุกแผ่นที่สแกนไปแล้ว ── */
function openKeyDlg(pid, p) {
  keyEdit = { pid, p, key: p.key.slice() };
  let dlg = document.getElementById('ppKeyDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'ppKeyDlg'; dlg.className = 'ex-dlg pp-kdlg'; document.body.append(dlg); dlg.addEventListener('click', onClick); dlg.addEventListener('change', onChange); }
  drawKeyDlg(); dlg.showModal();
}
function drawKeyDlg() {
  const { p, key } = keyEdit, n = Object.keys(p.results || {}).length;
  document.getElementById('ppKeyDlg').innerHTML = `<h3>🔑 แก้เฉลย · ${esc(p.title)}</h3>
    <p class="muted">${n ? `บันทึกแล้วระบบจะ <b>ตรวจใหม่ทั้ง ${n} แผ่น</b> ที่สแกนไปแล้วให้เอง` : 'ยังไม่มีแผ่นที่สแกน'} · ข้อที่ยังไม่มีเฉลยไม่นับคะแนน</p>
    <label class="field"><span>พิมพ์เร็ว (ก ข ค ง จ หรือ 1 2 3 4 5 · - = ยังไม่ใส่)</span><input class="input pp-ktxt" id="kdTxt" value="${esc(keyTxt(key))}" autocomplete="off" spellcheck="false"></label>
    ${keyGrid(key, p.nch, 'dlg')}
    <div class="row end"><button type="button" class="btn light" id="kdX">ยกเลิก</button><button type="button" class="btn gold" id="kdSave">💾 บันทึกเฉลย${n ? ' และตรวจใหม่' : ''}</button></div>`;
  document.getElementById('kdX').onclick = () => { document.getElementById('ppKeyDlg').close(); keyEdit = null; };
  document.getElementById('kdSave').onclick = saveKey;
}
async function saveKey() {
  const { pid, p, key } = keyEdit, up = { key };
  for (const [sid, r] of Object.entries(p.results || {})) up[`results/${sid}/score`] = scoreOf(p, key, r.ans);
  try {
    await X.DB.update(`quiz/banks/${X.me()}/papers/${pid}`, up);
    p.key = key; for (const [sid, r] of Object.entries(p.results || {})) r.score = up[`results/${sid}/score`];
    document.getElementById('ppKeyDlg').close(); keyEdit = null; draw(); toast('💾 บันทึกเฉลยแล้ว' + (Object.keys(p.results || {}).length ? ' — ตรวจใหม่ทุกแผ่นเรียบร้อย' : ''), 3500);
  } catch (err) { console.error(err); toast('บันทึกไม่สำเร็จ ลองใหม่'); }
}
const keyMissing = (p) => (p.key || []).filter((k) => k < 0).length;
function card(pid, p) {
  const res = p.results || {}, done = Object.keys(res).length, total = activeRoster(p).length;
  const avg = done ? Object.values(res).reduce((a, r) => a + (r.score || 0), 0) / done : 0;
  const open = view.open === pid;
  return `<article class="pp-card${open ? ' open' : ''}">
    <div class="pp-top"><div><b>📄 ${esc(p.title)}${p.xsheet ? ' <span class="pp-tag xs">🟫 กระดาษกากบาทแถบน้ำตาล</span>' : p.sheetOnly ? ' <span class="pp-tag">กระดาษคำตอบอย่างเดียว</span>' : ''}${!p.xsheet && fmtOf(p) !== 'std' ? ` <span class="pp-tag xs">${FMT[fmtOf(p)].ic} ${FMT[fmtOf(p)].name}</span>` : ''}${keyMissing(p) ? ` <span class="pp-tag warn">🔑 ยังไม่ใส่เฉลย ${keyMissing(p)} ข้อ</span>` : ''}</b><small>📘 ${esc(subjOf(p))} · 🏫 ${esc(p.className)} · ${p.n} ข้อ${ptsOf(p) === 0.5 ? ' (หาร 2)' : ''}${p.year ? ` · ${p.term === '3' ? 'ฤดูร้อน' : 'ภาค ' + esc(p.term)}/${esc(p.year)}` : ''} · ${new Date(p.createdAt).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</small></div>
      <div class="pp-stat"><b>${done}</b>/${total} ตรวจแล้ว${done ? ` · เฉลี่ย ${avg.toFixed(1)}/${fmtS(p.n * ptsOf(p))}` : ''}<div class="rm-bar"><i style="width:${total ? (done / total) * 100 : 0}%"></i></div></div></div>
    <div class="pp-acts">
      ${p.questions ? `<button class="btn light sm" data-pp="paper" data-id="${pid}">🖨 พิมพ์ข้อสอบ</button>` : ''}
      ${p.xsheet ? '' : `<button class="btn light sm" data-pp="head" data-id="${pid}">✏️ หัวกระดาษ</button>`}
      <button class="btn light sm" data-pp="key" data-id="${pid}">🔑 แก้เฉลย</button>
      ${p.xsheet ? '' : `<button class="btn light sm" data-pp="sheets" data-id="${pid}">🖨 พิมพ์กระดาษคำตอบ</button>`}
      <a class="btn gold sm" href="${scanUrl(pid, pageOf(p))}" target="_blank" rel="noopener">📷 สแกนตรวจ${p.xsheet ? ' (กากบาท)' : ''}</a>
      ${p.xsheet || canX(p) ? `<button class="btn light sm" data-pp="swap" data-id="${pid}" title="เปลี่ยนชนิดกระดาษคำตอบของชุดนี้">🔁 ${p.xsheet ? 'ใช้กระดาษของระบบ' : 'ใช้กระดาษกากบาทแทน'}</button>` : ''}
      <button class="btn light sm" data-pp="toggle" data-id="${pid}">${open ? '▲ ซ่อนผล' : '📊 ผลคะแนน / เช็คชื่อ'}</button>
      <button class="btn green sm" data-pp="book" data-id="${pid}" ${done ? '' : 'disabled'}>💾 บันทึกลงสมุดคะแนน</button>
      <button class="btn light sm ex-danger" data-pp="del" data-id="${pid}" title="ลบ">🗑</button>
    </div>
    ${open ? detail(pid, p) : ''}</article>`;
}
// ชุดที่ใช้กระดาษกากบาท (แถบน้ำตาล) → หน้าตรวจกากบาท · ชุดอื่น → หน้าสแกนกระดาษของระบบ
const pageOf = (p) => (p?.xsheet ? 'xscan.html' : 'scan.html');
const canX = (p) => (p.n || 0) <= 60 && (p.nch || []).every((c) => c <= 5);
let sheetType = (() => { try { const v = localStorage.getItem('pp.sheetType'); return v === 'x' || FMT[v] ? v : 'std'; } catch { return 'std'; } })();
// จำนวนข้อสูงสุดของรูปแบบที่เลือก · ค่าที่เก็บลงชุดข้อสอบ (std ไม่ต้องเก็บ)
const maxN = () => (sheetType === 'x' ? 60 : FMT[sheetType].max);
const typeRec = () => (sheetType === 'x' ? { xsheet: true } : sheetType === 'std' ? {} : { fmt: sheetType });
/* ภาพย่อของแต่ละรูปแบบ วาดจากตำแหน่งจริงที่พิมพ์ */
function mini(type) {
  if (type === 'x') return `<svg viewBox="0 0 210 297" aria-hidden="true"><rect width="210" height="297" fill="#fff"/>${[0, 1, 2, 3].map((r) => `<rect x="14" y="${70 + r * 54}" width="182" height="9" fill="#B08968"/>${Array.from({ length: 5 }, (_, k) => `<path d="M14 ${86 + r * 54 + k * 7}H196" stroke="#C9B29B" stroke-width="1.6"/>`).join('')}`).join('')}<path d="M20 20H150M20 34H120" stroke="#999" stroke-width="4"/></svg>`;
  const L = layout3(Array(Math.min(FMT[type].max, type === 'std' || type === 'cross' ? 40 : FMT[type].max)).fill(4), 5, type), on = (q, k) => k === (q * 7 + 1) % 4;
  const one = `<rect width="210" height="297" fill="#fff"/>${[[8, 8], [192, 8], [8, 279], [192, 279]].map(([x, y]) => `<rect x="${x}" y="${y}" width="10" height="10"/>`).join('')}<rect x="170" y="22" width="26" height="26" fill="#777"/><path d="M22 18H130M22 32H110" stroke="#999" stroke-width="4"/><path d="M16 50H194" stroke="#000" stroke-width="2"/><rect x="${L.idX}" y="61" width="${L.idW}" height="62" fill="#EFEDF7" stroke="#888"/><rect x="${L.idX + L.idW + 4}" y="61" width="${190 - L.idX - L.idW}" height="62" fill="none" stroke="#aaa"/>
    ${L.qs.map((q) => q.box.map((b) => (L.cross ? `<rect x="${b.x - L.r}" y="${b.y - L.r}" width="${2 * L.r}" height="${2 * L.r}" fill="none" stroke="#777" stroke-width=".8"/>${on(q.q, b.k) ? `<path d="M${b.x - 2} ${b.y - 2}l4 4m0-4l-4 4" stroke="#3B2FA0" stroke-width="1.3"/>` : ''}` : `<circle cx="${b.x}" cy="${b.y}" r="${L.r}" fill="${on(q.q, b.k) ? '#3B2FA0' : 'none'}" stroke="#777" stroke-width=".8"/>`)).join('')).join('')}`;
  return type === 'half' ? `<svg viewBox="0 0 428 297" class="w2" aria-hidden="true">${one}<g transform="translate(218 0)">${one}</g><path d="M214 0V297" stroke="#888" stroke-width="2" stroke-dasharray="8 6"/></svg>` : `<svg viewBox="0 0 210 297" aria-hidden="true">${one}</svg>`;
}
const scanUrl = (pid, page = 'scan.html') => { const u = new URL(page, location.href); u.search = ''; u.searchParams.set('p', pid); if (X.DB.mode === 'local' && new URLSearchParams(location.search).has('local')) u.searchParams.set('local', '1'); return u.href; };
// เกณฑ์ผ่าน: ได้ 10 คะแนนขึ้นไป = ผ่าน (เขียว) · น้อยกว่า = ไม่ผ่าน (แดง)
export const PASS_AT = 10;
const passed = (r) => (+r.score || 0) >= PASS_AT;
function detail(pid, p) {
  const res = p.results || {}, roster = activeRoster(p);
  const doneR = roster.map(([sid]) => res[sid]).filter(Boolean), nPass = doneR.filter(passed).length;
  const byCls = {}; for (const [sid] of roster) { const c = clsNameOf(p, sid) || '-'; (byCls[c] ||= [0, 0])[1]++; if (res[sid]) byCls[c][0]++; }
  const right = p.key.map((k, i) => Object.values(res).filter((r) => k >= 0 && r.ans?.[i] === k).length), done = Object.keys(res).length || 1;
  return `<div class="pp-detail">
    <div class="pp-scanqr"><div id="ppQr-${pid}" class="pp-qr"></div><div><b>📱 เปิดหน้าสแกนบนมือถือครู</b><small>${p.xsheet ? 'สแกน QR นี้ด้วยกล้องมือถือ (ต้องล็อกอินบัญชีครู) → เลือกชั้น → ส่องกระดาษกากบาททีละแผ่นตามลำดับเลขที่ — ระบบตรวจและบันทึกให้ทันที' : 'สแกน QR นี้ด้วยกล้องมือถือ (ต้องล็อกอินบัญชีครู) แล้วส่องกระดาษคำตอบทีละแผ่น — ระบบอ่านเลขประจำตัวจากวงที่นักเรียนฝน ตรวจ และบันทึกให้ทันที'}</small><code>${esc(scanUrl(pid, pageOf(p)))}</code></div></div>
    <h4>🔑 เฉลย และร้อยละที่ตอบถูกรายข้อ</h4>
    <div class="pp-key">${p.key.map((k, i) => `<span class="${k < 0 ? 'nokey' : right[i] / done < 0.5 && Object.keys(res).length ? 'hard' : ''}"><i>${i + 1}</i><b>${k >= 0 ? TH[k] : '–'}</b><small>${Object.keys(res).length ? Math.round((right[i] / done) * 100) + '%' : ''}</small></span>`).join('')}</div>
    <h4>✅ เช็คชื่อ / คะแนนรายคน <small class="muted">${Object.keys(res).length}/${roster.length} คน${p.rosterCls && !Object.keys(res).length ? ' · ตารางจะแสดงเฉพาะห้องที่สแกนแล้ว' : ''}</small></h4>
    ${p.rosterCls && Object.keys(res).length ? `<p class="muted">${Object.entries(byCls).map(([c, [d, t]]) => `🏫 ${esc(c)} <b>${d}</b>/${t}`).join(' · ')}</p>` : ''}
    ${doneR.length ? `<p class="pp-passsum"><span class="pp-sc pass">ผ่าน ${nPass} คน</span><span class="pp-sc fail">ไม่ผ่าน ${doneR.length - nPass} คน</span><small class="muted">เกณฑ์ผ่าน ${PASS_AT} คะแนนขึ้นไป</small></p>` : ''}
    <div class="ex-tbl-wrap"><table class="ex-tbl"><thead><tr><th>ห้อง</th><th>เลขประจำตัว</th><th>ชื่อ</th><th>สถานะ</th><th>คะแนน (เต็ม ${fmtS(p.n * ptsOf(p))})</th><th>ผล (≥ ${PASS_AT})</th><th>เวลา</th></tr></thead><tbody>
    ${roster.map(([sid, name]) => { const r = res[sid], ok = r && passed(r); return `<tr class="${r ? '' : 'r-miss'}"><td>${esc(clsNameOf(p, sid))}</td><td>${esc(sid)}</td><td>${esc(name)}</td><td>${r ? '✅ ตรวจแล้ว' : '⬜ ยังไม่ส่ง'}</td><td>${r ? `<span class="pp-sc ${ok ? 'pass' : 'fail'}">${fmtS(+r.score || 0)}</span>` : '–'}</td><td>${r ? `<span class="pp-pf ${ok ? 'pass' : 'fail'}">${ok ? 'ผ่าน' : 'ไม่ผ่าน'}</span>` : ''}</td><td>${r ? new Date(r.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : ''}</td></tr>`; }).join('')}
    </tbody></table></div>
    <div class="row end"><button class="btn light sm" data-pp="csv" data-id="${pid}">⤓ ดาวน์โหลด CSV</button><button class="btn light sm" data-pp="reload" data-id="${pid}">🔄 โหลดผลล่าสุด</button></div></div>`;
}
function onChange(e) {
  const t = e.target;
  if (t.dataset?.cls != null) { pickCount(t.closest('.pp-cls')); return; }
  if (t.id === 'ppN' || t.id === 'ppNC') { readDraft(); draft.n = Math.max(1, Math.min(maxN(), +$('#ppN').value || 1)); draft.nc = +$('#ppNC').value || 4; draft.key = Array.from({ length: draft.n }, (_, i) => (draft.key[i] != null && draft.key[i] < draft.nc ? draft.key[i] : -1)); draw(); }
  if (t.id === 'ppKeyTxt') { draft.key = parseKey(t.value, draft.n, Array(draft.n).fill(draft.nc)); readDraft(); draw(); }
  if (t.id === 'kdTxt' && keyEdit) { keyEdit.key = parseKey(t.value, keyEdit.p.n, keyEdit.p.nch); drawKeyDlg(); }
}
let saved = {};
function readDraft() { saved = { head: $('#ppTitle') ? readHead() : saved.head, cls: document.getElementById('ppCls') ? readPick('pp') : saved.cls }; }
async function onClick(e) {
  const ca = e.target.closest('[data-clsall]');
  if (ca) { const box = document.getElementById(ca.dataset.clsall + 'Cls'), all = box.querySelectorAll('[data-cls]'), on = [...all].every((i) => i.checked); all.forEach((i) => { i.checked = !on; }); pickCount(box); return; }
  if (e.target.closest('[data-ppbrand]')) return openBrandDlg();
  const md = e.target.closest('[data-ppmode]'); if (md) { readDraft(); mode = md.dataset.ppmode; draw(); return; }
  const st = e.target.closest('[data-ppsheet]');
  if (st) {
    readDraft(); sheetType = st.dataset.ppsheet; try { localStorage.setItem('pp.sheetType', sheetType); } catch {}
    if (draft.n > maxN()) toast(`กระดาษแบบนี้ใส่ได้ไม่เกิน ${maxN()} ข้อ — ปรับจำนวนข้อให้แล้ว`);
    if (sheetType === 'x') draft.nc = 5;
    draft.n = Math.min(draft.n, maxN()); draft.key = draft.key.slice(0, draft.n);
    draw(); return;
  }
  const kq = e.target.closest('[data-kq]');
  if (kq) {
    const grid = kq.closest('[data-kgrid]').dataset.kgrid, i = +kq.dataset.kq, c = +kq.dataset.kc;
    if (grid === 'new') { readDraft(); draft.key[i] = draft.key[i] === c ? -1 : c; draw(); const nx = X.box.querySelectorAll('.pp-kgrid .kq')[i + 1]; nx?.scrollIntoView({ block: 'nearest' }); }
    else if (keyEdit) { keyEdit.key[i] = keyEdit.key[i] === c ? -1 : c; drawKeyDlg(); }
    return;
  }
  const b = e.target.closest('[data-pp], #ppCreate'); if (!b) return;
  if (b.id === 'ppCreate') { e.preventDefault(); return mode === 'sheet' ? createSheet() : create(); }
  const pid = b.dataset.id, p = papers[pid], a = b.dataset.pp;
  if (a === 'toggle') { view.open = view.open === pid ? '' : pid; draw(); if (view.open) drawQr(pid); return; }
  if (a === 'reload') { await renderPaper(true); view.open = pid; draw(); drawQr(pid); return; }
  if (a === 'paper') return printPaper(p);
  if (a === 'key') return openKeyDlg(pid, p);
  if (a === 'head') return openHeadDlg(pid, p);
  if (a === 'sheets') return openPrintDlg(pid, p);
  if (a === 'swap') {
    const toX = !p.xsheet;
    if (!confirm(toX ? `เปลี่ยน “${p.title}” เป็นกระดาษกากบาทแถบน้ำตาล (ซื้อจากร้าน)?\nปุ่ม 📷 สแกนตรวจ จะเปิดหน้าตรวจกากบาท (เลือกชั้น → เลขที่) · ผลที่ตรวจไว้แล้วยังอยู่` : `เปลี่ยน “${p.title}” กลับเป็นกระดาษของระบบ (${FMT[fmtOf(p)].name})?`)) return;
    try { await X.DB.update(`quiz/banks/${X.me()}/papers/${pid}`, { xsheet: toX ? true : null }); if (toX) p.xsheet = true; else delete p.xsheet; draw(); if (view.open === pid) drawQr(pid); toast(toX ? 'เปลี่ยนเป็นกระดาษกากบาทแล้ว' : 'เปลี่ยนเป็นกระดาษของระบบแล้ว'); } catch { toast('บันทึกไม่สำเร็จ — ลองใหม่'); }
    return;
  }
  if (a === 'csv') return csv(p);
  if (a === 'book') return saveBook(pid, p);
  if (a === 'trash') return openTrash(X.DB, X.me(), ['papers'], async () => { papers = (await X.DB.get(`quiz/banks/${X.me()}/papers`)) || {}; draw(); });
  if (a === 'del') { if (!confirm(`ลบชุด “${p.title}” (${p.className})?\nผลการสแกนในชุดนี้จะย้ายไปถังขยะด้วย กู้คืนได้ (คะแนนที่บันทึกลงสมุดคะแนนแล้วยังอยู่)`)) return;
    try { await toTrash(X.DB, X.me(), 'papers', pid, `${p.title} · ${p.className || ''}`, (await X.DB.get(`quiz/banks/${X.me()}/papers/${pid}`)) || p); } catch (err) { console.error(err); return toast('ลบไม่สำเร็จ — ตรวจอินเทอร์เน็ต'); }
    delete papers[pid]; draw(); toast('ย้ายไปถังขยะแล้ว'); }
}
function drawQr(pid) { const el = document.getElementById('ppQr-' + pid); if (el && window.QRCode) { el.innerHTML = ''; new window.QRCode(el, { text: scanUrl(pid, pageOf(papers[pid])), width: 132, height: 132, colorDark: '#2B2350', colorLight: '#ffffff' }); } }

async function create() {
  const set = X.sets()[$('#ppSet').value];
  if (!set) return toast('เลือกชุดข้อสอบก่อน');
  if (!classes?.length) return toast('โหลดรายชื่อจากสมุดคะแนนไม่ได้ — ลองรีเฟรช');
  const allQ = set.questions.filter(usableQ), qs = allQ.slice(0, maxN());
  if (allQ.length > qs.length && !confirm(`ชุดนี้มี ${allQ.length} ข้อ แต่กระดาษแบบที่เลือกใส่ได้ ${qs.length} ข้อ\nใช้แค่ ${qs.length} ข้อแรกไหม? (กดยกเลิกเพื่อเลือกกระดาษแบบอื่น)`)) return;
  const questions = qs.map((q) => { const ch = (q.choices || []).slice(0, q.type === 'tf' ? 2 : 4).map((c) => String(c ?? '')); while (ch.length > 2 && !ch[ch.length - 1].trim()) ch.pop(); return { text: String(q.text), choices: ch }; });
  const sel = readPick('pp'); if (!sel.length) { document.getElementById('ppCls')?.scrollIntoView({ block: 'center' }); return toast('เลือกห้องที่เข้าสอบอย่างน้อย 1 ห้อง'); }
  const R = allRoster(sel);
  const pid = 'p' + Date.now().toString(36);
  const head = readHead();
  const rec = { ...head, title: head.title || set.title, subject: head.subject || set.subject || '', ...typeRec(), sheetV: 3, idLen: idLenOf({ roster: allRoster().roster }), setId: set.id, classId: '', className: clsLabel(sel), clsSel: sel, ...R, n: qs.length, key: qs.map((q) => Math.min(+q.correct || 0, (q.type === 'tf' ? 2 : 4) - 1)), nch: questions.map((q) => Math.min(5, q.choices.length)), questions, createdAt: Date.now() };
  $('#ppCreate').disabled = true;
  try { await X.DB.set(`quiz/banks/${X.me()}/papers/${pid}`, rec); papers[pid] = rec; view.open = pid; draw(); drawQr(pid); toast('สร้างแล้ว — พิมพ์ข้อสอบและกระดาษคำตอบได้เลย', 4000); }
  catch (err) { console.error(err); toast('สร้างไม่สำเร็จ ลองใหม่อีกครั้ง'); $('#ppCreate').disabled = false; }
}

/* ───────── พิมพ์ ───────── */
function printWin(title, body, btns = '<button onclick="print()">🖨 พิมพ์</button>', bodyCls = '', css = '') {
  const w = window.open('', '_blank'); if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — อนุญาตป๊อปอัปก่อน', 4000);
  w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${esc(title)}</title><link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap" rel="stylesheet"><style>${SHEET_CSS}${css}</style></head><body class="${bodyCls}"><div class="bar">${esc(title)}<span style="flex:1"></span>${btns}</div>${body}</body></html>`);
  w.document.close();
}
function printPaper(p) {
  printWin(`ข้อสอบ ${p.title}`, `<div class="paper"><h1>แบบทดสอบ ${esc(p.title)}</h1><p>${esc(subjOf(p))}${p.year ? ` · ${p.term === '3' ? 'ภาคเรียนฤดูร้อน' : 'ภาคเรียนที่ ' + esc(p.term)} ปีการศึกษา ${esc(p.year)}` : ''} · ${p.n} ข้อ${p.minutes ? ` · เวลา ${+p.minutes} นาที` : ''} · <b>${p.xsheet || fmtOf(p) === 'cross' ? 'กากบาท' : 'ฝน'}คำตอบ</b>ลงใน <b>กระดาษคำตอบ</b> ห้ามเขียนในข้อสอบ</p>
    ${p.questions.map((q, i) => `<div class="q"><b>${i + 1}.</b> ${esc(q.text)}<div class="ch">${q.choices.map((c, k) => `<span>${TH[k]}. ${esc(c)}</span>`).join('')}</div></div>`).join('')}</div>`);
}
/* ── เลือกวิธีพิมพ์: ขนาด (เต็มแผ่น/ครึ่งแผ่น) × แบบเดียวกันทั้งห้อง/มีชื่อรายคน ── */
const groupsOf = (p) => {   // [{ id, name, list: [{ sid, name, cls, no }] }] เลขที่ = ลำดับในสมุดคะแนน
  const ids = [...new Set([...(p.clsSel || []), ...Object.keys(p.roster || {}).map((s) => clsIdOf(p, s))])];
  return ids.map((id) => {
    const bc = (classes || []).find((c) => c.id === id), name = bc?.name || p.classes?.[id] || p.className || '', short = String(name).split(' ')[0];
    const own = Object.keys(p.roster || {}).filter((s) => clsIdOf(p, s) === id), order = bc ? (bc.students || []).map((s) => String(s.code || '').replace(/\D/g, '')) : own.slice().sort();
    return { id, name, list: order.map((sid, i) => ({ sid, no: bc ? i + 1 : '', name: p.roster[sid], cls: short })).filter((s) => s.name != null && own.includes(s.sid)) };
  }).filter((g) => g.list.length);
};
function openPrintDlg(pid, p) {
  if (!window.QRCode) return toast('กำลังโหลดตัวสร้าง QR — ลองอีกครั้งใน 2–3 วินาที');
  let dlg = document.getElementById('ppPrintDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'ppPrintDlg'; dlg.className = 'ex-dlg pp-kdlg'; document.body.append(dlg); }
  const gs = groupsOf(p), canHalf = p.n <= 40, o = { half: canHalf && fmtOf(p) === 'half', named: false, cls: gs[0]?.id || '' };
  const drawDlg = () => {
    const seg = (k, v, t, sm, dis) => `<button type="button" data-o="${k}" data-v="${v}" class="${o[k] === v ? 'on' : ''}" aria-pressed="${o[k] === v}" ${dis ? 'disabled' : ''}>${t}<small>${sm}</small></button>`;
    dlg.innerHTML = `<h3>🖨 พิมพ์กระดาษคำตอบ</h3><p class="muted">${esc(p.title)} · ${p.n} ข้อ · แบบ “${FMT[fmtOf(p)].name}”</p>
      <div class="pp-sheettype"><span>ขนาด</span><div class="seg">${seg('half', false, '📄 เต็มแผ่น A4', '1 แผ่นต่อคน')}${seg('half', true, '✂️ ครึ่งแผ่น', canHalf ? 'A4 1 แผ่นได้ 2 คน — ตัดกลางก่อนแจก' : 'ใช้ได้เมื่อไม่เกิน 40 ข้อ', !canHalf)}</div></div>
      <div class="pp-sheettype"><span>ชื่อนักเรียน</span><div class="seg">${seg('named', false, '👥 แบบเดียวกันทั้งห้อง', 'ถ่ายเอกสารได้ · นักเรียนฝนเลขประจำตัวเอง')}${seg('named', true, '🪪 พิมพ์ชื่อรายคนให้เลย', 'ไม่ต้องฝนเลข ไม่มีเลขผิด · ห้ามถ่ายเอกสารซ้ำ')}</div></div>
      ${o.named ? `<label class="field"><span>ห้อง</span><select class="input" id="pdCls">${gs.map((g) => `<option value="${esc(g.id)}" ${g.id === o.cls ? 'selected' : ''}>${esc(g.name)} (${g.list.length} คน)</option>`).join('')}</select></label>` : ''}
      <div class="row end"><button type="button" class="btn light" id="pdX">ยกเลิก</button><button type="button" class="btn gold" id="pdGo">เปิดหน้าพิมพ์ ›</button></div>`;
    dlg.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => { o[b.dataset.o] = b.dataset.v === 'true'; drawDlg(); }; });
    const c = dlg.querySelector('#pdCls'); if (c) c.onchange = () => { o.cls = c.value; };
    dlg.querySelector('#pdX').onclick = () => dlg.close();
    dlg.querySelector('#pdGo').onclick = () => { dlg.close(); printSheets(pid, p, { ...o, group: gs.find((g) => g.id === o.cls) }); };
  };
  drawDlg(); dlg.showModal();
}
function printSheets(pid, p, { half = false, named = false, group = null } = {}) {
  // แบบเดียวกันทั้งห้อง: QR บอกแค่ชุดข้อสอบ (ถ่ายเอกสารได้) · รายคน: QR มีเลขประจำตัวด้วย + ฝนเลขให้แล้ว
  const make = (who) => sheetHtml3({ title: p.title, subject: p.subject || '', subjCode: p.subjCode || '', pts: ptsOf(p), className: p.className, term: p.term || '', year: p.year || '', minutes: p.minutes || 0, indicators: p.indicators || '', code: `GCP3:${pid}${who ? ':' + who.sid : ''}`, nch: p.nch, idLen: idLenOf(p), school: brand.school, logo: brand.logo, fmt: fmtOf(p), who });
  const css = half ? '@page{size:A4 landscape;margin:0}' : '', wrap = (a, b, x = '') => `<div class="pair${x}">${a}${b || ''}</div>`;
  if (named && group) {
    const all = group.list.map(make), body = half ? all.map((_, i) => (i % 2 ? '' : wrap(all[i], all[i + 1]))).join('') : all.join(''), pages = half ? Math.ceil(all.length / 2) : all.length;
    return printWin(`กระดาษคำตอบ ${p.title} · ${group.name} (รายคน)`, body, `<span style="font-weight:400;font-size:13px">${all.length} คน · เรียงตามเลขที่</span><button onclick="print()">🖨 พิมพ์ ${pages} แผ่น</button>`, '', css);
  }
  // จอแสดง 1 แผ่น — เลือกพิมพ์ 1 แผ่น (ไปถ่ายเอกสาร) หรือทั้งห้อง
  const n = Math.max(1, Object.keys(p.roster || {}).length), one = make(null), N = half ? Math.ceil(n / 2) : n;
  const body = half ? wrap(one, one) + wrap(one, one, ' extra').repeat(N - 1) : one + one.replace('<section class="sheet">', '<section class="sheet extra">').repeat(N - 1);
  printWin(`กระดาษคำตอบ ${p.title} · ${p.className}`, body,
    `<span style="font-weight:400;font-size:13px">ทุกแผ่นเหมือนกัน${half ? ' · ตัดกลางตามเส้นประ' : ''}</span><button onclick="document.body.classList.add('copies');print()">🖨 พิมพ์ 1 แผ่น (ไปถ่ายเอกสาร)</button><button onclick="document.body.classList.remove('copies');print();document.body.classList.add('copies')">🖨 พิมพ์ครบ ${n} คน (${N} แผ่น)</button>`, 'copies', css);
}
function csv(p) {
  const res = p.results || {};
  const rows = [['ห้อง', 'เลขประจำตัว', 'ชื่อ', 'สถานะ', 'คะแนน', 'เต็ม', `ผล (ผ่าน ≥ ${PASS_AT})`, ...p.key.map((_, i) => 'ข้อ ' + (i + 1))],
    ...activeRoster(p).map(([sid, name]) => { const r = res[sid]; return [clsNameOf(p, sid), sid, name, r ? 'ตรวจแล้ว' : 'ยังไม่ส่ง', r ? r.score : '', p.n * ptsOf(p), r ? (passed(r) ? 'ผ่าน' : 'ไม่ผ่าน') : '', ...p.key.map((_, i) => (r ? (r.ans?.[i] >= 0 ? TH[r.ans[i]] : r.ans?.[i] === -2 ? 'ซ้ำ' : '-') : ''))]; })];
  const s = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); a.download = `ผลสอบ-${p.title}-${p.className}.csv`; a.click();
}
async function saveBook(pid, p) {
  const res = Object.values(p.results || {}), miss = keyMissing(p), max = (p.n - miss) * ptsOf(p);
  if (miss && !confirm(`ยังไม่ได้ใส่เฉลย ${miss} ข้อ — บันทึกคะแนนเต็ม ${max} ไปก่อนไหม? (ใส่เฉลยครบแล้วบันทึกซ้ำได้ ช่องเดิมจะอัปเดต)`)) return;
  const groups = {}; for (const r of res) { const c = p.roster?.[r.sid] != null && clsIdOf(p, r.sid); if (c) (groups[c] ||= []).push(r); }
  const nCls = Object.keys(groups).length; if (!nCls) return toast('ยังไม่มีผลที่บันทึกได้');
  const name = prompt(`ชื่อช่องคะแนนในสมุดคะแนน (${nCls > 1 ? `แยกบันทึกลง ${nCls} ห้อง: ${Object.keys(groups).map((c) => p.classes?.[c] || p.className).join(', ')}` : `“${p.classes?.[Object.keys(groups)[0]] || p.className}”`})\n(บันทึกซ้ำจะอัปเดตช่องเดิม · ${res.length} คน · เต็ม ${max})`, `สอบ ${p.title}`);
  if (name == null) return;
  const cat = 'quiz', done = [], fail = [], missing = [];
  for (const [classId, rs] of Object.entries(groups)) {
    try {
      const body = { action: 'setexam', classId, ext: 'paper-' + pid, name: name.trim() || 'สอบ ' + p.title, max, cat, entries: rs.map((r) => ({ code: r.sid, score: r.score })) };
      // สมุดคะแนน (Apps Script) ตอบช้า/หลุดได้เมื่อบันทึกหลายห้องติดกัน → ลองซ้ำเองสูงสุด 3 ครั้ง
      let j; for (let k = 0; ; k++) { try { j = await X.bookApi(body); break; } catch (e) { if (e?.error === 'auth' || k >= 2) throw e; await new Promise((r) => setTimeout(r, 2000 * (k + 1))); } }
      done.push(`${j.cls} ${j.set.length} คน`); missing.push(...(j.missing || []));
    } catch (e) { console.error(e); if (e?.error === 'auth') return toast('ต้องล็อกอินด้วยอีเมลครูก่อน', 4000); fail.push(p.classes?.[classId] || classId); }
  }
  toast(`${done.length ? `💾 บันทึกช่อง “${name.trim() || 'สอบ ' + p.title}” แล้ว: ${done.join(' · ')}` : ''}${missing.length ? ` · ไม่พบเลข ${missing.join(', ')}` : ''}${fail.length ? ` · ⚠️ ไม่สำเร็จ: ${fail.join(', ')} (กดบันทึกอีกครั้ง)` : ''}`, 6000);
}
export { CATS };

/* ───────── หัวกระดาษคำตอบ: ชื่อโรงเรียน + โลโก้ (ใช้กับกระดาษคำตอบทุกชุด) ───────── */
// ย่อโลโก้ให้ด้านยาวไม่เกิน 320 px (พิมพ์ 16.5 มม. ≈ 490 dpi) · PNG เก็บพื้นใส · ถ้าไฟล์ใหญ่เกิน → JPEG พื้นขาว
async function shrinkLogo(file) {
  const img = new Image(); img.src = URL.createObjectURL(file);
  try { await img.decode(); } catch { throw new Error('เปิดรูปนี้ไม่ได้ — ใช้ไฟล์ PNG หรือ JPG'); } finally { setTimeout(() => URL.revokeObjectURL(img.src), 1000); }
  const k = Math.min(1, 320 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.drawImage(img, 0, 0, w, h);
  let url = cv.toDataURL('image/png');
  if (url.length > 150000) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); url = cv.toDataURL('image/jpeg', 0.9); }
  if (url.length > 300000) throw new Error('รูปใหญ่เกินไป — ลองใช้รูปที่เล็กลง');
  return url;
}
function openBrandDlg() {
  let dlg = document.getElementById('ppBrandDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'ppBrandDlg'; dlg.className = 'ex-dlg wide pp-bdlg'; document.body.append(dlg); }
  const tmp = { ...brand };
  dlg.innerHTML = `<h3>🏫 หัวกระดาษคำตอบ</h3>
    <p class="muted">ชื่อโรงเรียนและโลโก้จะแสดงบนหัวกระดาษคำตอบ<b>ทุกชุด</b> (ไม่กระทบการสแกน — กระดาษที่พิมพ์ไปแล้วยังสแกนได้)</p>
    <div class="pp-bgrid">
      <div class="pp-blogo"><div class="pp-bimg" id="ppBImg"></div>
        <label class="btn light sm">📁 อัปโหลดโลโก้<input type="file" accept="image/png,image/jpeg,image/webp" id="ppBFile" hidden></label>
        <button type="button" class="btn light sm" id="ppBDel">ลบโลโก้</button>
        <small class="muted">PNG พื้นใสจะสวยที่สุด · พิมพ์ขาวดำได้</small></div>
      <div class="pp-bform"><label class="field"><span>ชื่อโรงเรียน</span><input class="input" id="ppBName" maxlength="70" placeholder="เช่น โรงเรียนวังจันทร์วิทยา" value="${esc(tmp.school)}"></label>
        <p class="hint">ตัวอย่างหัวกระดาษ</p><div class="pp-bprev" id="ppBPrev"></div></div>
    </div>
    <div class="row end"><button type="button" class="btn light" id="ppBX">ยกเลิก</button><button type="button" class="btn gold" id="ppBOk">💾 บันทึก</button></div>`;
  const prev = () => {
    const school = dlg.querySelector('#ppBName').value.trim();
    dlg.querySelector('#ppBImg').innerHTML = tmp.logo ? `<img src="${tmp.logo}" alt="โลโก้">` : '<span>ยังไม่มีโลโก้</span>';
    dlg.querySelector('#ppBDel').hidden = !tmp.logo;
    const html = sheetHtml3({ title: 'สอบกลางภาค', subject: 'ประวัติศาสตร์สากล', subjCode: 'ส32104', className: '', term: '2', year: '2569', minutes: 0, indicators: '', code: 'GCP3:preview', nch: Array(20).fill(4), idLen: 5, school, logo: tmp.logo });
    const fr = dlg.querySelector('#ppBPrev'); let f = fr.querySelector('iframe');
    if (!f) { f = document.createElement('iframe'); f.title = 'ตัวอย่างหัวกระดาษคำตอบ'; fr.append(f); }
    fr.style.setProperty('--k', (fr.clientWidth || 600) / 794);
    f.srcdoc = `<!doctype html><html lang="th"><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap" rel="stylesheet"><style>${SHEET_CSS}html,body{background:#fff;overflow:hidden}.sheet{margin:0!important;box-shadow:none!important}</style></head><body>${html}</body></html>`;
  };
  dlg.querySelector('#ppBName').oninput = () => { clearTimeout(dlg._t); dlg._t = setTimeout(prev, 250); };
  dlg.querySelector('#ppBFile').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { tmp.logo = await shrinkLogo(f); prev(); } catch (err) { toast(err.message, 4000); }
  };
  dlg.querySelector('#ppBDel').onclick = () => { tmp.logo = ''; prev(); };
  dlg.querySelector('#ppBX').onclick = () => dlg.close();
  dlg.querySelector('#ppBOk').onclick = async () => {
    const rec = { school: dlg.querySelector('#ppBName').value.trim().slice(0, 70), logo: tmp.logo || '' };
    try { await X.DB.set(`quiz/banks/${X.me()}/settings/sheetBrand`, rec.school || rec.logo ? rec : null); brand = rec; dlg.close(); draw(); toast('บันทึกหัวกระดาษแล้ว — ใช้กับกระดาษคำตอบทุกชุด'); }
    catch (err) { console.error(err); toast('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  };
  dlg.showModal(); prev();
}

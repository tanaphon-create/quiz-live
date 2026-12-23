// ข้อสอบกระดาษ: หน้าสร้างทีละขั้น (วิชา/ห้อง → ข้อสอบ → เฉลย → ตรวจทาน) และหน้าตั้งค่ารวมของชุดที่สร้างแล้ว
// ใช้โดย paper-exam.js เท่านั้น · ไม่เขียนฐานข้อมูลเอง ส่งค่าที่ครูเลือกกลับไปให้ paper-exam บันทึก
import { esc, toast } from './ui.js';
import { TH, FMT, fmtOf } from './omr.js?v=20261223b';
import { KINDS } from './exam-kind.js?v=20261223b';

export const LETTERS = 'กขคงจ';
export const parseKey = (txt, n, nch) => { const out = []; for (const ch of String(txt).replace(/[\s,.|/]/g, '')) { const k = LETTERS.indexOf(ch) >= 0 ? LETTERS.indexOf(ch) : 'abcde'.indexOf(ch.toLowerCase()) >= 0 ? 'abcde'.indexOf(ch.toLowerCase()) : '12345'.indexOf(ch) >= 0 ? '12345'.indexOf(ch) : ch === '-' || ch === '?' ? -1 : null; if (k !== null) out.push(k); } return Array.from({ length: n }, (_, i) => (out[i] != null && out[i] < (nch[i] || 4) ? out[i] : -1)); };
export const keyTxt = (key) => key.map((k) => (k >= 0 ? TH[k] : '-')).join('');
export const curAY = () => { const d = new Date(), m = d.getMonth(), be = d.getFullYear() + 543; return m < 4 ? { year: String(be - 1), term: '2' } : m < 10 ? { year: String(be), term: '1' } : { year: String(be), term: '2' }; };
const EXAM_TYPES = ['สอบย่อยครั้งที่ 1', 'สอบย่อยครั้งที่ 2', 'สอบก่อนเรียน', 'สอบหลังเรียน', 'สอบแก้ตัว'];
const NOSUB = 'ไม่ระบุวิชา', subjOfCls = (c) => String(c.subject || '').trim() || NOSUB;
// "ส32104 ประวัติศาสตร์สากล" → รหัส + ชื่อ
export const splitSubj = (s) => { const m = /^([ก-ฮA-Za-z]{1,2}\s?\d{4,5})\s+(.+)$/.exec(String(s || '').trim()); return m ? { subjCode: m[1], subject: m[2] } : { subjCode: '', subject: String(s || '').trim() }; };
const maxOf = (t) => (t === 'x' ? 60 : FMT[t]?.max || 80);
const num = (v) => (Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1));
const chip = (attr, v, label, on, extra = '') => `<button type="button" class="pf-chip${on ? ' on' : ''}" aria-pressed="${!!on}" data-${attr}="${esc(v)}" ${extra}>${label}</button>`;
const count = (list, sel) => list.filter((c) => sel.includes(c.id)).reduce((t, c) => t + (c.students || []).length, 0);

/* ───────── แป้นใส่เฉลย: เห็นทีละข้อ กดตัวใหญ่แล้วไปข้อถัดไปเอง (ใช้คีย์บอร์ดได้) ───────── */
export function keypad(box, key, nch, onChange) {
  let at = Math.max(0, key.findIndex((k) => k < 0));
  const n = () => key.length;
  const draw = () => {
    const typing = document.activeElement?.matches?.('.kp-txt');
    const miss = key.filter((k) => k < 0).length;
    box.innerHTML = `<div class="kp">
      <div class="kp-now"><span>ข้อ</span><b>${at + 1}</b><small>${miss ? `เหลืออีก ${miss} ข้อ` : 'ครบทุกข้อแล้ว'}</small></div>
      <div class="kp-pad" role="group" aria-label="คำตอบที่ถูกของข้อ ${at + 1}">${Array.from({ length: nch[at] || 4 }, (_, c) => `<button type="button" data-kc="${c}" class="${key[at] === c ? 'on' : ''}" aria-pressed="${key[at] === c}">${TH[c]}</button>`).join('')}</div>
      <div class="kp-nav"><button type="button" data-kgo="-1" ${at ? '' : 'disabled'}>‹ ข้อก่อน</button><button type="button" data-kclr ${key[at] >= 0 ? '' : 'disabled'}>ล้างข้อนี้</button><button type="button" data-kgo="1" ${at < n() - 1 ? '' : 'disabled'}>ข้อถัดไป ›</button></div></div>
      <div class="kp-all" aria-label="เฉลยทุกข้อ กดเพื่อไปที่ข้อนั้น">${key.map((k, i) => `<button type="button" data-kat="${i}" class="${i === at ? 'at' : ''}${k < 0 ? ' miss' : ''}" aria-label="ข้อ ${i + 1} ${k < 0 ? 'ยังไม่ใส่' : TH[k]}"><i>${i + 1}</i><b>${k < 0 ? '–' : TH[k]}</b></button>`).join('')}</div>
      <label class="field"><span>มีเฉลยเป็นข้อความอยู่แล้ว วางหรือพิมพ์ต่อกันตรงนี้</span><input class="input kp-txt" value="${miss === n() ? '' : esc(keyTxt(key))}" placeholder="เช่น กขคง หรือ 1234 (ใส่ - ถ้ายังไม่รู้)" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
    box.querySelector('.kp-txt').onchange = (e) => { const k2 = parseKey(e.target.value, n(), nch); k2.forEach((v, i) => (key[i] = v)); at = Math.max(0, key.findIndex((k) => k < 0)); onChange(); draw(); };
    const cur = box.querySelector('.kp-all .at'), all = box.querySelector('.kp-all'); if (cur) all.scrollTop = cur.offsetTop - all.offsetTop - all.clientHeight / 2;
    if (!typing) (box.querySelector('.kp-pad .on') || box.querySelector('.kp-pad button'))?.focus({ preventScroll: true });   // คีย์บอร์ดใช้ต่อได้ทันที
  };
  const put = (c) => { if (c >= (nch[at] || 4)) return; key[at] = c; onChange(); if (at < n() - 1) at++; draw(); };
  box.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.kc != null) return put(+b.dataset.kc);
    if (b.dataset.kat != null) { at = +b.dataset.kat; return draw(); }
    if (b.dataset.kgo) { at = Math.max(0, Math.min(n() - 1, at + +b.dataset.kgo)); return draw(); }
    if (b.hasAttribute('data-kclr')) { key[at] = -1; onChange(); draw(); }
  };
  box.onkeydown = null;
  draw();
  return (e) => {   // คีย์บอร์ด: เรียกจากกล่องแม่
    if (e.target.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return false;
    const c = LETTERS.indexOf(e.key) >= 0 ? LETTERS.indexOf(e.key) : '12345'.indexOf(e.key) >= 0 ? '12345'.indexOf(e.key) : 'abcde'.indexOf(e.key.toLowerCase());
    if (e.key.length === 1 && c >= 0) { put(c); return true; }
    if (e.key === 'ArrowRight' && at < n() - 1) { at++; draw(); return true; }
    if (e.key === 'ArrowLeft' && at) { at--; draw(); return true; }
    return false;
  };
}

function dialog(id) {
  let d = document.getElementById(id);
  if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'pf'; d.tabIndex = -1; document.body.append(d); }
  return d;
}
/* ห้องเรียนเป็นปุ่มเลือก */
const roomChips = (list, sel) => `<div class="pf-chips">${list.map((c) => chip('cls', c.id, `${esc(c.name)} <small>${(c.students || []).length} คน</small>`, sel.includes(c.id))).join('')}</div>`;
/* ชนิดกระดาษ: แบบที่ใส่ข้อไม่พอจะกดไม่ได้ พร้อมบอกเหตุผล */
const sheetGrid = (cur, n, mini, nc) => `<div class="pf-sheets">${[...Object.entries(FMT), ['x', { name: 'แถบน้ำตาล', sub: 'กระดาษซื้อจากร้าน กากบาท', max: 60 }]].map(([k, f]) => { const no = n > f.max; return `<button type="button" data-sheet="${k}" class="${cur === k ? 'on' : ''}" aria-pressed="${cur === k}" ${no ? 'disabled' : ''}>${mini(k)}<b>${esc(f.name)}</b><small>${no ? `ใส่ได้ไม่เกิน ${f.max} ข้อ` : esc(f.sub)}</small></button>`; }).join('')}</div>`;
const extraFields = (w) => `<div class="pf-two">
    <label class="field"><span>ภาคเรียน</span><select class="input" data-f="term">${[['1', 'ภาคเรียนที่ 1'], ['2', 'ภาคเรียนที่ 2'], ['3', 'ภาคฤดูร้อน']].map(([v, t]) => `<option value="${v}" ${w.term === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="field"><span>ปีการศึกษา</span><input class="input" data-f="year" inputmode="numeric" maxlength="4" value="${esc(w.year)}"></label>
    <label class="field"><span>เวลาสอบ (นาที)</span><input class="input" data-f="minutes" inputmode="numeric" maxlength="3" value="${w.minutes || ''}" placeholder="ไม่ใส่ก็ได้"></label></div>
  <label class="field"><span>ตัวชี้วัดที่ออกสอบ</span><textarea class="input" data-f="indicators" rows="2" maxlength="300" placeholder="ไม่ใส่ก็ได้ ถ้าใส่จะพิมพ์บนหัวกระดาษ">${esc(w.indicators || '')}</textarea></label>`;
const readField = (w, t) => { const f = t.dataset.f; if (!f) return false; w[f] = f === 'minutes' ? Math.max(0, Math.min(600, +String(t.value).replace(/\D/g, '') || 0)) : f === 'year' ? t.value.replace(/\D/g, '').slice(0, 4) : t.value.trim(); return true; };

/* ═════════ สร้างชุดใหม่ทีละขั้น ═════════ */
export function openWizard({ kind, classes, sets, mini, usableQ, create, reloadClasses }) {
  const DK = 'gc_paper_draft_' + kind, ay = curAY();
  const fresh = () => ({ step: 0, title: kind === 'quiz' ? '' : KINDS[kind].name, subj: '', subject: '', subjCode: '', own: false, cls: [], src: 'sheet', setId: '', n: 20, nc: 4, pts: 1, sheet: (() => { try { const v = localStorage.getItem('pp.sheetType'); return v === 'x' || FMT[v] ? v : 'std'; } catch { return 'std'; } })(), key: Array(20).fill(-1), term: ay.term, year: ay.year, minutes: 0, indicators: '' });
  let w = fresh(), back = false, keyFn = null, busy = false;
  try { const d = JSON.parse(localStorage.getItem(DK) || 'null'); if (d && Array.isArray(d.key) && Date.now() - d.at < 14 * 864e5) { w = { ...w, ...d }; back = true; } } catch {}
  const keep = () => { try { localStorage.setItem(DK, JSON.stringify({ ...w, at: Date.now() })); } catch {} };
  const drop = () => { try { localStorage.removeItem(DK); } catch {} };
  const dlg = dialog('ppWizard'), setOf = () => sets()[w.setId];
  const bankQ = () => (setOf()?.questions || []).filter(usableQ).length;
  const nNow = () => (w.src === 'bank' ? Math.min(bankQ(), maxOf(w.sheet)) : w.n);
  const steps = () => (w.src === 'bank' ? ['วิชาและห้อง', 'ข้อสอบ', 'ตรวจทาน'] : ['วิชาและห้อง', 'ข้อสอบ', 'เฉลย', 'ตรวจทาน']);
  const page = () => (w.src === 'bank' && w.step === 2 ? 3 : w.step);
  const cl = () => classes() || [];
  const fit = () => { w.n = Math.max(1, Math.min(80, w.n)); if (w.n > maxOf(w.sheet)) w.sheet = 'std'; w.key = Array.from({ length: w.n }, (_, i) => (w.key[i] != null && w.key[i] < w.nc ? w.key[i] : -1)); };
  const P = [
    () => {
      const list = cl(), subs = [...new Set(list.map(subjOfCls))].sort((a, b) => (a === NOSUB) - (b === NOSUB) || a.localeCompare(b, 'th')), mine = w.subj && !w.own ? list.filter((c) => subjOfCls(c) === w.subj) : list;
      return `<h3>สอบวิชาอะไร ห้องไหนบ้าง</h3>
        ${kind === 'quiz' ? `<div class="pf-q"><span>ชื่อการสอบ</span><div class="pf-chips">${EXAM_TYPES.map((t) => chip('type', t, t, w.title === t)).join('')}</div></div>` : ''}
        <label class="field"><span>${kind === 'quiz' ? 'หรือพิมพ์ชื่อเอง' : 'ชื่อการสอบ'}</span><input class="input" data-f="title" maxlength="80" value="${esc(w.title)}" placeholder="เช่น สอบย่อยครั้งที่ 1"></label>
        ${classes() === null ? '<p class="pf-note">กำลังโหลดรายชื่อจากสมุดคะแนน…</p>' : !list.length ? '<p class="pf-note warn">โหลดรายชื่อจากสมุดคะแนนไม่ได้ <button type="button" class="pf-link" data-reload>ลองโหลดอีกครั้ง</button></p>' : `
        <div class="pf-q"><span>รายวิชา</span><div class="pf-chips">${subs.map((s) => chip('subj', s, esc(s), !w.own && w.subj === s)).join('')}${chip('own', '1', 'พิมพ์เอง', w.own)}</div></div>
        ${w.own ? `<div class="pf-two"><label class="field"><span>ชื่อวิชา</span><input class="input" data-f="subject" maxlength="60" value="${esc(w.subject)}" placeholder="เช่น ประวัติศาสตร์สากล"></label><label class="field"><span>รหัสวิชา</span><input class="input" data-f="subjCode" maxlength="20" value="${esc(w.subjCode)}" placeholder="เช่น ส32104"></label></div>` : ''}
        ${w.subj || w.own ? `<div class="pf-q"><span>ห้องที่สอบ</span>${roomChips(mine, w.cls)}<p class="pf-sum">${w.cls.length ? `เลือก ${w.cls.length} ห้อง รวม ${count(list, w.cls)} คน` : 'กดเลือกอย่างน้อย 1 ห้อง'} <button type="button" class="pf-link" data-all>${mine.every((c) => w.cls.includes(c.id)) ? 'ไม่เลือกเลย' : 'เลือกทุกห้อง'}</button></p></div>` : ''}`}`;
    },
    () => {
      const S = Object.values(sets()).filter((s) => (s.questions || []).some(usableQ));
      return `<h3>ข้อสอบมาจากไหน</h3>
        <div class="pf-pick"><button type="button" data-src="sheet" class="${w.src === 'sheet' ? 'on' : ''}" aria-pressed="${w.src === 'sheet'}"><b>มีข้อสอบอยู่แล้ว</b><small>ทำเฉพาะกระดาษคำตอบ แล้วใส่เฉลย</small></button>
          <button type="button" data-src="bank" class="${w.src === 'bank' ? 'on' : ''}" aria-pressed="${w.src === 'bank'}" ${S.length ? '' : 'disabled'}><b>ใช้ข้อสอบจากคลัง</b><small>${S.length ? 'พิมพ์ได้ทั้งข้อสอบและกระดาษคำตอบ มีเฉลยให้แล้ว' : 'ยังไม่มีชุดในคลังข้อสอบ'}</small></button></div>
        ${w.src === 'sheet' ? `<div class="pf-q"><span>จำนวนข้อ</span><div class="pf-chips">${[10, 20, 30, 40, 50, 60, 80].map((v) => chip('n', v, v, w.n === v)).join('')}<label class="pf-num">อื่น ๆ <input class="input" data-n inputmode="numeric" maxlength="2" value="${w.n}" aria-label="จำนวนข้อ"></label></div></div>
        <div class="pf-q"><span>ตัวเลือกต่อข้อ</span><div class="pf-chips">${[4, 5, 3, 2].map((v) => chip('nc', v, `${v} ตัวเลือก`, w.nc === v)).join('')}</div></div>`
        : `<label class="field"><span>ชุดข้อสอบ</span><select class="input" data-set><option value="">เลือกชุดข้อสอบ</option>${S.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map((s) => `<option value="${esc(s.id)}" ${s.id === w.setId ? 'selected' : ''}>${esc(s.title)} (${s.questions.filter(usableQ).length} ข้อ)</option>`).join('')}</select></label>${setOf() && bankQ() > maxOf(w.sheet) ? `<p class="pf-note warn">ชุดนี้มี ${bankQ()} ข้อ กระดาษแบบที่เลือกใส่ได้ ${maxOf(w.sheet)} ข้อแรก</p>` : ''}`}
        <div class="pf-q"><span>คะแนนต่อข้อ</span><div class="pf-chips">${chip('pts', 1, 'ข้อละ 1 คะแนน', w.pts === 1)}${chip('pts', 0.5, 'ข้อละครึ่งคะแนน (หาร 2)', w.pts === 0.5)}</div>${nNow() ? `<p class="pf-sum">คะแนนเต็ม <b>${num(nNow() * w.pts)}</b> คะแนน</p>` : ''}</div>
        <div class="pf-q"><span>กระดาษคำตอบ</span>${sheetGrid(w.sheet, w.src === 'bank' ? 0 : w.n, mini)}</div>`;
    },
    () => `<h3>ใส่เฉลย</h3><p class="pf-note">กดตัวเลือกที่ถูก ระบบจะไปข้อถัดไปให้ ยังไม่มีเฉลยก็ข้ามไปก่อนได้</p><div id="wzKey"></div>`,
    () => {
      const miss = w.key.filter((k) => k < 0).length, names = w.cls.map((id) => cl().find((c) => c.id === id)?.name || '').filter(Boolean).join(', '), f = w.sheet === 'x' ? 'แถบน้ำตาล (ซื้อจากร้าน)' : FMT[w.sheet].name;
      const row = (t, v, s) => `<li><span>${t}</span><b>${v}</b><button type="button" class="pf-link" data-go="${s}">แก้</button></li>`;
      return `<h3>ตรวจทานก่อนสร้าง</h3><ul class="pf-review">
        ${row('การสอบ', esc(w.title || setOf()?.title || `สอบ ${w.n} ข้อ`), 0)}${row('วิชา', esc([w.subjCode, w.subject].filter(Boolean).join(' ') || NOSUB), 0)}${row('ห้อง', `${esc(names)} (${count(cl(), w.cls)} คน)`, 0)}
        ${row('ข้อสอบ', `${nNow()} ข้อ เต็ม ${num(nNow() * w.pts)} คะแนน`, 1)}${row('กระดาษ', esc(f), 1)}${w.src === 'sheet' ? row('เฉลย', miss ? (miss === w.n ? 'ยังไม่ใส่ (ใส่ทีหลังได้)' : `ยังขาด ${miss} ข้อ`) : 'ครบทุกข้อ', 2) : ''}</ul>
        <details class="pf-more"><summary>ภาคเรียนที่ ${esc(w.term)}/${esc(w.year)} เวลาสอบ และตัวชี้วัด</summary>${extraFields(w)}</details>`;
    },
  ];
  const err = () => {
    const p = page();
    if (p === 0) { if (classes() === null) return 'รอรายชื่อโหลดสักครู่'; if (!cl().length) return 'ต้องโหลดรายชื่อจากสมุดคะแนนก่อน'; if (!w.subj && !w.own) return 'เลือกรายวิชาก่อน'; if (!w.cls.length) return 'เลือกห้องที่สอบอย่างน้อย 1 ห้อง'; }
    if (p === 1 && w.src === 'bank' && !setOf()) return 'เลือกชุดข้อสอบก่อน';
    return '';
  };
  const draw = (dir = '') => {
    const S = steps(); w.step = Math.min(w.step, S.length - 1); const top = dlg.querySelector('.pf-body')?.scrollTop || 0, last = w.step === S.length - 1;
    dlg.innerHTML = `<header class="pf-top"><div><small>${KINDS[kind].name}</small><b>สร้างกระดาษสอบใหม่</b></div><button type="button" class="pf-x" data-x aria-label="ปิด">✕</button></header>
      <ol class="pf-steps">${S.map((t, i) => `<li class="${i < w.step ? 'ok' : i === w.step ? 'on' : ''}"><button type="button" data-go="${i}" ${i > w.step ? 'disabled' : ''}><i>${i < w.step ? '✓' : i + 1}</i><span>${t}</span></button></li>`).join('')}</ol>
      <div class="pf-body ${dir}">${back ? '<p class="pf-note">เปิดฉบับที่ทำค้างไว้ให้แล้ว <button type="button" class="pf-link" data-restart>เริ่มใหม่ทั้งหมด</button></p>' : ''}${P[page()]()}</div>
      <footer class="pf-foot">${w.step ? '<button type="button" class="pf-b" data-prev>‹ ย้อนกลับ</button>' : '<button type="button" class="pf-b" data-x>ปิดไว้ก่อน</button>'}<button type="button" class="pf-b go" data-next>${last ? 'สร้างเลย' : page() === 2 && w.key.every((k) => k < 0) ? 'ข้ามไปก่อน ›' : 'ต่อไป ›'}</button></footer>`;
    keyFn = null; if (page() === 2) { fit(); keyFn = keypad(dlg.querySelector('#wzKey'), w.key, Array(w.n).fill(w.nc), () => { keep(); const b = dlg.querySelector('[data-next]'); if (b) b.textContent = 'ต่อไป ›'; }); }
    if (!dir) dlg.querySelector('.pf-body').scrollTop = top;
  };
  const go = (s) => { const d = s > w.step ? 'fwd' : 'bwd'; w.step = Math.max(0, s); back = false; keep(); draw(d); };
  dlg.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || busy) return; const D = b.dataset;
    if (D.x != null) { keep(); return dlg.close(); }
    if (D.restart != null) { drop(); w = fresh(); back = false; return draw(); }
    if (D.reload != null) { b.disabled = true; return reloadClasses(); }
    if (D.prev != null) return go(w.step - 1);
    if (D.go != null) return go(+D.go);
    if (D.next != null) {
      const m = err(); if (m) return toast(m);
      if (w.step < steps().length - 1) return go(w.step + 1);
      busy = true; b.disabled = true; b.textContent = 'กำลังสร้าง…';
      const ok = await create({ ...w }); busy = false;
      if (ok) { drop(); try { localStorage.setItem('pp.sheetType', w.sheet); } catch {} dlg.close(); } else draw();
      return;
    }
    if (D.type) w.title = D.type;
    else if (D.subj) { w.subj = D.subj; w.own = false; Object.assign(w, splitSubj(D.subj === NOSUB ? '' : D.subj)); w.cls = cl().filter((c) => subjOfCls(c) === w.subj).map((c) => c.id); }
    else if (D.own) { w.own = true; w.subj = ''; }
    else if (D.cls) w.cls = w.cls.includes(D.cls) ? w.cls.filter((x) => x !== D.cls) : [...w.cls, D.cls];
    else if (D.all != null) { const m = (w.subj && !w.own ? cl().filter((c) => subjOfCls(c) === w.subj) : cl()).map((c) => c.id); w.cls = m.every((x) => w.cls.includes(x)) ? [] : m; }
    else if (D.src) { w.src = D.src; }
    else if (D.n) { w.n = +D.n; fit(); }
    else if (D.nc) { w.nc = +D.nc; fit(); }
    else if (D.pts) w.pts = +D.pts;
    else if (D.sheet) { w.sheet = D.sheet; if (D.sheet === 'x' && w.src === 'sheet') w.nc = 5; fit(); }
    else return;
    keep(); draw();
  };
  dlg.oninput = (e) => { if (readField(w, e.target)) keep(); };
  dlg.onchange = (e) => { const t = e.target; if (t.dataset.n != null) { w.n = +t.value.replace(/\D/g, '') || 20; fit(); keep(); draw(); } else if (t.dataset.set != null) { w.setId = t.value; keep(); draw(); } else if (t.dataset.f === 'title') draw(); };
  dlg.onkeydown = (e) => { if (keyFn?.(e)) e.preventDefault(); };
  dlg.oncancel = () => keep();
  draw(); if (!dlg.open) dlg.showModal();
  return { refresh: () => dlg.open && !busy && draw() };
}

/* ═════════ ตั้งค่าชุดที่สร้างแล้ว: ทุกอย่างอยู่ที่เดียว บันทึกครั้งเดียว ═════════ */
export function openSettings({ pid, p, tab = 'info', classes, mini, clsSel, save, act }) {
  const res = Object.keys(p.results || {}).length, bank = !p.sheetOnly && !!p.questions;
  const w = { title: p.title, subject: p.subject || '', subjCode: p.subjCode || '', pts: +p.pts === 0.5 ? 0.5 : 1, term: p.term || curAY().term, year: p.year || curAY().year, minutes: p.minutes || 0, indicators: p.indicators || '', cls: [...clsSel], n: p.n, nc: Math.max(2, ...(p.nch || [4])), key: p.key.slice(), sheet: p.xsheet ? 'x' : fmtOf(p), kind: KINDS[p.kind] ? p.kind : null };
  const first = JSON.stringify(w), dlg = dialog('ppSettings'), list = classes() || [];
  let keyFn = null, busy = false, nch = (p.nch || []).slice();
  const dirty = () => JSON.stringify(w) !== first;
  const T = { info: 'ทั่วไป', rooms: 'ห้องสอบ', key: 'เฉลย', sheet: 'กระดาษ', more: 'เพิ่มเติม' };
  const resize = () => { w.n = Math.max(1, Math.min(80, w.n)); if (w.n > maxOf(w.sheet)) w.sheet = 'std'; nch = Array(w.n).fill(w.nc); w.key = Array.from({ length: w.n }, (_, i) => (w.key[i] != null && w.key[i] < w.nc ? w.key[i] : -1)); };
  const B = {
    info: () => `<label class="field"><span>ชื่อการสอบ</span><input class="input" data-f="title" maxlength="80" value="${esc(w.title)}"></label>
      <div class="pf-two"><label class="field"><span>ชื่อวิชา</span><input class="input" data-f="subject" maxlength="60" value="${esc(w.subject)}"></label><label class="field"><span>รหัสวิชา</span><input class="input" data-f="subjCode" maxlength="20" value="${esc(w.subjCode)}"></label></div>
      <div class="pf-q"><span>คะแนนต่อข้อ</span><div class="pf-chips">${chip('pts', 1, 'ข้อละ 1 คะแนน', w.pts === 1)}${chip('pts', 0.5, 'ข้อละครึ่งคะแนน (หาร 2)', w.pts === 0.5)}</div><p class="pf-sum">คะแนนเต็ม <b>${num(w.n * w.pts)}</b> คะแนน${res ? ' คะแนนของคนที่ตรวจแล้วจะคิดใหม่ให้' : ''}</p></div>${extraFields(w)}`,
    rooms: () => (list.length ? `<div class="pf-q"><span>ห้องที่สอบชุดนี้</span>${roomChips(list, w.cls)}<p class="pf-sum">เลือก ${w.cls.length} ห้อง รวม ${count(list, w.cls)} คน</p></div><p class="pf-note">บันทึกแล้วระบบจะดึงรายชื่อล่าสุดจากสมุดคะแนนมาใช้ด้วย</p>` : '<p class="pf-note warn">โหลดรายชื่อจากสมุดคะแนนไม่ได้ ส่วนนี้จะยังไม่เปลี่ยน</p>'),
    key: () => `${res ? `<p class="pf-note">บันทึกแล้วระบบจะตรวจใหม่ทั้ง ${res} แผ่นที่สแกนไว้</p>` : ''}<div id="stKey"></div>`,
    sheet: () => (bank ? '<p class="pf-note">ชุดนี้ใช้ข้อสอบจากคลัง จำนวนข้อเป็นไปตามชุดข้อสอบ</p>' : res ? `<p class="pf-note">ตรวจไปแล้ว ${res} แผ่น จึงเปลี่ยนจำนวนข้อไม่ได้ ถ้าต้องการจำนวนข้อใหม่ ให้ทำสำเนาในแท็บเพิ่มเติม</p>` : `<div class="pf-q"><span>จำนวนข้อ</span><div class="pf-chips">${[10, 20, 30, 40, 50, 60, 80].map((v) => chip('n', v, v, w.n === v)).join('')}<label class="pf-num">อื่น ๆ <input class="input" data-n inputmode="numeric" maxlength="2" value="${w.n}" aria-label="จำนวนข้อ"></label></div></div>
      <div class="pf-q"><span>ตัวเลือกต่อข้อ</span><div class="pf-chips">${[4, 5, 3, 2].map((v) => chip('nc', v, `${v} ตัวเลือก`, w.nc === v)).join('')}</div></div>`)
      + `<div class="pf-q"><span>กระดาษคำตอบ</span>${sheetGrid(w.sheet, w.n, mini)}</div>${p.printedAt && !res ? '<p class="pf-note warn">ชุดนี้พิมพ์ไปแล้ว ถ้าเปลี่ยนจำนวนข้อหรือแบบกระดาษ ต้องพิมพ์ใหม่</p>' : ''}${res ? '<p class="pf-note warn">ตรวจไปแล้ว จึงสลับได้เฉพาะระหว่างกระดาษเดิมกับแถบน้ำตาล</p>' : ''}`,
    more: () => `<div class="pf-q"><span>หมวดการสอบ</span><div class="pf-chips">${Object.entries(KINDS).map(([k, v]) => chip('kind', k, v.name, w.kind === k)).join('')}</div></div>
      <div class="pf-acts"><button type="button" data-act="dup"><b>ทำสำเนาชุดนี้</b><small>ได้ชุดใหม่ที่ตั้งค่าเหมือนกัน ไม่มีคะแนนติดไป</small></button>
        <button type="button" data-act="brand"><b>ชื่อโรงเรียนและโลโก้</b><small>ใช้บนหัวกระดาษคำตอบทุกชุด</small></button>
        <button type="button" data-act="del" class="bad"><b>ลบชุดนี้</b><small>ย้ายไปถังขยะ กู้คืนได้</small></button></div>`,
  };
  const draw = (sw) => {
    const top = dlg.querySelector('.pf-body')?.scrollTop || 0;
    dlg.innerHTML = `<header class="pf-top"><div><small>ตั้งค่า</small><b>${esc(p.title)}</b></div><button type="button" class="pf-x" data-x aria-label="ปิด">✕</button></header>
      <nav class="pf-tabs" role="tablist">${Object.entries(T).map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${t}${k === 'key' && w.key.some((x) => x < 0) ? '<i aria-label="ยังใส่ไม่ครบ"></i>' : ''}</button>`).join('')}</nav>
      <div class="pf-body">${B[tab]()}</div>
      <footer class="pf-foot"><button type="button" class="pf-b" data-x>ปิด</button><button type="button" class="pf-b go" data-save>บันทึก</button></footer>`;
    keyFn = tab === 'key' ? keypad(dlg.querySelector('#stKey'), w.key, nch, () => {}) : null;
    if (!sw) dlg.querySelector('.pf-body').scrollTop = top;
  };
  const leave = () => { if (dirty() && !confirm('ยังไม่ได้บันทึก ปิดโดยไม่บันทึกใช่ไหม')) return false; dlg.close(); return true; };
  dlg.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b || busy) return; const D = b.dataset;
    if (D.x != null) return leave();
    if (D.tab) { tab = D.tab; return draw(true); }
    if (D.act) { if (D.act !== 'brand' && !leave()) return; return act(D.act); }
    if (D.save != null) {
      if (list.length && !w.cls.length) { tab = 'rooms'; draw(true); return toast('เลือกห้องที่สอบอย่างน้อย 1 ห้อง'); }
      busy = true; b.disabled = true; b.textContent = 'กำลังบันทึก…';
      const ok = await save({ ...w, title: w.title || p.title, nch }); busy = false;
      if (ok) dlg.close(); else { b.disabled = false; b.textContent = 'บันทึก'; } return;
    }
    if (D.pts) w.pts = +D.pts;
    else if (D.cls) w.cls = w.cls.includes(D.cls) ? w.cls.filter((x) => x !== D.cls) : [...w.cls, D.cls];
    else if (D.n) { w.n = +D.n; resize(); }
    else if (D.nc) { w.nc = +D.nc; resize(); }
    else if (D.kind) w.kind = D.kind;
    else if (D.sheet) { const own = fmtOf({ ...p, xsheet: null }); if (res && D.sheet !== 'x' && D.sheet !== own) return toast('ตรวจไปแล้ว เปลี่ยนแบบกระดาษไม่ได้'); if (D.sheet === 'x' && nch.some((c) => c > 5)) return; w.sheet = D.sheet; }
    else return;
    draw();
  };
  dlg.oninput = (e) => readField(w, e.target);
  dlg.onchange = (e) => { if (e.target.dataset.n != null) { w.n = +e.target.value.replace(/\D/g, '') || p.n; resize(); draw(); } };
  dlg.onkeydown = (e) => { if (keyFn?.(e)) e.preventDefault(); };
  dlg.oncancel = (e) => { if (dirty()) { e.preventDefault(); leave(); } };
  draw(true); if (!dlg.open) dlg.showModal();
}

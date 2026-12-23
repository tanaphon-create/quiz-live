// ข้อสอบกระดาษ (จอครู): เลือกชุดข้อสอบ + ห้อง → พิมพ์ข้อสอบ/กระดาษคำตอบ (แผ่นเดียวกันทั้งห้อง: นักเรียนฝนเลขประจำตัว + กากบาทคำตอบ) → สแกนตรวจด้วยกล้อง → ผล/บันทึกลงสมุดคะแนน
// เก็บที่ quiz/banks/{uid}/papers/{pid} (เฉพาะครู) · ผลสแกนอยู่ใน papers/{pid}/results/{sid}
import { $, esc, toast } from './ui.js';
import { toTrash, openTrash } from './trash.js';
import { TH, sheetHtml3, idLenOf, SHEET_CSS, FMT, fmtOf, layout3 } from './omr.js?v=20261223b';

import { KINDS, CATS, kindOf, kindFor, link } from './exam-kind.js?v=20261223b';
import { keyTxt, openWizard, openSettings } from './paper-form.js?v=20261223b';
import { sendToBook } from './to-book.js?v=20261223b';
let brand = { school: '', logo: '' };   // หัวกระดาษคำตอบ: ชื่อโรงเรียน + โลโก้ (quiz/banks/{uid}/settings/sheetBrand)
let X = null, papers = {}, classes = null, view = { open: '', subj: 'all' }, wizard = null; const stepAt = {};
// คะแนน: ข้อละ 1 หรือ ข้อละ 0.5 (= คะแนนรวม ÷ 2)
const ptsOf = (p) => (+p?.pts === 0.5 ? 0.5 : 1);
const fmtS = (v) => (Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1));
const scoreOf = (p, key, ans) => key.reduce((a, k, i) => a + (k >= 0 && ans?.[i] === k ? 1 : 0), 0) * ptsOf(p);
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
const clsLabel = (sel) => (!classes?.length || sel.length === classes.length ? ALL_CLS : sel.map((id) => classes.find((c) => c.id === id)?.name || id).join(', '));
const usableQ = (q) => q && String(q.text || '').trim() && (q.choices || []).filter((c) => String(c ?? '').trim()).length >= 2;


export function initPaper(ctx) { X = ctx; X.box.addEventListener('click', onClick); }
async function loadClasses() {
  classes = null; wizard?.refresh();
  for (let i = 0; i < 2 && !classes?.length; i++) { try { classes = (await X.bookApi({ action: 'classes' })).classes || []; } catch (e) { console.warn('classes', e); classes = []; if (!i) await new Promise((r) => setTimeout(r, 1500)); } }
  wizard?.refresh();
}
export async function renderPaper(reload = true) {
  if (!X) return;
  if (reload) {
    try { const [ps, br] = await Promise.all([X.DB.get(`quiz/banks/${X.me()}/papers`), X.DB.get(`quiz/banks/${X.me()}/settings/sheetBrand`).catch(() => null)]); papers = ps || {}; brand = { school: br?.school || '', logo: br?.logo || '' }; }
    catch (e) { console.error(e); if (!Object.keys(papers).length) { X.box.innerHTML = '<p class="bk-empty">โหลดชุดข้อสอบไม่ได้ ตรวจอินเทอร์เน็ตแล้ว <button type="button" class="btn light sm" data-pp="again">ลองใหม่</button></p>'; return; } toast('โหลดข้อมูลล่าสุดไม่ได้ แสดงข้อมูลเดิมไปก่อน'); }
  }
  if (!classes?.length) loadClasses();
  draw();
  const q = new URLSearchParams(location.search); if (q.has('new')) { q.delete('new'); history.replaceState(null, '', '?' + q); newPaper(); }
}
export function newPaper(setId = '') {
  if (setId) { try { localStorage.setItem('gc_paper_draft_' + X.kind, JSON.stringify({ ...(JSON.parse(localStorage.getItem('gc_paper_draft_' + X.kind) || 'null') || {}), key: [], step: 0, src: 'bank', setId, at: Date.now() })); } catch {} }
  wizard = openWizard({ kind: X.kind, classes: () => classes, sets: () => X.sets(), mini, usableQ, create: createPaper, reloadClasses: loadClasses });
}
const G3 = (n) => `img/g3/${n}.webp?v=20261223b`;
function draw() {
  const all = Object.entries(papers).filter(([, p]) => p && kindOf(p) === X.kind).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  const subs = [...new Set(all.map(([, p]) => subjOf(p)))].sort((a, b) => a.localeCompare(b, 'th'));
  if (view.subj !== 'all' && !subs.includes(view.subj)) view.subj = 'all';
  const list = all.filter(([pid, p]) => view.subj === 'all' || subjOf(p) === view.subj || pid === view.open);
  X.box.innerHTML = `<div class="px-head"><div><h2>ข้อสอบกระดาษ</h2><p class="muted">ทำกระดาษคำตอบ ตรวจด้วยกล้อง แล้วส่งคะแนนเข้าสมุด</p></div>
      ${all.length ? '<button type="button" class="px-new" data-pp="new">＋ สร้างชุดใหม่</button>' : ''}</div>
    ${subs.length > 1 && all.length > 3 ? `<div class="pf-chips px-filter" role="group" aria-label="กรองตามวิชา"><button type="button" class="pf-chip${view.subj === 'all' ? ' on' : ''}" data-ppsubj="all">ทุกวิชา</button>${subs.map((g) => `<button type="button" class="pf-chip${view.subj === g ? ' on' : ''}" data-ppsubj="${esc(g)}">${esc(g)}</button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="px-list">${list.map(([pid, p]) => card(pid, p)).join('')}</div>` : `<div class="px-empty"><img src="${G3('exam')}" alt="" width="150" height="150"><b>ยังไม่มีชุดสอบในหมวด${KINDS[X.kind].name}</b><p>ตอบคำถามไม่กี่ข้อ ก็ได้กระดาษคำตอบพร้อมพิมพ์</p><button type="button" class="px-new" data-pp="new">＋ สร้างชุดแรก</button></div>`}
    <div class="px-tools"><a href="${link('scan.html?kind=' + X.kind)}">หน้ารวมสแกนตรวจ</a><button type="button" data-ppbrand>ชื่อโรงเรียนและโลโก้บนกระดาษ</button><button type="button" data-pp="trash">ถังขยะ</button></div>`;
  if (view.open) drawQr(view.open);
}
/* ── สร้างชุดใหม่จากค่าที่เลือกในหน้าสร้าง ── */
async function createPaper(w) {
  const sel = w.cls.filter((id) => classes.some((c) => c.id === id)), R = allRoster(sel), pid = 'p' + Date.now().toString(36);
  if (!sel.length) { toast('เลือกห้องที่สอบอย่างน้อย 1 ห้อง'); return false; }
  const type = w.sheet === 'x' ? { xsheet: true } : w.sheet === 'std' ? {} : { fmt: w.sheet }, max = w.sheet === 'x' ? 60 : FMT[w.sheet].max;
  const base = { pts: w.pts === 0.5 ? 0.5 : 1, term: w.term || '1', year: w.year, minutes: w.minutes || 0, indicators: String(w.indicators || '').slice(0, 300), subjCode: w.subjCode || '', ...type, sheetV: 3, idLen: idLenOf({ roster: allRoster().roster }), classId: '', className: clsLabel(sel), clsSel: sel, ...R, createdAt: Date.now() };
  let rec;
  if (w.src === 'bank') {
    const set = X.sets()[w.setId]; if (!set) { toast('ไม่พบชุดข้อสอบนี้ในคลัง'); return false; }
    const qs = set.questions.filter(usableQ).slice(0, max);
    const questions = qs.map((q) => { const ch = (q.choices || []).slice(0, q.type === 'tf' ? 2 : 4).map((c) => String(c ?? '')); while (ch.length > 2 && !ch[ch.length - 1].trim()) ch.pop(); return { text: String(q.text), choices: ch }; });
    rec = { ...base, title: w.title || set.title, kind: kindFor(w.title, X.kind), subject: w.subject || set.subject || '', setId: set.id, n: qs.length, key: qs.map((q) => Math.min(+q.correct || 0, (q.type === 'tf' ? 2 : 4) - 1)), nch: questions.map((q) => Math.min(5, q.choices.length)), questions };
  } else rec = { ...base, title: w.title || `สอบ ${w.n} ข้อ`, kind: kindFor(w.title, X.kind), subject: w.subject || '', sheetOnly: true, n: w.n, key: w.key.slice(), nch: Array(w.n).fill(w.nc) };
  try { await X.DB.set(`quiz/banks/${X.me()}/papers/${pid}`, rec); } catch (e) { console.error(e); toast('สร้างไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่ (ค่าที่กรอกยังอยู่ครบ)', 4000); return false; }
  papers[pid] = rec; view.subj = 'all'; draw(); moved(rec) || toast('สร้างแล้ว ทำตามปุ่มที่ผีน้อยยืนอยู่ได้เลย', 3500);
  X.box.querySelector(`[data-card="${pid}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return true;
}
/* ── ตั้งค่ารวม ── */
function settings(pid, tab) {
  const p = papers[pid], sel0 = p.clsSel || (p.className === ALL_CLS ? (classes || []).map((c) => c.id) : p.classId ? [p.classId] : []);
  openSettings({ pid, p: { ...p, kind: kindOf(p) }, tab, classes: () => classes, mini, clsSel: sel0, act: (a) => (a === 'dup' ? duplicate(pid) : a === 'del' ? remove(pid) : openBrandDlg()), save: async (w) => {
    const h = { title: w.title, subject: w.subject, subjCode: w.subjCode, pts: w.pts, term: w.term, year: w.year, minutes: w.minutes, indicators: w.indicators, n: w.n, nch: w.nch, key: w.key, kind: w.kind || kindOf(p) };
    if (classes?.length && w.cls.length) {
      const R = allRoster(w.cls), out = Object.keys(p.results || {}).filter((s) => p.roster?.[s] != null && !R.roster[s]);
      if (out.length && !confirm(`มีคะแนนของนักเรียนที่ไม่อยู่ในห้องที่เลือก ${out.length} คน\nคะแนนยังเก็บไว้ แต่จะไม่แสดงและไม่ส่งเข้าสมุดคะแนน บันทึกต่อไหม`)) return false;
      Object.assign(h, R, { clsSel: w.cls, className: clsLabel(w.cls) });
    }
    const up = { ...h, xsheet: w.sheet === 'x' ? true : null };
    if (w.sheet !== 'x') up.fmt = w.sheet === 'std' ? null : w.sheet;
    const layout = w.n !== p.n || (w.sheet !== 'x' && w.sheet !== fmtOf({ ...p, xsheet: null })) || String(w.nch) !== String(p.nch);
    if (layout && p.printedAt) up.printedAt = null;
    const re = w.pts !== ptsOf(p) || String(w.key) !== String(p.key), sc = {};
    if (re) for (const [sid, r] of Object.entries(p.results || {})) up[`results/${sid}/score`] = sc[sid] = scoreOf(h, w.key, r.ans);
    try { await X.DB.update(`quiz/banks/${X.me()}/papers/${pid}`, up); } catch (e) { console.error(e); toast('บันทึกไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่'); return false; }
    Object.assign(p, h); for (const k of ['xsheet', 'fmt', 'printedAt']) if (k in up) { if (up[k] == null) delete p[k]; else p[k] = up[k]; }
    for (const s in sc) p.results[s].score = sc[s];
    draw(); toast(kindOf(p) !== X.kind ? `ย้ายไปหมวด${KINDS[p.kind].name}แล้ว` : Object.keys(sc).length ? `บันทึกแล้ว คิดคะแนนใหม่ ${Object.keys(sc).length} คน` : 'บันทึกแล้ว', 3000); return true;
  } });
}
async function duplicate(pid) {
  const { results, booked, printedAt, ...rec } = structuredClone(papers[pid]), id = 'p' + Date.now().toString(36);
  Object.assign(rec, { title: `${rec.title} (สำเนา)`.slice(0, 80), kind: kindOf(papers[pid]), createdAt: Date.now() });
  try { await X.DB.set(`quiz/banks/${X.me()}/papers/${id}`, rec); } catch (e) { console.error(e); return toast('ทำสำเนาไม่สำเร็จ ลองใหม่'); }
  papers[id] = rec; draw(); toast('ทำสำเนาแล้ว แก้ชื่อได้เลย'); settings(id, 'info');
}
async function remove(pid) {
  const p = papers[pid], n = Object.keys(p.results || {}).length;
  if (!confirm(`ลบชุด “${p.title}” ใช่ไหม\n${n ? `คะแนนที่ตรวจไว้ ${n} คนจะย้ายไปถังขยะด้วย ` : ''}กู้คืนได้จากถังขยะ (คะแนนที่ส่งเข้าสมุดคะแนนแล้วยังอยู่)`)) return;
  try { await toTrash(X.DB, X.me(), 'papers', pid, `${p.title} · ${p.className || ''}`, (await X.DB.get(`quiz/banks/${X.me()}/papers/${pid}`)) || p); } catch (err) { console.error(err); return toast('ลบไม่สำเร็จ ตรวจอินเทอร์เน็ต'); }
  delete papers[pid]; draw(); toast('ย้ายไปถังขยะแล้ว');
}
// ชื่อชุดบอกหมวดอื่น (เช่น สร้าง "สอบกลางภาค" จากหน้านอกตาราง) → ย้ายไปหน้าหมวดนั้นให้
function moved(rec) { if (rec.kind === X.kind) return false; toast(`ชุดนี้อยู่ในหมวด${KINDS[rec.kind].name} กำลังพาไป…`, 3000); setTimeout(() => { location.href = link(`exam.html?kind=${rec.kind}&tab=paper`); }, 900); return true; }
const keyMissing = (p) => (p.key || []).filter((k) => k < 0).length;
/* การ์ด = เส้นทาง 4 ขั้น กดแต่ละขั้นได้เลย ผีน้อยยืนตรงขั้นที่ต้องทำต่อ */
function stepsOf(p) {
  const res = Object.values(p.results || {}), done = activeRoster(p).filter(([s]) => p.results?.[s]).length, total = activeRoster(p).length, miss = keyMissing(p), sent = p.booked?.at || 0, newer = sent && res.some((r) => (r.at || 0) > sent);
  const S = [
    { a: 'key', t: 'เฉลย', ok: !miss, s: miss ? `ขาด ${miss} ข้อ` : 'ครบแล้ว', go: 'ใส่เฉลย' },
    p.xsheet ? { a: '', t: 'กระดาษ', ok: true, s: 'ซื้อจากร้าน', go: '' } : { a: 'sheets', t: 'พิมพ์', ok: !!p.printedAt || done > 0, s: p.printedAt || done ? 'พิมพ์แล้ว' : 'ยังไม่พิมพ์', go: 'พิมพ์กระดาษคำตอบ' },
    { a: 'scan', t: 'ตรวจ', ok: total > 0 && done >= total, s: `${done}/${total} คน`, go: done ? 'สแกนตรวจต่อ' : 'สแกนตรวจ' },
    { a: 'book', t: 'ส่งคะแนน', ok: !!sent && !newer, s: newer ? 'มีคะแนนใหม่' : sent ? 'ส่งแล้ว' : 'ยังไม่ส่ง', go: newer ? 'ส่งคะแนนอีกครั้ง' : 'ส่งเข้าสมุดคะแนน', off: !done },
  ];
  let at = S.findIndex((x) => !x.ok); if (at === 2 && S[3].ok) at = -1;   // ส่งแล้วแต่มีคนขาดสอบ = ถือว่าจบ
  return { S, at: at < 0 ? 4 : at, done, total };
}
function card(pid, p) {
  const { S, at, done, total } = stepsOf(p), open = view.open === pid, fin = at === 4, cur = S[at], from = stepAt[pid] ?? at; stepAt[pid] = at;
  const rs = activeRoster(p).map(([s]) => p.results?.[s]).filter(Boolean), avg = rs.length ? rs.reduce((a, r) => a + (+r.score || 0), 0) / rs.length : 0;
  const btn = (x, cls, label, i) => (x.a === 'scan' ? `<a class="${cls}" href="${scanUrl(pid, pageOf(p))}" target="_blank" rel="noopener"${i != null ? ` data-i="${i}"` : ''}>${label}</a>` : `<button type="button" class="${cls}" ${x.a ? `data-pp="${x.a}" data-id="${pid}"` : 'disabled'} ${x.off ? 'disabled' : ''}>${label}</button>`);
  return `<article class="px-card${open ? ' open' : ''}${fin ? ' fin' : ''}" data-card="${pid}">
    <div class="px-t"><div><h3>${esc(p.title)}</h3><p>${esc([p.subjCode, p.subject].filter(Boolean).join(' ') || 'ไม่ระบุวิชา')} · ${esc(p.className)}</p><p>${p.n} ข้อ เต็ม ${fmtS(p.n * ptsOf(p))} คะแนน · ${p.xsheet ? 'กระดาษแถบน้ำตาล' : FMT[fmtOf(p)].name}${rs.length ? ` · เฉลี่ย <b>${avg.toFixed(1)}</b>` : ''}</p></div>
      <button type="button" class="px-set" data-pp="head" data-id="${pid}">ตั้งค่า</button></div>
    <ol class="px-track" style="--at:${Math.min(at, 3)};--from:${Math.min(from, 3)}"><img class="px-gh${from !== at ? ' walk' : ''}" src="${G3(fin ? 'trophy' : 'wave')}" alt="" width="54" height="54">
      ${S.map((x, i) => `<li class="${x.ok ? 'ok' : i === at ? 'on' : ''}">${btn(x, 'px-st', `<i>${x.ok ? '✓' : i + 1}</i><b>${x.t}</b><small>${x.s}</small>`, i)}</li>`).join('')}</ol>
    <div class="px-go">${fin ? `<p class="px-fin">เรียบร้อยแล้ว${total > done ? ` ยังไม่มีคะแนน ${total - done} คน` : ' ครบทุกคน'}</p>` : btn(cur, 'px-main', cur.go)}
      ${at === 2 && done ? btn(S[3], 'px-sub', S[3].go) : ''}${p.questions ? `<button type="button" class="px-sub" data-pp="paper" data-id="${pid}">พิมพ์ข้อสอบ</button>` : ''}<button type="button" class="px-sub" data-pp="toggle" data-id="${pid}" aria-expanded="${open}">${open ? 'ซ่อนผล' : 'ดูผลและเช็คชื่อ'}</button></div>
    ${open ? detail(pid, p) : ''}</article>`;
}
// ชุดที่ใช้กระดาษกากบาท (แถบน้ำตาล) → หน้าตรวจกากบาท · ชุดอื่น → หน้าสแกนกระดาษของระบบ
const pageOf = (p) => (p?.xsheet ? 'xscan.html' : 'scan.html');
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
async function onClick(e) {
  if (e.target.closest('[data-ppbrand]')) return openBrandDlg();
  const sb = e.target.closest('[data-ppsubj]'); if (sb) { view.subj = sb.dataset.ppsubj; return draw(); }
  const b = e.target.closest('[data-pp]'); if (!b) return;
  const pid = b.dataset.id, p = papers[pid], a = b.dataset.pp;
  if (a === 'new') return newPaper();
  if (a === 'again') return renderPaper(true);
  if (a === 'toggle') { view.open = view.open === pid ? '' : pid; draw(); return; }
  if (a === 'reload') { await renderPaper(true); toast('โหลดผลล่าสุดแล้ว'); return; }
  if (a === 'paper') return printPaper(p);
  if (a === 'key') return settings(pid, 'key');
  if (a === 'head') return settings(pid, 'info');
  if (a === 'sheets') return openPrintDlg(pid, p);
  if (a === 'csv') return csv(p);
  if (a === 'book') return saveBook(pid, p);
  if (a === 'trash') return openTrash(X.DB, X.me(), ['papers'], async () => { papers = (await X.DB.get(`quiz/banks/${X.me()}/papers`)) || {}; draw(); });
}
function drawQr(pid) { const el = document.getElementById('ppQr-' + pid); if (el && window.QRCode) { el.innerHTML = ''; new window.QRCode(el, { text: scanUrl(pid, pageOf(papers[pid])), width: 132, height: 132, colorDark: '#2B2350', colorLight: '#ffffff' }); } }

/* ───────── พิมพ์ ───────── */
function printWin(title, body, btns = '<button onclick="print()">🖨 พิมพ์</button>', bodyCls = '', css = '') {
  const w = window.open('', '_blank'); if (!w) { toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ อนุญาตป๊อปอัปก่อน แล้วลองใหม่', 4000); return false; }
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
    dlg.querySelector('#pdGo').onclick = () => { dlg.close(); if (printSheets(pid, p, { ...o, group: gs.find((g) => g.id === o.cls) }) === false) return; p.printedAt = Date.now(); X.DB.set(`quiz/banks/${X.me()}/papers/${pid}/printedAt`, p.printedAt).catch(() => {}); draw(); };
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
  return printWin(`กระดาษคำตอบ ${p.title} · ${p.className}`, body,
    `<span style="font-weight:400;font-size:13px">ทุกแผ่นเหมือนกัน${half ? ' · ตัดกลางตามเส้นประ' : ''}</span><button onclick="document.body.classList.add('copies');print()">🖨 พิมพ์ 1 แผ่น (ไปถ่ายเอกสาร)</button><button onclick="document.body.classList.remove('copies');print();document.body.classList.add('copies')">🖨 พิมพ์ครบ ${n} คน (${N} แผ่น)</button>`, 'copies', css);
}
function csv(p) {
  const res = p.results || {};
  const rows = [['ห้อง', 'เลขประจำตัว', 'ชื่อ', 'สถานะ', 'คะแนน', 'เต็ม', `ผล (ผ่าน ≥ ${PASS_AT})`, ...p.key.map((_, i) => 'ข้อ ' + (i + 1))],
    ...activeRoster(p).map(([sid, name]) => { const r = res[sid]; return [clsNameOf(p, sid), sid, name, r ? 'ตรวจแล้ว' : 'ยังไม่ส่ง', r ? r.score : '', p.n * ptsOf(p), r ? (passed(r) ? 'ผ่าน' : 'ไม่ผ่าน') : '', ...p.key.map((_, i) => (r ? (r.ans?.[i] >= 0 ? TH[r.ans[i]] : r.ans?.[i] === -2 ? 'ซ้ำ' : '-') : ''))]; })];
  const s = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); a.download = `ผลสอบ-${p.title}-${p.className}.csv`; a.click();
}
function saveBook(pid, p) {
  sendToBook({ pid, p, bookApi: X.bookApi, onSent: (b) => { p.booked = b; X.DB.set(`quiz/banks/${X.me()}/papers/${pid}/booked`, b).catch(() => {}); draw(); } });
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

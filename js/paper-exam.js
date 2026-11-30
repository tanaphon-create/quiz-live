// ข้อสอบกระดาษ (จอครู): เลือกชุดข้อสอบ + ห้อง → พิมพ์ข้อสอบ/กระดาษคำตอบรายคน (มี QR) → สแกนตรวจด้วยกล้อง → ผล/บันทึกลงสมุดคะแนน
// เก็บที่ quiz/banks/{uid}/papers/{pid} (เฉพาะครู) · ผลสแกนอยู่ใน papers/{pid}/results/{sid}
import { $, esc, toast } from './ui.js';
import { TH, MAXQ, sheetHtml, SHEET_CSS } from './omr.js?v=20261130a';

const CATS = { quiz: 'สอบย่อย', mid: 'สอบกลางภาค', final: 'สอบปลายภาค', work: 'งาน/การบ้าน', ex: 'แบบฝึกหัด', att: 'จิตพิสัย' };
let X = null, papers = {}, classes = null, view = { open: '' };
const subjOf = (s) => String(s?.subject || '').trim() || 'ไม่ระบุวิชา';
const usableQ = (q) => q && String(q.text || '').trim() && (q.choices || []).filter((c) => String(c ?? '').trim()).length >= 2;

export function initPaper(ctx) { X = ctx; X.box.addEventListener('click', onClick); X.box.addEventListener('change', onChange); }
export async function renderPaper(reload = true) {
  if (!X) return;
  if (reload) papers = (await X.DB.get(`quiz/banks/${X.me()}/papers`)) || {};
  if (!classes) X.bookApi({ action: 'classes' }).then((j) => { classes = j.classes || []; draw(); }).catch(() => { classes = []; draw(); });
  draw();
}
function draw() {
  const sets = Object.values(X.sets()).filter((s) => (s.questions || []).some(usableQ));
  const subs = [...new Set(sets.map(subjOf))].sort((a, b) => a.localeCompare(b, 'th'));
  const list = Object.entries(papers).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  X.box.innerHTML = `<div class="bk-head"><div><h2>🖨 ข้อสอบกระดาษ · สแกนตรวจด้วยกล้อง</h2><p class="muted">พิมพ์ข้อสอบ + กระดาษคำตอบรายคน (มี QR ชื่อ/เลขประจำตัว/ห้อง) → นักเรียนระบายคำตอบ → ครูสแกนด้วยมือถือ ตรวจและบันทึกคะแนนทันที</p></div></div>
    <form class="pp-new" id="ppNew">
      <h3>＋ สร้างชุดข้อสอบกระดาษ</h3>
      <div class="ex-grid2">
        <label class="field"><span>ชุดข้อสอบ (จากคลังข้อสอบ)</span><select class="input" id="ppSet" required>${subs.map((g) => `<optgroup label="📘 ${esc(g)}">${sets.filter((s) => subjOf(s) === g).map((s) => `<option value="${esc(s.id)}">${esc(s.title)} (${s.questions.filter(usableQ).length} ข้อ)</option>`).join('')}</optgroup>`).join('') || '<option value="">— ยังไม่มีชุดข้อสอบ —</option>'}</select></label>
        <label class="field"><span>ห้องเรียน (รายชื่อจากสมุดคะแนน)</span><select class="input" id="ppCls" required>${classes === null ? '<option value="">กำลังโหลด…</option>' : classes.length ? classes.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${(c.students || []).length} คน)</option>`).join('') : '<option value="">— โหลดสมุดคะแนนไม่ได้ —</option>'}</select></label>
      </div>
      <p class="hint">ข้อสอบไม่เกิน ${MAXQ} ข้อ · ข้อละ 1 คะแนน · กระดาษคำตอบ 1 แผ่นต่อนักเรียน 1 คน (A4)</p>
      <div class="row end"><button class="btn gold" id="ppCreate" ${sets.length && classes?.length ? '' : 'disabled'}>＋ สร้าง</button></div>
    </form>
    ${list.length ? `<div class="pp-list">${list.map(([pid, p]) => card(pid, p)).join('')}</div>` : '<p class="bk-empty">ยังไม่มีชุดข้อสอบกระดาษ</p>'}`;
}
function card(pid, p) {
  const res = p.results || {}, done = Object.keys(res).length, total = Object.keys(p.roster || {}).length;
  const avg = done ? Object.values(res).reduce((a, r) => a + (r.score || 0), 0) / done : 0;
  const open = view.open === pid;
  return `<article class="pp-card${open ? ' open' : ''}">
    <div class="pp-top"><div><b>📄 ${esc(p.title)}</b><small>📘 ${esc(subjOf(p))} · 🏫 ${esc(p.className)} · ${p.n} ข้อ · ${new Date(p.createdAt).toLocaleDateString('th-TH', { dateStyle: 'medium' })}</small></div>
      <div class="pp-stat"><b>${done}</b>/${total} ตรวจแล้ว${done ? ` · เฉลี่ย ${avg.toFixed(1)}/${p.n}` : ''}<div class="rm-bar"><i style="width:${total ? (done / total) * 100 : 0}%"></i></div></div></div>
    <div class="pp-acts">
      <button class="btn light sm" data-pp="paper" data-id="${pid}">🖨 พิมพ์ข้อสอบ</button>
      <button class="btn light sm" data-pp="sheets" data-id="${pid}">🖨 พิมพ์กระดาษคำตอบ (${total} แผ่น)</button>
      <a class="btn gold sm" href="${scanUrl(pid)}" target="_blank" rel="noopener">📷 สแกนตรวจ</a>
      <button class="btn light sm" data-pp="toggle" data-id="${pid}">${open ? '▲ ซ่อนผล' : '📊 ผลคะแนน / เช็คชื่อ'}</button>
      <button class="btn green sm" data-pp="book" data-id="${pid}" ${done ? '' : 'disabled'}>💾 บันทึกลงสมุดคะแนน</button>
      <button class="btn light sm ex-danger" data-pp="del" data-id="${pid}" title="ลบ">🗑</button>
    </div>
    ${open ? detail(pid, p) : ''}</article>`;
}
const scanUrl = (pid) => { const u = new URL('scan.html', location.href); u.search = ''; u.searchParams.set('p', pid); if (X.DB.mode === 'local' && new URLSearchParams(location.search).has('local')) u.searchParams.set('local', '1'); return u.href; };
function detail(pid, p) {
  const res = p.results || {}, roster = Object.entries(p.roster || {});
  const right = p.key.map((k, i) => Object.values(res).filter((r) => r.ans?.[i] === k).length), done = Object.keys(res).length || 1;
  return `<div class="pp-detail">
    <div class="pp-scanqr"><div id="ppQr-${pid}" class="pp-qr"></div><div><b>📱 เปิดหน้าสแกนบนมือถือครู</b><small>สแกน QR นี้ด้วยกล้องมือถือ (ต้องล็อกอินบัญชีครู) แล้วส่องกระดาษคำตอบทีละแผ่น — ระบบอ่านชื่อจาก QR ตรวจ และบันทึกให้ทันที</small><code>${esc(scanUrl(pid))}</code></div></div>
    <h4>🔑 เฉลย และร้อยละที่ตอบถูกรายข้อ</h4>
    <div class="pp-key">${p.key.map((k, i) => `<span class="${right[i] / done < 0.5 && Object.keys(res).length ? 'hard' : ''}"><i>${i + 1}</i><b>${TH[k]}</b><small>${Object.keys(res).length ? Math.round((right[i] / done) * 100) + '%' : ''}</small></span>`).join('')}</div>
    <h4>✅ เช็คชื่อ / คะแนนรายคน <small class="muted">${Object.keys(res).length}/${roster.length} คน</small></h4>
    <div class="ex-tbl-wrap"><table class="ex-tbl"><thead><tr><th>เลขประจำตัว</th><th>ชื่อ</th><th>สถานะ</th><th>คะแนน (เต็ม ${p.n})</th><th>เวลา</th></tr></thead><tbody>
    ${roster.map(([sid, name]) => { const r = res[sid]; return `<tr class="${r ? '' : 'r-miss'}"><td>${esc(sid)}</td><td>${esc(name)}</td><td>${r ? '✅ ตรวจแล้ว' : '⬜ ยังไม่ส่ง'}</td><td>${r ? `<b>${r.score}</b>` : '–'}</td><td>${r ? new Date(r.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : ''}</td></tr>`; }).join('')}
    </tbody></table></div>
    <div class="row end"><button class="btn light sm" data-pp="csv" data-id="${pid}">⤓ ดาวน์โหลด CSV</button><button class="btn light sm" data-pp="reload" data-id="${pid}">🔄 โหลดผลล่าสุด</button></div></div>`;
}
async function onChange() {}
async function onClick(e) {
  const b = e.target.closest('[data-pp], #ppCreate'); if (!b) return;
  if (b.id === 'ppCreate') { e.preventDefault(); return create(); }
  const pid = b.dataset.id, p = papers[pid], a = b.dataset.pp;
  if (a === 'toggle') { view.open = view.open === pid ? '' : pid; draw(); if (view.open) drawQr(pid); return; }
  if (a === 'reload') { await renderPaper(true); view.open = pid; draw(); drawQr(pid); return; }
  if (a === 'paper') return printPaper(p);
  if (a === 'sheets') return printSheets(pid, p);
  if (a === 'csv') return csv(p);
  if (a === 'book') return saveBook(pid, p);
  if (a === 'del') { if (!confirm(`ลบชุด “${p.title}” (${p.className})?\nผลการสแกนในชุดนี้จะหายด้วย (คะแนนที่บันทึกลงสมุดคะแนนแล้วยังอยู่)`)) return; await X.DB.remove(`quiz/banks/${X.me()}/papers/${pid}`); delete papers[pid]; draw(); toast('ลบแล้ว'); }
}
function drawQr(pid) { const el = document.getElementById('ppQr-' + pid); if (el && window.QRCode) { el.innerHTML = ''; new window.QRCode(el, { text: scanUrl(pid), width: 132, height: 132, colorDark: '#2B2350', colorLight: '#ffffff' }); } }

async function create() {
  const set = X.sets()[$('#ppSet').value], cls = classes?.find((c) => c.id === $('#ppCls').value);
  if (!set || !cls) return toast('เลือกชุดข้อสอบและห้องเรียนก่อน');
  const qs = set.questions.filter(usableQ).slice(0, MAXQ);
  const questions = qs.map((q) => { const ch = (q.choices || []).slice(0, q.type === 'tf' ? 2 : 4).map((c) => String(c ?? '')); while (ch.length > 2 && !ch[ch.length - 1].trim()) ch.pop(); return { text: String(q.text), choices: ch }; });
  const roster = {}; for (const s of cls.students || []) { const k = String(s.code || '').replace(/\D/g, ''); if (k) roster[k] = String(s.name || '').slice(0, 60); }
  const pid = 'p' + Date.now().toString(36);
  const rec = { title: set.title, subject: set.subject || '', setId: set.id, classId: cls.id, className: cls.name, roster, n: qs.length, key: qs.map((q) => Math.min(+q.correct || 0, (q.type === 'tf' ? 2 : 4) - 1)), nch: questions.map((q) => q.choices.length), questions, createdAt: Date.now() };
  $('#ppCreate').disabled = true;
  try { await X.DB.set(`quiz/banks/${X.me()}/papers/${pid}`, rec); papers[pid] = rec; view.open = pid; draw(); drawQr(pid); toast(`สร้างแล้ว — พิมพ์ข้อสอบและกระดาษคำตอบ ${Object.keys(roster).length} แผ่นได้เลย`, 4000); }
  catch (err) { console.error(err); toast('สร้างไม่สำเร็จ ลองใหม่อีกครั้ง'); $('#ppCreate').disabled = false; }
}

/* ───────── พิมพ์ ───────── */
function printWin(title, body) {
  const w = window.open('', '_blank'); if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ — อนุญาตป๊อปอัปก่อน', 4000);
  w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${esc(title)}</title><link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap" rel="stylesheet"><style>${SHEET_CSS}</style></head><body><div class="bar">${esc(title)}<span style="flex:1"></span><button onclick="print()">🖨 พิมพ์</button></div>${body}</body></html>`);
  w.document.close();
}
function printPaper(p) {
  printWin(`ข้อสอบ ${p.title}`, `<div class="paper"><h1>แบบทดสอบ ${esc(p.title)}</h1><p>${esc(subjOf(p))} · ${p.n} ข้อ · ระบายคำตอบลงใน <b>กระดาษคำตอบ</b> ห้ามเขียนในข้อสอบ</p>
    ${p.questions.map((q, i) => `<div class="q"><b>${i + 1}.</b> ${esc(q.text)}<div class="ch">${q.choices.map((c, k) => `<span>${TH[k]}. ${esc(c)}</span>`).join('')}</div></div>`).join('')}</div>`);
}
function printSheets(pid, p) {
  if (!window.QRCode) return toast('กำลังโหลดตัวสร้าง QR — ลองอีกครั้งใน 2–3 วินาที');
  const sheets = Object.entries(p.roster || {}).map(([sid, name]) => sheetHtml({ title: p.title, subject: subjOf(p), className: p.className, sid, name, code: `GCP1:${pid}:${sid}`, nch: p.nch }));
  printWin(`กระดาษคำตอบ ${p.title} · ${p.className} (${sheets.length} แผ่น)`, sheets.join(''));
}
function csv(p) {
  const res = p.results || {};
  const rows = [['เลขประจำตัว', 'ชื่อ', 'สถานะ', 'คะแนน', 'เต็ม', ...p.key.map((_, i) => 'ข้อ ' + (i + 1))],
    ...Object.entries(p.roster || {}).map(([sid, name]) => { const r = res[sid]; return [sid, name, r ? 'ตรวจแล้ว' : 'ยังไม่ส่ง', r ? r.score : '', p.n, ...p.key.map((_, i) => (r ? (r.ans?.[i] >= 0 ? TH[r.ans[i]] : r.ans?.[i] === -2 ? 'ซ้ำ' : '-') : ''))]; })];
  const s = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); a.download = `ผลสอบ-${p.title}-${p.className}.csv`; a.click();
}
async function saveBook(pid, p) {
  const res = Object.values(p.results || {});
  const name = prompt(`ชื่อช่องคะแนนในสมุดคะแนน “${p.className}”\n(บันทึกซ้ำจะอัปเดตช่องเดิม · ${res.length} คน · เต็ม ${p.n})`, `สอบ ${p.title}`);
  if (name == null) return;
  const cat = 'quiz';
  try {
    const j = await X.bookApi({ action: 'setexam', classId: p.classId, ext: 'paper-' + pid, name: name.trim() || 'สอบ ' + p.title, max: p.n, cat, entries: res.map((r) => ({ code: r.sid, score: r.score })) });
    toast(`💾 บันทึกช่อง “${j.task}” ลง “${j.cls}” แล้ว ${j.set.length} คน${j.missing.length ? ` · ไม่พบเลข ${j.missing.join(', ')}` : ''}`, 5000);
  } catch (e) { console.error(e); toast(e?.error === 'auth' ? 'ต้องล็อกอินด้วยอีเมลครูก่อน' : 'บันทึกลงสมุดคะแนนไม่สำเร็จ ลองใหม่', 4000); }
}
export { CATS };

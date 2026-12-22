// ข้อสอบกระดาษ: แบบกระดาษคำตอบ (A4) + อ่านกระดาษคำตอบจากภาพถ่าย (OMR)
// พิกัดทั้งหมดเป็นมิลลิเมตรบนกระดาษ A4 ตั้ง (210 × 297) — ใช้ชุดเดียวกันทั้งตอนพิมพ์และตอนสแกน

export const TH = ['ก', 'ข', 'ค', 'ง', 'จ'];
export const PAGE = { w: 210, h: 297 };
export const MARK = { size: 10, pos: [[8, 8], [192, 8], [8, 279], [192, 279]] };   // มุมซ้ายบนของสี่เหลี่ยมดำ 4 มุม
export const MARK_C = MARK.pos.map(([x, y]) => [x + MARK.size / 2, y + MARK.size / 2]);
export const QR = { x: 170, y: 22, size: 26 };
export const QR_C = [[QR.x, QR.y], [QR.x + QR.size, QR.y], [QR.x + QR.size, QR.y + QR.size], [QR.x, QR.y + QR.size]];
export const MAXQ = 80;
const R_BUB = 2.8;

/* ตำแหน่งวงกลมคำตอบ: 1–4 คอลัมน์ ตามจำนวนข้อ */
export function layout(choicesPerQ) {
  const n = Math.min(MAXQ, choicesPerQ.length);
  const cols = n <= 20 ? 1 : n <= 40 ? 2 : n <= 60 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const top = 70, bottom = 272, left = 16, right = 194;
  const pitch = Math.min(10, (bottom - top) / rows), colW = (right - left) / cols;
  const sp = Math.min(11, (colW - 15) / 4);
  const qs = [];
  for (let i = 0; i < n; i++) {
    const c = Math.floor(i / rows), r = i % rows;
    const x0 = left + c * colW, y = top + pitch * (r + 0.5);
    qs.push({ q: i, numX: x0 + 1, y, bub: Array.from({ length: Math.max(2, Math.min(4, choicesPerQ[i] || 4)) }, (_, k) => ({ k, x: x0 + 15 + sp * (k + 0.5), y })) });
  }
  return { n, cols, rows, top, pitch, colW, sp, left, r: R_BUB, qs, letterY: top - 3.2, colX: (c) => left + c * colW };
}

/* ───────── กระดาษคำตอบ (HTML/SVG สำหรับพิมพ์) ───────── */
export function qrSvg(text) {
  const QRCode = window.QRCode; if (!QRCode) return '';
  const tmp = document.createElement('div');
  const q = new QRCode(tmp, { text, width: 64, height: 64, correctLevel: QRCode.CorrectLevel.M });
  const m = q._oQRCode, n = m.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" style="position:absolute;left:${QR.x}mm;top:${QR.y}mm;width:${QR.size}mm;height:${QR.size}mm"><path d="${d}" fill="#000"/></svg>`;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function sheetHtml({ title, subject, className, sid, name, code, nch }) {
  const L = layout(nch);
  const marks = MARK.pos.map(([x, y]) => `<div style="position:absolute;left:${x}mm;top:${y}mm;width:${MARK.size}mm;height:${MARK.size}mm;background:#000"></div>`).join('');
  const letters = Array.from({ length: L.cols }, (_, c) => [0, 1, 2, 3].map((k) => `<div class="lt" style="left:${L.colX(c) + 15 + L.sp * (k + 0.5) - 2}mm;top:${L.letterY - 2.6}mm">${TH[k]}</div>`).join('')).join('');
  const rows = L.qs.map((q) => `<div class="qn" style="left:${q.numX}mm;top:${q.y - 2.4}mm">${q.q + 1}.</div>`
    + q.bub.map((b) => `<div class="bb" style="left:${b.x - L.r}mm;top:${b.y - L.r}mm;width:${L.r * 2}mm;height:${L.r * 2}mm"></div>`).join('')).join('');
  return `<section class="sheet">${marks}${qrSvg(code)}
    <div class="hd"><b>กระดาษคำตอบ · ${esc(title)}</b><br>${subject ? esc(subject) + '<br>' : ''}
      <span class="nm">ชื่อ <u>${esc(name || '................................................')}</u></span><br>
      เลขประจำตัว <u>${esc(sid || '..........')}</u> &nbsp; ห้อง <u>${esc(className || '..........')}</u> &nbsp; จำนวน ${L.n} ข้อ<br>
      <small>ระบายวงกลมให้ <b>เต็มวง</b> ด้วยปากกาหรือดินสอเข้ม ข้อละ 1 คำตอบ · ห้ามขีดเขียนบนสี่เหลี่ยมดำและ QR · ห้ามพับ</small></div>
    ${letters}${rows}</section>`;
}

/* ═════════ แบบที่ 2: กระดาษคำตอบ "แผ่นเดียวกันทั้งห้อง" ═════════
   นักเรียนเขียน + ฝนเลขประจำตัวเอง · ตอบด้วยการ "กากบาท ✕" ในช่องสี่เหลี่ยม · เปลี่ยนคำตอบ = ระบายช่องเดิมให้ทึบ
   QR เหมือนกันทุกแผ่น (บอกแค่ชุดข้อสอบ) → พิมพ์แผ่นเดียวไปถ่ายเอกสารได้ */
export const ID2 = { x: 27, label: 22, boxY: 44, boxH: 7, pitchX: 6.4, rowY: 55, pitchY: 4.4, r: 1.85 };
export const idLenOf = (p) => p?.idLen || Math.max(3, Math.min(10, Math.max(0, ...Object.keys(p?.roster || {}).map((k) => k.length)) || 5));
export function layout2(choicesPerQ, idLen = 5) {
  const n = Math.min(MAXQ, choicesPerQ.length);
  const cols = Math.max(1, Math.min(4, Math.ceil(n / 20))), rows = Math.ceil(n / cols);
  const top = 106, bottom = 273, colW = 44.5, left = 16 + (178 - cols * colW) / 2;
  const pitch = Math.min(9.5, (bottom - top) / rows), box = 4.4, step = 9.2;
  const qs = [];
  for (let i = 0; i < n; i++) {
    const c = Math.floor(i / rows), r = i % rows, x0 = left + c * colW, y = top + pitch * (r + 0.5);
    qs.push({ q: i, r, x0, y, box: Array.from({ length: Math.max(2, Math.min(4, choicesPerQ[i] || 4)) }, (_, k) => ({ k, lx: x0 + 7.4 + k * step, x: x0 + 7.4 + k * step + 3.6 + box / 2, y })) });
  }
  const id = Array.from({ length: Math.max(1, Math.min(10, idLen)) }, (_, c) => ({ c, x: ID2.x + ID2.pitchX * (c + 0.5), d: Array.from({ length: 10 }, (_, d) => ({ d, y: ID2.rowY + ID2.pitchY * d })) }));
  return { n, cols, rows, top, pitch, colW, left, box, qs, id, idLen: id.length };
}
/* ═════════ แบบที่ 3 (ใช้ตอนนี้): แผ่นเดียวกันทั้งห้อง · หัวกระดาษเต็ม · ฝนวงกลมคำตอบ (วงใหญ่ แบ่งเป็นชุดละ 10 ข้อ) ═════════ */
export const ID3 = { top: 61, h: 62, pad: 6.5, pitchX: 7.2, boxY: 67.5, boxH: 7.5, rowY: 80.5, pitchY: 4.4, r: 2.05 };
/* รูปแบบกระดาษของระบบ (เก็บใน paper.fmt · ชุดเก่าไม่มีค่า = std)
   std = ฝนวงกลม A4 · half = ตำแหน่งเดียวกับ std แต่พิมพ์ย่อครึ่งแผ่น (A5 สัดส่วนเท่า A4 → ตัวอ่านใช้พิกัดชุดเดียวกัน) · big = วงใหญ่ · cross = กากบาทในช่องสี่เหลี่ยม */
export const FMT = {
  std: { name: 'มาตรฐาน A4', sub: 'ฝนวงกลม', max: MAXQ, ic: '⚪' },
  half: { name: 'ครึ่งแผ่น ประหยัดกระดาษ', sub: 'ฝนวงกลม · A4 1 แผ่นได้ 2 ชุด', max: 40, ic: '✂️' },
  big: { name: 'วงใหญ่พิเศษ', sub: 'ฝนง่าย อ่านง่าย', max: 20, ic: '🔵' },
  cross: { name: 'กากบาทในช่อง', sub: 'ทำ ✕ ไม่ต้องฝน', max: MAXQ, ic: '❎' },
};
export const fmtOf = (p) => (FMT[p?.fmt] ? p.fmt : 'std');
export function layout3(choicesPerQ, idLen = 5, fmt = 'std') {
  const n = Math.min(MAXQ, choicesPerQ.length), il = Math.max(1, Math.min(10, idLen));
  const idX = 16, idW = ID3.pad * 2 + il * ID3.pitchX;
  const id = Array.from({ length: il }, (_, c) => ({ c, x: idX + ID3.pad + ID3.pitchX * (c + 0.5), d: Array.from({ length: 10 }, (_, d) => ({ d, y: ID3.rowY + ID3.pitchY * d })) }));
  const nc = Math.max(2, Math.min(5, ...choicesPerQ.slice(0, n).map((c) => c || 4))), five = nc === 5;
  const B = Math.ceil(n / 10), per = Math.min(4, B), big = B <= 4, bubP = five ? 6.9 : 8.2, bw = five ? 44 : 42.5, gap = five ? 2 : 2.5, rowP = big ? 8.2 : 6.4, r = Math.min(big ? 3 : 2.65, five ? 2.8 : 9), top = 127;   // ≤ 40 ข้อ: วงใหญ่ขึ้น
  return build3({ n, il, idX, idW, id, B, choicesPerQ, cross: fmt === 'cross', ...(fmt === 'big' && n <= FMT.big.max
    ? { per: Math.min(2, B), bw: 84, gap: 6, bubP: five ? 14.2 : 17, off: 12, rowP: 12.4, r: 3.9 } : { per, bw, gap, bubP, off: 9, rowP, r }), top });
}
function build3({ n, il, idX, idW, id, B, choicesPerQ, cross, per, bw, gap, bubP, off, rowP, r, top }) {
  const blockH = (rows) => 2.6 + rows * rowP + (rows > 5 ? 2.4 : 0) + 2;
  const left = 105 - (per * bw + (per - 1) * gap) / 2, blocks = [], qs = [];
  for (let b = 0; b < B; b++) {
    const rows = Math.min(10, n - b * 10), bx = left + (b % per) * (bw + gap), by = top + Math.floor(b / per) * (blockH(10) + 4);
    blocks.push({ x: bx, y: by, w: bw, h: blockH(rows), from: b * 10 + 1, to: b * 10 + rows });
    for (let i = 0; i < rows; i++) {
      const q = b * 10 + i, y = by + 2.6 + rowP * (i + 0.5) + (i >= 5 ? 2.4 : 0);
      qs.push({ q, x0: bx, y, box: Array.from({ length: Math.max(2, Math.min(5, choicesPerQ[q] || 4)) }, (_, k) => ({ k, x: bx + off + bubP * (k + 0.5), y })) });
    }
  }
  const bottom = Math.max(top, ...blocks.map((k) => k.y + k.h));
  return { n, qs, blocks, id, idLen: il, idX, idW, r, rowP, idR: ID3.r, bottom, cross, off };
}
const termTxt = (t) => (t === '3' ? 'ภาคเรียนฤดูร้อน' : `ภาคเรียนที่ ${t || '......'}`);
const dot = (fill, extra = '') => `<svg viewBox="0 0 10 10" class="s3-eg"><circle cx="5" cy="5" r="4.2" fill="${fill}" stroke="#555" stroke-width=".6"/>${extra}</svg>`;
const sqr = (extra) => `<svg viewBox="0 0 10 10" class="s3-eg"><rect x=".8" y=".8" width="8.4" height="8.4" rx="1" fill="#fff" stroke="#555" stroke-width=".6"/>${extra}</svg>`;
// โลโก้ที่ใช้ได้: data URL รูปภาพเท่านั้น (ครูอัปโหลดเอง ย่อขนาดแล้ว)
const logoOk = (u) => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(u || ''));
export function sheetHtml3({ title, subject, subjCode, className, term, year, minutes, indicators, code, nch, idLen, pts = 1, school = '', logo = '', fmt = 'std', who = null }) {
  const L = layout3(nch, idLen, fmt), big = L.r > 3.5, wid = who ? String(who.sid) : '', nc = Math.max(...nch.slice(0, L.n)), full = L.n * pts, num = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const marks = MARK.pos.map(([x, y]) => `<div style="position:absolute;left:${x}mm;top:${y}mm;width:${MARK.size}mm;height:${MARK.size}mm;background:#000"></div>`).join('');
  const idCols = L.id.map((c) => `<div class="s3-wb" style="left:${c.x - 3}mm;top:${ID3.boxY}mm">${esc(wid[c.c] || '')}</div>`
    + c.d.map((d) => `<div class="s3-ib${wid[c.c] === String(d.d) ? ' on' : ''}" style="left:${c.x - ID3.r}mm;top:${d.y - ID3.r}mm">${d.d}</div>`).join('')).join('');
  const idLab = Array.from({ length: 10 }, (_, d) => `<div class="s3-dl" style="left:${L.idX + 1}mm;top:${ID3.rowY + ID3.pitchY * d - 2}mm">${d}</div><div class="s3-dl" style="left:${L.idX + L.idW - 5}mm;top:${ID3.rowY + ID3.pitchY * d - 2}mm">${d}</div>`).join('');
  const blocks = L.blocks.map((b) => `<div class="s3-blk" style="left:${b.x}mm;top:${b.y}mm;width:${b.w}mm;height:${b.h}mm"></div>${b.to - b.from >= 5 ? `<div class="s3-sep" style="left:${b.x + 2}mm;top:${b.y + 2.6 + 5 * L.rowP + 1.2}mm;width:${b.w - 4}mm"></div>` : ''}`).join('');
  const rows = L.qs.map((q) => `<div class="s3-qn${big ? ' bg' : ''}" style="left:${q.x0 + (big ? 2 : 0.8)}mm;top:${q.y - 2.5}mm">${q.q + 1}</div>`
    + q.box.map((b) => `<div class="s3-bb${L.cross ? ' sq' : ''}${big ? ' bg' : ''}" style="left:${b.x - L.r}mm;top:${b.y - L.r}mm;width:${2 * L.r}mm;height:${2 * L.r}mm;line-height:${2 * L.r - 0.6}mm">${TH[b.k]}</div>`).join('')).join('');
  const ix = L.idX + L.idW + 4, iw = 194 - ix;
  const foot = L.bottom < 236 ? `<div class="s3-foot" style="top:252mm">
      <div><span>ลงชื่อนักเรียน</span><i style="width:42mm"></i></div>
      <div class="s3-score"><b>สำหรับครู</b><span>คะแนนที่ได้</span><i style="width:13mm"></i><span>/ ${num(full)}</span><span style="margin-left:2.5mm">ผู้ตรวจ</span><i style="width:26mm"></i></div></div>` : '';
  return `<section class="sheet">${marks}${qrSvg(code)}
    ${logoOk(logo) ? `<img class="s3-logo" src="${logo}" alt="">` : ''}
    <div class="s3-hd${logoOk(logo) ? ' lg' : ''}">${String(school || '').trim() ? `<div class="s3-sch"><b>${esc(String(school).trim())}</b><span>กระดาษคำตอบ</span></div>` : '<small>กระดาษคำตอบ</small>'}<h1><span>รายวิชา</span> ${subject ? esc(subject) : '<u style="width:60mm"></u>'} <span class="s3-code"><span>รหัส</span> ${subjCode ? esc(subjCode) : '<u style="width:24mm"></u>'}</span></h1>
      <div class="s3-ex">${esc(title)} · ${termTxt(term)} ปีการศึกษา ${esc(year || '..........')}</div>
      ${indicators ? `<div class="s3-ind"><b>ตัวชี้วัด</b> ${esc(indicators)}</div>` : ''}</div>
    <div class="s3-rule"></div>
    <div class="s3-info"><span>ชื่อ - สกุล</span><i style="flex:1">${who ? esc(who.name) : ''}</i><span>ชั้น</span><i style="width:24mm">${who ? esc(who.cls || '') : ''}</i><span>เลขที่</span><i style="width:16mm">${who ? esc(who.no || '') : ''}</i></div>
    <div class="s3-idbox" style="left:${L.idX}mm;top:${ID3.top}mm;width:${L.idW}mm;height:${ID3.h}mm"><b>เลขประจำตัวนักเรียน</b></div>
    ${idCols}${idLab}
    <div class="s3-how" style="left:${ix}mm;top:${ID3.top}mm;width:${iw}mm;height:${ID3.h}mm"><b>คำชี้แจง</b>
      <ol><li>ข้อสอบเป็นแบบปรนัย ${nc} ตัวเลือก จำนวน <b>${L.n} ข้อ</b> ${pts === 1 ? 'ข้อละ 1 คะแนน' : 'ข้อละ 0.5 คะแนน (คะแนนรวม ÷ 2)'} (คะแนนเต็ม ${num(full)} คะแนน)${minutes ? ` เวลา <b>${+minutes} นาที</b>` : ''}</li>
      ${who ? '<li><b>ตรวจชื่อ - สกุล และเลขประจำตัว</b>บนกระดาษนี้ว่าเป็นของตนเอง (พิมพ์ให้แล้ว ไม่ต้องฝนเพิ่ม)</li>' : `<li>เขียน ชื่อ - สกุล ชั้น และเลขที่ ให้ครบถ้วน</li>
      <li>เขียนเลขประจำตัวนักเรียนในช่องสี่เหลี่ยม แล้ว<b>ฝนวงกลมตัวเลขให้ตรงกันทุกหลัก</b></li>`}
      <li>เลือกคำตอบที่ถูกต้องที่สุดเพียงคำตอบเดียว แล้ว${L.cross ? '<b>ทำเครื่องหมายกากบาท ✕ ในช่องสี่เหลี่ยม</b> ให้เส้นยาวเกือบเต็มช่อง' : '<b>ฝนวงกลมให้เต็มวง</b>'} ด้วยดินสอ 2B หรือปากกาสีน้ำเงิน/ดำ</li>
      <li>หากต้องการเปลี่ยนคำตอบ ให้ลบรอยเดิมให้สะอาดก่อน (ตอบเกิน 1 ตัวเลือก = ไม่ได้คะแนน)</li>
      <li>ห้ามขีดเขียนบนสี่เหลี่ยมดำและคิวอาร์โค้ด ห้ามพับหรือทำให้กระดาษยับ</li></ol>
      <div class="s3-egs"><span>ตัวอย่าง</span>${L.cross ? `<span class="ok">${sqr('<path d="M2 2 8 8M8 2 2 8" stroke="#222" stroke-width="1.1"/>')} ถูกต้อง</span><span class="no">ไม่ถูกต้อง ${sqr('<path d="M2.6 5.2 4.4 7 7.6 3" fill="none" stroke="#222" stroke-width="1.1"/>')}${sqr('<path d="M4 4 6 6M6 4 4 6" stroke="#222" stroke-width=".9"/>')}${sqr('<circle cx="5" cy="5" r="1.2" fill="#222"/>')}</span>`
    : `<span class="ok">${dot('#222')} ถูกต้อง</span><span class="no">ไม่ถูกต้อง ${dot('#fff', '<path d="M2.6 5.2 4.4 7 7.6 3" fill="none" stroke="#222" stroke-width="1.1"/>')}${dot('#fff', '<path d="M3 3 7 7M7 3 3 7" stroke="#222" stroke-width="1.1"/>')}${dot('#fff', '<path d="M5 .8A4.2 4.2 0 0 1 5 9.2Z" fill="#222"/>')}${dot('#fff', '<circle cx="5" cy="5" r="1.3" fill="#222"/>')}</span>`}</div></div>
    ${blocks}${rows}${foot}
    <div class="s3-sign"><div><i></i><b>ผู้ออกข้อสอบ</b></div><div><i></i><b>หัวหน้ากลุ่มสาระ</b></div><div><i></i><b>ฝ่ายวัดผล</b></div></div></section>`;
}
export const SHEET_CSS = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:'Sarabun','IBM Plex Sans Thai Looped',sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always;background:#fff}
.hd{position:absolute;left:22mm;top:16mm;width:144mm;font-size:12.5pt;line-height:1.55}.hd b{font-size:14pt}.hd small{font-size:9.5pt;color:#333}.hd u{text-decoration:none;border-bottom:1px dotted #000;padding:0 4px}
.lt{position:absolute;width:4mm;text-align:center;font-size:10.5pt;font-weight:700;color:#333}
.qn{position:absolute;width:12mm;font-size:11pt;font-weight:700;text-align:left}
.bb{position:absolute;border:0.3mm solid #9a9a9a;border-radius:50%}
.s3-hd{position:absolute;left:22mm;top:9.5mm;width:144mm;line-height:1.35}.s3-hd small{display:block;font-size:9pt;letter-spacing:.06em;color:#555}
.s3-hd.lg{left:41mm;width:125mm}.s3-logo{position:absolute;left:21.5mm;top:10mm;width:16.5mm;height:16.5mm;object-fit:contain}
.s3-sch{display:flex;align-items:center;gap:2.2mm;font-size:11pt;line-height:1.3;white-space:nowrap;overflow:hidden}.s3-sch b{overflow:hidden;text-overflow:ellipsis}.s3-sch span{flex:none;font-size:8.5pt;letter-spacing:.04em;color:#444;border:0.25mm solid #777;border-radius:1mm;padding:0 1.4mm;line-height:1.45}
.s3-hd h1{margin:0.4mm 0 0.6mm;font-size:16pt;line-height:1.3}.s3-hd h1>span:first-child,.s3-code>span{font-size:11.5pt;font-weight:400;color:#333}.s3-code{margin-left:4mm;white-space:nowrap}.s3-hd h1 u{display:inline-block;border-bottom:0.3mm dotted #000;height:5mm;vertical-align:-1mm}.s3-ex{font-size:11.5pt}
.s3-ind{margin-top:1mm;font-size:9.5pt;line-height:1.45;max-height:13.5mm;overflow:hidden;color:#222}.s3-ind b{display:inline-block;margin-right:1.5mm;padding:0 1.6mm;border:0.25mm solid #555;border-radius:1mm;font-size:8.5pt}
.s3-rule{position:absolute;left:16mm;top:49.6mm;width:178mm;border-top:0.9mm solid #000}
.s3-info{position:absolute;left:16mm;top:52.5mm;width:178mm;display:flex;align-items:flex-end;gap:2mm;font-size:12pt;font-weight:700;white-space:nowrap}.s3-info i{border-bottom:0.3mm dotted #000;height:6mm}.s3-info span+i{margin-right:2mm}
.s3-idbox{position:absolute;border:0.35mm solid #555;border-radius:2.5mm;text-align:center;padding-top:1mm;font-size:9.5pt;line-height:1.3}
.s3-wb{position:absolute;width:6mm;height:7.5mm;border:0.3mm solid #555;border-radius:0.8mm}
.s3-ib{position:absolute;width:4.1mm;height:4.1mm;border:0.28mm solid #777;border-radius:50%;text-align:center;font-size:7pt;line-height:3.6mm;color:#a8a8a8}
.s3-dl{position:absolute;width:4mm;font-size:8.5pt;line-height:4mm;color:#333;font-weight:700;text-align:center}
.s3-how{position:absolute;border:0.35mm solid #555;border-radius:2.5mm;padding:1.4mm 3mm;font-size:9.3pt;line-height:1.42}.s3-how>b{font-size:11pt}
.s3-how ol{margin:0.4mm 0 0;padding-left:4.6mm}.s3-how li{margin:0}
.s3-egs{position:absolute;left:3mm;right:3mm;bottom:1.6mm;display:flex;align-items:center;gap:2.4mm;font-size:9pt;white-space:nowrap}.s3-egs>span{display:flex;align-items:center;gap:0.8mm}.s3-egs>span:first-child{font-weight:700}.s3-egs .no{margin-left:2mm}
.s3-eg{width:3.8mm;height:3.8mm;flex:none}
.s3-blk{position:absolute;border:0.3mm solid #8a8a8a;border-radius:2.2mm}
.s3-sep{position:absolute;border-top:0.25mm dashed #b5b5b5}
.s3-qn{position:absolute;width:6.6mm;font-size:11pt;line-height:5mm;font-weight:700;text-align:right}
.s3-bb{position:absolute;border:0.3mm solid #666;border-radius:50%;text-align:center;font-size:8.5pt;color:#a8a8a8}
.s3-bb.sq{border-radius:0.7mm;border-color:#555;color:#c2c2c2}.s3-bb.bg{font-size:12pt}.s3-qn.bg{width:8mm;font-size:14pt}
.s3-wb{text-align:center;font-size:13pt;line-height:6.9mm;font-weight:700}.s3-ib.on{background:#000;border-color:#000;color:#000}
.s3-info i{font-style:normal;font-weight:400;line-height:6mm;padding:0 1.5mm;overflow:hidden;text-overflow:ellipsis}
/* ครึ่งแผ่น: A4 แนวนอน 1 แผ่น = กระดาษคำตอบย่อ 2 ชุด (ตัดกลาง) */
.pair{position:relative;width:297mm;height:209.8mm;overflow:hidden;page-break-after:always;background:#fff}.pair .sheet{position:absolute;top:2.5mm;left:1.8mm;transform:scale(.69);transform-origin:0 0;margin:0!important;box-shadow:none!important}.pair .sheet+.sheet{left:150.3mm}
.pair::after{content:'';position:absolute;left:148.5mm;top:0;bottom:0;border-left:0.25mm dashed #999}.copies .pair.extra{display:none}
/* แถวลงชื่อท้ายกระดาษ: อยู่ระหว่างสี่เหลี่ยมดำ 2 มุมล่าง (x 18–192) เว้นห่างมุมละ ~5 มม. ใต้ช่องคำตอบล่างสุด (≤ 273 มม.) */\n.s3-sign{position:absolute;left:23mm;width:164mm;top:281mm;height:7mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:10.5pt;white-space:nowrap}.s3-sign>div{display:flex;align-items:flex-end;gap:1mm}.s3-sign i{display:block;width:24mm;height:5mm;border-bottom:0.25mm solid #000}\n.s3-foot{position:absolute;left:16mm;width:178mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:11pt;white-space:nowrap}.s3-foot>div{display:flex;align-items:flex-end;gap:1.6mm}.s3-foot i{border-bottom:0.3mm dotted #000;height:6mm}
.s3-score{border:0.35mm solid #555;border-radius:2.5mm;padding:2mm 3mm}.s3-score b{margin-right:2mm}
.copies .sheet.extra{display:none}
.paper{width:210mm;padding:16mm 18mm;font-size:13pt;line-height:1.6;page-break-after:always}.paper h1{font-size:17pt;margin:0 0 2mm}.paper .q{margin:0 0 4mm;break-inside:avoid}.paper .ch{display:grid;grid-template-columns:1fr 1fr;gap:0 8mm;margin-left:7mm}
@media screen{body{background:#888}.pair{margin:10px auto;box-shadow:0 2px 12px rgba(0,0,0,.4)}.sheet,.paper{margin:10px auto;box-shadow:0 2px 12px rgba(0,0,0,.4);background:#fff}.bar{position:sticky;top:0;z-index:9;background:#2B2350;color:#fff;padding:10px 16px;font:600 15px sans-serif;display:flex;gap:12px;align-items:center}.bar button{font:inherit;padding:8px 16px;border-radius:10px;border:0;background:#FFC23D;cursor:pointer}}
@media print{.bar{display:none}}`;

/* ───────── คณิตศาสตร์: homography จาก 4 จุด ───────── */
export function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (let c = 0; c < 8; c++) {   // Gaussian elimination
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    if (Math.abs(A[c][c]) < 1e-12) return null;
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  const h = b.map((v, i) => v / A[i][i]);
  const F = (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
  F.h = h; return F;   // h = สัมประสิทธิ์ (ให้ลูปใหญ่คำนวณเองโดยไม่สร้าง array ทุกพิกเซล)
}

/* ───────── เห็นแค่ 3 มุม (อีกมุมโดนเย็บ/พับ/บัง) ─────────
   3 มุมให้ภาพแบบ affine → เดาตำแหน่งมุมที่ 4 → ขยับหาจุดที่ "เส้นที่พิมพ์ไว้" ตรงที่สุด (ค้นหยาบ → ละเอียด) */
const PAGE_CW = [MARK_C[0], MARK_C[1], MARK_C[3], MARK_C[2]], CW_IDX = [0, 1, 3, 2];   // ซ้ายบน ขวาบน ขวาล่าง ซ้ายล่าง
function sampler(gray, w, h) {
  return (x, y) => {   // bilinear · นอกภาพ = -1
    if (!(x >= 0 && y >= 0 && x < w - 1 && y < h - 1)) return -1;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
    return (gray[i] * (1 - fx) + gray[i + 1] * fx) * (1 - fy) + (gray[i + w] * (1 - fx) + gray[i + w + 1] * fx) * fy;
  };
}
// known: จุดในภาพของมุม (เรียงตาม MARK_C) · m = มุมที่หาย · score(H) ยิ่งมากยิ่งตรง
function refine4(known, m, score, span = 8, init = [0, 0], passes = null) {
  const ids = [0, 1, 2, 3].filter((i) => i !== m), [a, b, c] = ids;
  const P = MARK_C, Q = known;
  // affine page→image จาก 3 จุด
  const det = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[c][0] - P[a][0]) * (P[b][1] - P[a][1]); if (!det) return null;
  const aff = (u, v) => {
    const s1 = ((u - P[a][0]) * (P[c][1] - P[a][1]) - (P[c][0] - P[a][0]) * (v - P[a][1])) / det;
    const s2 = ((P[b][0] - P[a][0]) * (v - P[a][1]) - (u - P[a][0]) * (P[b][1] - P[a][1])) / det;
    return [Q[a][0] + s1 * (Q[b][0] - Q[a][0]) + s2 * (Q[c][0] - Q[a][0]), Q[a][1] + s1 * (Q[b][1] - Q[a][1]) + s2 * (Q[c][1] - Q[a][1])];
  };
  const mk = (du, dv) => { const pts = [0, 1, 2, 3].map((i) => (i === m ? aff(P[m][0] + du, P[m][1] + dv) : Q[i])); const H = homography(MARK_C, pts); return H && { H, pts }; };
  if (!span && !passes) { const t = mk(init[0], init[1]); return t && { ...t, sc: 0, du: init[0], dv: init[1] }; }
  let best = null, [cu, cv] = init;
  for (const [step, rad] of passes || [[2, span], [0.5, 2], [0.15, 0.6]]) {
    const bu = cu, bv = cv, n = Math.round(rad / step);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const du = i * step, dv = j * step, t = mk(bu + du, bv + dv); if (!t) continue;
      const sc = score(t.H, step * 0.6); if (!best || sc > best.sc || (best.step !== step)) { best = { ...t, sc, step }; cu = bu + du; cv = bv + dv; }
    }
  }
  return best && { ...best, du: cu, dv: cv };
}
// เส้นพิมพ์ที่มีทุกแผ่น (แบบที่ 3): เส้นดำหนาใต้หัวกระดาษ y≈50 มม. + ขอบกล่องเลขประจำตัว (ซ้าย) และกล่องคำชี้แจง (ขวา)
// tol = ระยะคลาดที่ยอม (มม.) — ตอนค้นหยาบยอมกว้าง (เส้นบาง ถ้าไม่ยอมจะหาไม่เจอเลย) ตอนค้นละเอียดยอมแคบ
function lineScore(sm, H, tol = 0.1) {
  const at = (u, v) => { const [x, y] = H(u, v); return sm(x, y); }, ks = [];
  for (let k = -tol; k <= tol + 1e-9; k += Math.max(0.1, tol / 3)) ks.push(k);
  let t = 0, c = 0;
  for (let u = 18; u <= 192; u += 3) {
    let d = 256; for (const k of ks) { const g = at(u, 50.05 + k); if (g >= 0 && g < d) d = g; }
    let wt = -1; for (const v of [44.5, 45.5, 46.5, 47.5, 51.2 + tol, 52 + tol]) wt = Math.max(wt, at(u, v));
    if (d > 255 || wt < 0) continue; t += wt - d; c++;
  }
  for (let v = 64; v <= 120; v += 3) for (const [x, o] of [[16.17, -1], [193.83, 1]]) {
    let d = 256; for (const k of ks) { const g = at(x + k, v); if (g >= 0 && g < d) d = g; }
    const wo = Math.max(at(x + o * (tol + 1.2), v), at(x + o * (tol + 2), v)); if (d > 255 || wo < 0) continue; t += (wo - d) * 0.6; c++;
  }
  return c ? t / c : 0;
}
// วงกลมคำตอบ/เลขประจำตัว: เส้นขอบวงต้องเข้มกว่ากระดาษรอบนอก (รู้ตำแหน่งจากแบบของชุดข้อสอบ)
function bubbleScore(sm, H, L, tol = 0.1) {
  const ring = [], ang = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
  L.qs.forEach((q) => q.box.forEach((b) => ring.push([b.x, b.y, L.r])));
  L.id.forEach((col) => col.d.forEach((d) => ring.push([col.x, d.y, ID3.r])));
  let t = 0, c = 0;
  for (const [cx, cy, r] of ring) for (const [ca, sa] of ang) {
    let d = 256; for (let k = -tol; k <= tol + 1e-9; k += Math.max(0.1, tol / 2)) { const [x1, y1] = H(cx + ca * (r + k), cy + sa * (r + k)), g = sm(x1, y1); if (g >= 0 && g < d) d = g; }
    const [x2, y2] = H(cx + ca * (r + tol + 0.8), cy + sa * (r + tol + 0.8)), o = sm(x2, y2); if (d > 255 || o < 0) continue; t += o - d; c++;
  }
  return c ? t / c : 0;
}

/* ───────── อ่านกระดาษคำตอบ ───────── */
// gray: Uint8Array (w×h) · qr: มุม QR 4 มุม (px) เรียง ซ้ายบน ขวาบน ขวาล่าง ซ้ายล่าง · nch: จำนวนตัวเลือกต่อข้อ
function locate(gray, w, h, qr) {
  const Hq = homography(QR_C, qr); if (!Hq) return { ok: false, why: 'qr' };
  const scale = Math.hypot(qr[1][0] - qr[0][0], qr[1][1] - qr[0][1]) / QR.size;   // px ต่อ mm (โดยประมาณ)
  // 1) หาสี่เหลี่ยมดำ 4 มุม: ภาพขาวดำแบบปรับตามแสง → กลุ่มพิกเซลดำ → เลือกก้อนสี่เหลี่ยมขนาด ~10 มม. ใกล้ตำแหน่งที่ QR ทำนาย
  const integ = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += gray[y * w + x]; integ[(y + 1) * (w + 1) + x + 1] = integ[y * (w + 1) + x + 1] + s; } }
  const rad = Math.max(8, Math.round(scale * 14));
  const meanAt = (x, y) => {
    const x0 = Math.max(0, x - rad), y0 = Math.max(0, y - rad), x1 = Math.min(w, x + rad + 1), y1 = Math.min(h, y + rad + 1);
    return (integ[y1 * (w + 1) + x1] - integ[y0 * (w + 1) + x1] - integ[y1 * (w + 1) + x0] + integ[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  };
  // หาก้อนสีดำทึบทั้งภาพ (สี่เหลี่ยม/วงกลมทึบ — ไม่ใช่วงแหวนของ QR) แล้วเทียบกับตำแหน่งมุมที่ QR ทำนาย
  const s0 = MARK.size * scale, dark = new Uint8Array(w * h), lab = new Int32Array(w * h), cands = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = gray[y * w + x]; dark[y * w + x] = g < meanAt(x, y) * 0.72 && g < 150 ? 1 : 0; }
  let nl = 0; const stack = [];
  for (let s = 0; s < dark.length; s++) {
    if (!dark[s] || lab[s]) continue;
    nl++; lab[s] = nl; stack.push(s); let area = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    while (stack.length) {
      const t = stack.pop(), tx = t % w, ty = (t / w) | 0; area++; sx += tx; sy += ty; sxx += tx * tx; syy += ty * ty; sxy += tx * ty;
      if (tx > 0 && dark[t - 1] && !lab[t - 1]) { lab[t - 1] = nl; stack.push(t - 1); }
      if (tx < w - 1 && dark[t + 1] && !lab[t + 1]) { lab[t + 1] = nl; stack.push(t + 1); }
      if (ty > 0 && dark[t - w] && !lab[t - w]) { lab[t - w] = nl; stack.push(t - w); }
      if (ty < h - 1 && dark[t + w] && !lab[t + w]) { lab[t + w] = nl; stack.push(t + w); }
    }
    const a = area / (s0 * s0); if (a < 0.25 || a > 4) continue;
    const mx = sx / area, my = sy / area, vxx = sxx / area - mx * mx, vyy = syy / area - my * my, vxy = sxy / area - mx * my;
    const tr = vxx + vyy, det = vxx * vyy - vxy * vxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + disc, l2 = tr / 2 - disc;
    if (l2 <= 0 || l1 / l2 > 2.6) continue;                     // ยาวเกิน = ไม่ใช่สี่เหลี่ยม
    const solid = area / (12 * Math.sqrt(det)); if (solid < 0.78 || solid > 1.2) continue;   // ทึบ (วงแหวน/ตัวหนังสือจะต่ำกว่า)
    cands.push({ x: mx, y: my, a, area });
  }
  const toMM = homography(qr, QR_C), cm = cands.map((c) => { const [u, v] = toMM(c.x, c.y); return { ...c, u, v }; });
  // ตรวจ: มุม 4 มุมที่เลือกต้องทำนายตำแหน่ง QR ได้ตรง (ไม่งั้นแปลว่าเลือกก้อนผิด)
  const tryPick = (found) => {
    if (found.some((f) => !f) || new Set(found).size < 4) return null;
    const H = homography(MARK_C, found.map((f) => [f.x, f.y])); if (!H) return null;
    const err = Math.max(...QR_C.map(([x, y], i) => { const [px, py] = H(x, y); return Math.hypot(px - qr[i][0], py - qr[i][1]); })) / scale;
    if (!(err < 6)) return null;
    // ขนาดก้อนต้องเท่ากับสี่เหลี่ยม 10 มม. ตามมุมมองภาพ (วงคำตอบที่ฝนทึบเล็กกว่ามาก → ไม่ผ่าน)
    const okSize = found.every((f, i) => {
      const [x, y] = MARK.pos[i], q = [[x, y], [x + MARK.size, y], [x + MARK.size, y + MARK.size], [x, y + MARK.size]].map(([u, v]) => H(u, v));
      const qa = Math.abs(q.reduce((acc, [x1, y1], j) => { const [x2, y2] = q[(j + 1) % 4]; return acc + x1 * y2 - x2 * y1; }, 0)) / 2;
      return f.area / qa > 0.6 && f.area / qa < 1.6;
    });
    return okSize ? H : null;
  };
  // วิธีที่ 1: ก้อนที่ใกล้ตำแหน่งที่ QR ทำนายที่สุด (มุมไกลจาก QR อาจคลาด → เติมด้วยก้อนที่ใกล้สุดใน "ส่วนสี่" เดียวกัน)
  const near = [0, 1, 2, 3].map((i) => {
    let best = null;
    cm.forEach((c) => { const d = Math.hypot(c.u - MARK_C[i][0], c.v - MARK_C[i][1]); if (d < 70 && (!best || d < best.d)) best = { ...c, d }; });
    if (!best) cm.forEach((c) => {
      if ((c.u < PAGE.w / 2) !== (MARK_C[i][0] < PAGE.w / 2) || (c.v < PAGE.h / 2) !== (MARK_C[i][1] < PAGE.h / 2)) return;
      const d = Math.hypot(c.u - MARK_C[i][0], c.v - MARK_C[i][1]); if (!best || d < best.d) best = { ...c, d };
    });
    return best && cands[cm.findIndex((c) => c.x === best.x && c.y === best.y)];
  });
  // วิธีที่ 2: มุมบน 2 มุม (ใกล้ QR) เชื่อถือได้ → มุมล่างคือก้อนที่อยู่ "ลึกลงไป" มากที่สุดฝั่งซ้าย/ขวา (สี่เหลี่ยมดำอยู่ล่างสุดของแผ่นเสมอ)
  let ext = [null, null, null, null];
  if (near[0] && near[1]) {
    const [tl, tr] = near, rx = tr.x - tl.x, ry = tr.y - tl.y, len = Math.hypot(rx, ry) || 1, ux = rx / len, uy = ry / len;
    const qc = [qr.reduce((t, c) => t + c[0], 0) / 4, qr.reduce((t, c) => t + c[1], 0) / 4];
    let dx = -uy, dy = ux; if ((qc[0] - tl.x) * dx + (qc[1] - tl.y) * dy < 0) { dx = -dx; dy = -dy; }
    const pick = (left) => { let best = null; cands.forEach((c) => { if (c === tl || c === tr) return; const sx = ((c.x - tl.x) * ux + (c.y - tl.y) * uy) / len, t = (c.x - tl.x) * dx + (c.y - tl.y) * dy; if (t < len * 0.5 || sx < -0.6 || sx > 1.6 || (sx < 0.5) !== left) return; if (!best || t > best.t) best = { c, t }; }); return best?.c || null; };
    ext = [tl, tr, pick(true), pick(false)];
  }
  const nMark = Math.max(near.filter(Boolean).length, ext.filter(Boolean).length);
  const H = tryPick(near) || tryPick(ext);
  if (!H) return { ok: false, why: 'marks', marks: Math.min(3, nMark) };   // ไม่เห็นครบ 4 มุม = ไม่ตรวจ (กันอ่านผิด)
  return { ok: true, H, meanAt, marks: 4 };
}
export function readSheet(gray, w, h, qr, nch) {
  const loc = qr?.H ? qr : locate(gray, w, h, qr); if (!loc.ok) return loc;
  const { H, marks: nMark } = loc;
  // 2) อ่านความเข้มในวงกลมแต่ละวง เทียบกับกระดาษรอบ ๆ
  const L = layout(nch);
  const sample = (mx, my, rmm) => {
    const [cx, cy] = H(mx, my), [ex] = H(mx + rmm, my), r = Math.max(1.5, Math.abs(ex - cx));
    let s = 0, c = 0; const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if (x < 0 || y < 0 || x >= w || y >= h || (x - cx) ** 2 + (y - cy) ** 2 > r2) continue; s += gray[y * w + x]; c++;
    }
    return c ? s / c : 255;
  };
  const answers = [], fills = [];
  for (const q of L.qs) {
    const paper = Math.max(...q.bub.map((b) => sample(b.x + L.sp / 2, b.y - L.r - 0.9, 0.8)), sample(q.bub[0].x - L.sp / 2, q.y + L.r + 0.6, 0.8));
    const f = q.bub.map((b) => Math.max(0, Math.min(1, (paper - sample(b.x, b.y, L.r * 0.62)) / Math.max(40, paper - 25))));
    const ord = f.map((v, k) => [v, k]).sort((a, b2) => b2[0] - a[0]);
    const top = ord[0], sec = ord[1] || [0, -1];
    answers.push(top[0] < 0.28 ? -1 : sec[0] >= 0.28 && top[0] - sec[0] < 0.18 ? -2 : top[1]);
    fills.push(f.map((v) => Math.round(v * 100) / 100));
  }
  return { ok: true, answers, fills, marks: nMark, H };
}


/* อ่านสัดส่วน "หมึก" ในช่อง/วง (ไม่นับเส้นขอบที่พิมพ์) */
function inkReader(gray, w, h, H, meanAt) {
  return (cx, cy, half, round) => {
    let d = 0, c = 0; const st = 0.25;
    for (let v = -half; v <= half + 1e-9; v += st) for (let u = -half; u <= half + 1e-9; u += st) {
      if (round && u * u + v * v > half * half) continue;
      const [px, py] = H(cx + u, cy + v), x = Math.round(px), y = Math.round(py);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const g = gray[y * w + x]; c++; if (g < meanAt(x, y) * 0.75 && g < 175) d++;
    }
    return c ? d / c : 0;
  };
}
// เลขประจำตัว: หลักละ 1 วง (ฝนทึบ หรือกากบาทในวงก็ได้) · ฝนชิดซ้าย/ขวาได้ แต่ห้ามเว้นหลักตรงกลาง
export function idFrom(idFill) {
  const digits = idFill.map((f0) => {
    const b0 = Math.min(0.2, ...f0), ord = f0.map((v, k) => [Math.max(0, v - b0), k]).sort((a, b) => b[0] - a[0]);
    return ord[0][0] < 0.22 ? '' : ord[1][0] >= 0.22 && ord[1][0] > ord[0][0] * 0.55 ? '?' : String(ord[0][1]);
  });
  const first = digits.findIndex((x) => x), last = digits.length - 1 - [...digits].reverse().findIndex((x) => x);
  const inner = first < 0 ? [] : digits.slice(first, last + 1);
  return { id: inner.includes('?') || inner.includes('') ? '' : inner.join(''), idRaw: digits.map((x) => x || '_').join('') };
}
function readId(ink, L, r) {
  const idFill = L.id.map((col) => col.d.map((d) => ink(col.x, d.y, r - 0.45, true)));
  return { ...idFrom(idFill), idFill };
}
/* แบบที่ 2 (กากบาท ✕): กากบาท ≈ 0.15–0.6 · ระบายทึบ (=ยกเลิก) ≈ 0.8+ · ว่าง ≈ 0 */
export function readSheet2(gray, w, h, qr, nch, idLen) {
  const loc = qr?.H ? qr : locate(gray, w, h, qr); if (!loc.ok) return loc;
  const { H } = loc, L = layout2(nch, idLen), ink = inkReader(gray, w, h, H, loc.meanAt);
  const MARK_MIN = 0.05, SOLID = 0.8;
  const answers = [], fills = [];
  for (const q of L.qs) {
    const f = q.box.map((b) => ink(b.x, b.y, L.box / 2 - 0.75, false));
    const base = Math.min(...f), adj = f.map((v) => Math.max(0, v - Math.min(base, 0.06)));
    const xs = adj.map((v, k) => [v, k]).filter(([v]) => v >= MARK_MIN && v < SOLID).sort((a, b) => b[0] - a[0]);
    const solids = adj.map((v, k) => [v, k]).filter(([v]) => v >= SOLID);
    let a = -1;
    if (xs.length === 1) a = xs[0][1];
    else if (xs.length > 1) a = xs[1][0] < 0.16 && xs[1][0] < xs[0][0] * 0.35 ? xs[0][1] : -2;
    else if (solids.length === 1) a = solids[0][1];
    else if (solids.length > 1) a = -2;
    answers.push(a); fills.push(f.map((v) => Math.round(v * 100) / 100));
  }
  return { ok: true, answers, fills, ...readId(ink, L, ID2.r), marks: loc.marks, H };
}
/* แบบที่ 3 (ฝนวงกลม): ฝนเต็มวง ≈ 0.7–1 · วงว่าง (มีตัวอักษรจาง ๆ) ≈ 0–0.15 · รอยลบไม่สะอาด = จางกว่าวงที่ฝนชัด */
export function readSheet3(gray, w, h, qr, nch, idLen, fmt = 'std') {
  const loc = qr?.H ? qr : locate(gray, w, h, qr); if (!loc.ok) return loc;
  const L = layout3(nch, idLen, fmt), sm = sampler(gray, w, h);
  let { H } = loc;
  if (loc.missing >= 0 && loc.known) {   // เห็น 3 มุม: ขยับมุมที่ 4 ให้วงกลมทุกวงตรงกับที่พิมพ์ (ละเอียดกว่าเส้นหัวกระดาษ)
    const r = refine4(loc.known, loc.missing, (Hc, tol) => bubbleScore(sm, Hc, L, tol) + lineScore(sm, Hc, tol) * 0.5, 0, loc.off || [0, 0], loc.missing >= 2 ? [[2, 18], [0.6, 2.4], [0.2, 0.8], [0.07, 0.28]] : [[1, 4], [0.33, 1.33], [0.11, 0.44]]);   // มุมล่างหาย: เส้นหัวกระดาษบอกได้น้อย ต้องค้นกว้าง
    if (r) H = r.H;
  }
  // กระดาษโค้ง/ยับ: มุมทั้ง 4 ตรง แต่กลางแผ่นเลื่อน → ขยับทีละ 5 ข้อให้ตรงกับวงที่พิมพ์
  // เริ่มค้นจากระยะเลื่อนของชุดข้างเคียง (ความโค้งต่อเนื่องกัน) → ตามได้แม้กลางแผ่นเลื่อนหลาย มม.
  const idS = alignTo(sm, H, L.id.flatMap((c) => c.d.map((d) => ({ x: c.x, y: d.y }))), L.idR, false), shift = [];
  for (let i = 0; i < Math.ceil(L.n / 5); i++) shift.push(alignTo(sm, H, L.qs.slice(i * 5, i * 5 + 5).flatMap((q) => q.box), L.r, L.cross, i % 2 ? shift[i - 1] : shift[i - 2] || idS));
  const mid = shift.map((t) => t[2]).sort((x, y) => x - y)[shift.length >> 1], lost = shift.map((t) => t[2] < mid * 0.55);   // ชุดที่เส้นขอบไม่ตรงชัดเท่าชุดอื่น = จับตำแหน่งไม่มั่นใจ
  const ink = localInk(sm, H, L.cross ? 0.72 : 0.76);
  const edge = [], fills = L.qs.map((q) => { const [du, dv] = shift[Math.floor(q.q / 5)]; ink.edge = false; const f = q.box.map((b) => ink(b.x + du, b.y + dv, L.r, L.r - 0.55, L.cross)); if (ink.edge) edge.push(q.q); return f; });
  const idFill = L.id.map((c) => c.d.map((d) => ink(c.x + idS[0], d.y + idS[1], L.idR, L.idR - 0.45, false)));
  const D = decide3(fills, L.cross);
  L.qs.forEach((q) => { if (lost[Math.floor(q.q / 5)] && !D.unsure.includes(q.q)) D.unsure.push(q.q); });
  edge.forEach((i) => { if (D.answers[i] === -1 && !D.unsure.includes(i)) D.unsure.push(i); });   // ขอบเงาเข้มพาดผ่านข้อที่อ่านว่า "ว่าง" → ให้ครูดู
  return { ok: true, ...D, edge, fills, ...idFrom(idFill), idFill, marks: loc.marks, H };
}
/* ความเข้มของแต่ละช่อง → คำตอบ (แยกไว้ ให้หน้าสแกนเฉลี่ยความเข้มหลายภาพแล้วตัดสินใหม่ได้)
   ตอบเกิน 1 ช่อง = -2 (ผิดทันที) · unsure = ข้อที่ค่าอยู่ใกล้เส้นตัดสิน ควรให้ครูดู */
export function decide3(fills, cross = false) {
  const answers = [], multi = [], unsure = [];
  const ON = cross ? 0.075 : 0.3, NEAR = cross ? [0.045, 0.105] : [0.2, 0.4];
  fills.forEach((f, i) => {
    const base = Math.min(...f), adj = f.map((v) => Math.max(0, v - Math.min(base, 0.25)));
    const on = adj.map((v, k) => [v, k]).filter(([v]) => v >= ON).sort((a, b) => b[0] - a[0]);
    // วงที่สองจางกว่ามาก (< 0.45 และ < 60% ของวงแรก) ถือเป็นรอยลบ ไม่นับ · กากบาท: เส้นที่สองสั้น/จางกว่าครึ่ง = รอยลบ
    const twice = (v) => (cross ? v >= on[0][0] * 0.5 : v >= 0.45 || v >= on[0][0] * 0.6);
    let a = !on.length ? -1 : on.length === 1 || !twice(on[1][0]) ? on[0][1] : -2;
    multi.push(a === -2 ? on.filter(([v]) => twice(v)).map(([, k]) => k).sort((x, y) => x - y) : null);
    const ord = adj.map((v, k) => [v, k]).sort((x, y) => y[0] - x[0]);
    if (a === -1 && !cross && ord[0][0] >= 0.13 && (ord[1]?.[0] || 0) < ord[0][0] * 0.4) a = ord[0][1];   // ไม่มีวงที่ฝนชัด แต่มีวงเดียวที่มีรอยชัดกว่าวงอื่นมาก (เช่น กากบาทในวง) → นับให้
    const t = ord[0][0], s2 = ord[1]?.[0] || 0;
    if ((t > NEAR[0] && t < NEAR[1]) || (a >= 0 && s2 >= ON) || (a === -2 && s2 < t * (cross ? 0.65 : 0.7)) || (!cross && a >= 0 && t < 0.3)) unsure.push(i);
    answers.push(a);
  });
  return { answers, multi, unsure };
}
// เลื่อนชุดวงกลม/ช่อง (มม.) ให้เส้นขอบที่พิมพ์ตรงกับภาพที่สุด: ขอบเข้ม − ข้างนอกสว่าง · คืน [du, dv]
const ANG8 = Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4 + 0.2), Math.sin(k * Math.PI / 4 + 0.2)]);
const SQ8 = [[1, 0.5], [1, -0.5], [-1, 0.5], [-1, -0.5], [0.5, 1], [-0.5, 1], [0.5, -1], [-0.5, -1]];
function alignTo(sm, H, pts, r, square, init = [0, 0]) {
  const step = Math.max(1, Math.floor(pts.length / 14)), use = pts.filter((_, i) => i % step === 0), dir = square ? SQ8 : ANG8;
  const loc = use.map((b) => { const p = H(b.x, b.y), a = H(b.x + 1, b.y), c = H(b.x, b.y + 1); return [p[0], p[1], a[0] - p[0], a[1] - p[1], c[0] - p[0], c[1] - p[1]]; });
  const few = loc.filter((_, i) => i % 2 === 0);
  const score = (du, dv, set = loc) => {
    let t = 0, c = 0;
    for (const [px, py, ax, ay, bx, by] of set) for (const [ca, sa] of dir) {
      const u = du + ca * (r - 0.12), v = dv + sa * (r - 0.12), g = sm(px + u * ax + v * bx, py + u * ay + v * by); if (g < 0) continue;
      const u2 = du + ca * (r + 0.6), v2 = dv + sa * (r + 0.6), o = sm(px + u2 * ax + v2 * bx, py + u2 * ay + v2 * by); if (o < 0) continue;
      t += o - g; c++;
    }
    return c ? t / c - Math.min(Math.hypot(du, dv), Math.hypot(du - init[0], dv - init[1])) * 0.8 : -1e9;
  };
  const s0 = score(0, 0); let best = [0, 0, score(0, 0, few)];
  const cs = Math.hypot(...init.slice(0, 2)) > 0.9 ? [[0, 0], init] : [[0, 0]];
  for (const [ou, ov] of cs) for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const du = ou + i * 0.36, dv = ov + j * 0.36, sc = score(du, dv, few); if (sc > best[2]) best = [du, dv, sc]; }
  const [cu, cv] = best; best = [cu, cv, score(cu, cv)];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const sc = score(cu + i * 0.12, cv + j * 0.12); if (sc > best[2]) best = [cu + i * 0.12, cv + j * 0.12, sc]; }
  return best[2] > s0 + 1.5 ? best : [0, 0, s0];
}
/* สัดส่วน "หมึก" ในช่อง เทียบกับกระดาษรอบช่องนั้นเอง: ใช้ด้านที่มืดกว่าเป็นหลัก → ขอบเงาที่พาดผ่านช่องไม่ถูกนับเป็นรอยฝน */
function localInk(sm, H, th) {
  const ink = (cx, cy, r, half, square) => {
    const p = H(cx, cy), a = H(cx + 1, cy), b = H(cx, cy + 1), ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1];
    const at = (u, v) => sm(p[0] + u * ax + v * bx, p[1] + u * ay + v * by), out = [], q = square ? r + 0.65 : (r + 0.75) * 0.85;
    for (const [u, v] of [[-q, -q], [0, -r - 0.65], [q, -q], [r + 0.62, 0], [q, q], [0, r + 0.65], [-q, q], [-r - 0.62, 0]]) { const g = at(u, v); if (g >= 0) out.push(g); }
    if (out.length < 4) return 0;
    out.sort((x, y) => x - y);
    if (out[1] < out[out.length - 2] * 0.72) ink.edge = true;
    const white = out[out.length >= 7 ? 2 : 1], T = Math.min(white, out[out.length - 1]) * th, st = Math.max(0.2, half / 11); let d = 0, c = 0;
    for (let v = -half; v <= half + 1e-9; v += st) for (let u = -half; u <= half + 1e-9; u += st) {
      if (!square && u * u + v * v > half * half) continue;
      const g = at(u, v); if (g < 0) continue; c++; if (g < T) d++;
    }
    return c ? Math.round(d / c * 1000) / 1000 : 0;
  };
  return ink;
}

/* ───────── หากระดาษจาก "สี่เหลี่ยมดำ 4 มุม" ก่อน (ไม่ต้องอ่าน QR ได้ก่อน) ─────────
   กล้องมือถือ: ทั้งแผ่นอยู่ในภาพ QR จะเล็ก/เบลอ อ่านไม่ออก → หา 4 มุม (ก้อนดำใหญ่ ชัดกว่า) → รู้ทิศจากตำแหน่ง QR
   → ค่อยอ่าน QR จากภาพที่ยืดตรงแล้ว (ดู readQrAt) */
export function findSheet(gray, w, h, full = false) {
  // เร็ว: หาบนภาพย่อครึ่งก่อน (สี่เหลี่ยมดำใหญ่ ไม่ต้องละเอียด) แล้ววัดจุดกลางมุมซ้ำบนภาพเต็ม · เห็น 3 มุม/ขอ full = ใช้ภาพเต็ม
  if (full || Math.max(w, h) < 1000) return findSheetAt(gray, w, h);
  const w2 = w >> 1, h2 = h >> 1, g2 = new Uint8Array(w2 * h2);
  for (let y = 0; y < h2; y++) for (let x = 0, i = y * 2 * w; x < w2; x++, i += 2) g2[y * w2 + x] = (gray[i] + gray[i + 1] + gray[i + w] + gray[i + w + 1] + 2) >> 2;
  const f = findSheetAt(g2, w2, h2), up = (v) => v * 2 + 0.5;
  if (f.ok && f.missing >= 0) return findSheetAt(gray, w, h);
  const cands = (f.cands || []).map((c) => ({ x: up(c.x), y: up(c.y), area: c.area * 4 }));
  if (!f.ok) return { ...f, cands };
  const pts = f.pts.map(([x, y], i) => centre(gray, w, h, up(x), up(y), (() => { const [mx, my] = MARK_C[i], a = f.H(mx - 5, my), b = f.H(mx + 5, my); return Math.hypot(a[0] - b[0], a[1] - b[1]) * 2; })()));
  const H = homography(MARK_C, pts); if (!H) return findSheetAt(gray, w, h);
  return { ...f, H, pts, cands, meanAt: (x, y) => f.meanAt(Math.min(w2 - 1, x >> 1), Math.min(h2 - 1, y >> 1)) };
}
// จุดกลางของสี่เหลี่ยมดำ (ถ่วงน้ำหนักตามความเข้ม) ในหน้าต่างรอบตำแหน่งคร่าว ๆ
function centre(gray, w, h, cx, cy, side) {
  for (let it = 0; it < 2; it++) {
    const r = side * 0.72, x0 = Math.max(0, Math.round(cx - r)), x1 = Math.min(w - 1, Math.round(cx + r)), y0 = Math.max(0, Math.round(cy - r)), y1 = Math.min(h - 1, Math.round(cy + r));
    let mn = 255, mx = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const g = gray[y * w + x]; if (g < mn) mn = g; if (g > mx) mx = g; }
    const T = mn + (mx - mn) * 0.5; let s = 0, sx = 0, sy = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = T - gray[y * w + x]; if (k > 0) { s += k; sx += k * x; sy += k * y; } }
    if (!s) break; cx = sx / s; cy = sy / s;
  }
  return [cx, cy];
}
function findSheetAt(gray, w, h) {
  const integ = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let t = 0; for (let x = 0; x < w; x++) { t += gray[y * w + x]; integ[(y + 1) * (w + 1) + x + 1] = integ[y * (w + 1) + x + 1] + t; } }
  const rad = Math.max(8, Math.round(Math.max(w, h) * 0.03));
  const meanAt = (x, y) => {
    const x0 = Math.max(0, x - rad), y0 = Math.max(0, y - rad), x1 = Math.min(w, x + rad + 1), y1 = Math.min(h, y + rad + 1);
    return (integ[y1 * (w + 1) + x1] - integ[y0 * (w + 1) + x1] - integ[y1 * (w + 1) + x0] + integ[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  };
  const dark = new Uint8Array(w * h), lab = new Int32Array(w * h), cands = [], minA = (Math.max(w, h) * 0.011) ** 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = gray[y * w + x]; dark[y * w + x] = g < meanAt(x, y) * 0.72 && g < 150 ? 1 : 0; }
  let nl = 0; const stack = [];
  for (let s0 = 0; s0 < dark.length; s0++) {
    if (!dark[s0] || lab[s0]) continue;
    nl++; lab[s0] = nl; stack.push(s0); let area = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, edge = false;
    while (stack.length) {
      const t = stack.pop(), tx = t % w, ty = (t / w) | 0; area++; sx += tx; sy += ty; sxx += tx * tx; syy += ty * ty; sxy += tx * ty;
      if (tx === 0 || ty === 0 || tx === w - 1 || ty === h - 1) edge = true;
      if (tx > 0 && dark[t - 1] && !lab[t - 1]) { lab[t - 1] = nl; stack.push(t - 1); }
      if (tx < w - 1 && dark[t + 1] && !lab[t + 1]) { lab[t + 1] = nl; stack.push(t + 1); }
      if (ty > 0 && dark[t - w] && !lab[t - w]) { lab[t - w] = nl; stack.push(t - w); }
      if (ty < h - 1 && dark[t + w] && !lab[t + w]) { lab[t + w] = nl; stack.push(t + w); }
    }
    if (edge || area < minA) continue;
    const mx = sx / area, my = sy / area, vxx = sxx / area - mx * mx, vyy = syy / area - my * my, vxy = sxy / area - mx * my;
    const tr = vxx + vyy, det = vxx * vyy - vxy * vxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + disc, l2 = tr / 2 - disc;
    if (l2 <= 0 || l1 / l2 > 2.6) continue;
    const solid = area / (12 * Math.sqrt(det)); if (solid < 0.78 || solid > 1.2) continue;
    cands.push({ x: mx, y: my, area });
  }
  cands.sort((a, b) => b.area - a.area);
  const top = cands.slice(0, 10), pageCW = [MARK_C[0], MARK_C[1], MARK_C[3], MARK_C[2]], toIdx = [0, 1, 3, 2];
  const sq = (H, i) => { const [x, y] = MARK.pos[i], q = [[x, y], [x + MARK.size, y], [x + MARK.size, y + MARK.size], [x, y + MARK.size]].map(([u, v]) => H(u, v)); return Math.abs(q.reduce((a, [x1, y1], j) => { const [x2, y2] = q[(j + 1) % 4]; return a + x1 * y2 - x2 * y1; }, 0)) / 2; };
  const px = (H, u, v) => { const [x, y] = H(u, v), xi = Math.round(x), yi = Math.round(y); return xi >= 0 && yi >= 0 && xi < w && yi < h ? gray[yi * w + xi] : -1; };
  // ความเป็น QR: ในกรอบ QR มีจุดดำ ~ครึ่งหนึ่ง (ตำแหน่งอื่นของแผ่นมีน้อยกว่ามาก)
  const qrScore = (H) => {
    const ring = []; for (let u = 166; u <= 200; u += 1.5) for (const v of [19.5, 50.5]) { const g = px(H, u, v); if (g >= 0) ring.push(g); }
    for (let v = 19.5; v <= 50.5; v += 1.5) for (const u of [167.5, 198.5]) { const g = px(H, u, v); if (g >= 0) ring.push(g); }
    if (ring.length < 20) return 0; ring.sort((a, b) => a - b); const white = ring[Math.floor(ring.length * 0.7)];
    let d = 0, c = 0; for (let v = QR.y + 0.4; v < QR.y + QR.size; v += 0.6) for (let u = QR.x + 0.4; u < QR.x + QR.size; u += 0.6) { const g = px(H, u, v); if (g < 0) continue; c++; if (g < white * 0.62) d++; }
    return c ? d / c : 0;
  };
  // เส้นดำหนาใต้หัวกระดาษ (แบบที่ 3, y = 50 มม.): ถ้ามุมที่เลือกถูก เส้นต้องอยู่ตรงตำแหน่งและตรงเป็นแนวเดียว
  const ruleOk = (H) => {
    let dk = 0, c = 0; const ys = [];
    for (let u = 22; u <= 188; u += 2) {
      let mn = 256, mv = 0; for (let v = 48.4; v <= 52; v += 0.3) { const g = px(H, u, v); if (g >= 0 && g < mn) { mn = g; mv = v; } }
      const wt = Math.max(px(H, u, 44), px(H, u, 45.5), px(H, u, 47)); if (mn > 255 || wt < 0) continue;
      c++; if (mn < wt * 0.68) { dk++; ys.push(mv); }
    }
    if (!c || dk / c < 0.75) return false;
    const m = ys.reduce((a, b) => a + b, 0) / ys.length, sd = Math.sqrt(ys.reduce((a, b) => a + (b - m) ** 2, 0) / ys.length);
    return sd < 0.75;
  };
  // ขอบซ้ายของกล่องเลขประจำตัว (x 16) และขอบขวาของกล่องคำชี้แจง (x 194): ใช้ยืนยันกรณีเห็น 3 มุม (กันภาพเบี้ยวที่มุมบนตรงแต่ล่างผิด)
  const edgeOk = (H) => {
    let ok = 0, c = 0;
    for (let v = 64; v <= 120; v += 2) for (const [x, o] of [[16.17, -1], [193.83, 1]]) {   // หาเส้นในช่วง ±1.6 มม. (ภาพเบี้ยวจริงคลาดเป็นสิบ มม.)
      let mn = 256; for (let d = -1.6; d <= 1.6; d += 0.2) { const g = px(H, x + d, v); if (g >= 0 && g < mn) mn = g; }
      const wo = Math.max(px(H, x + o * 2.4, v), px(H, x + o * 3, v)); if (mn > 255 || wo < 0) continue;
      c++; if (mn < wo * 0.8) ok++;
    }
    return c > 20 && ok / c >= 0.7;
  };
  let best = null;
  const n = top.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const pts = [top[a], top[b], top[c], top[d]];
    if (pts[0].area / pts[3].area > 2.3) continue;   // มุมทั้ง 4 ขนาดใกล้กัน (วงที่ฝนเล็กกว่ามุมราว 3–4 เท่า)
    const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4, cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4;
    const cw = pts.slice().sort((p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx));
    let sgn = 0, convex = true;
    for (let i = 0; i < 4; i++) { const p0 = cw[i], p1 = cw[(i + 1) % 4], p2 = cw[(i + 2) % 4], cr = (p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x); if (!sgn) sgn = Math.sign(cr); else if (Math.sign(cr) !== sgn) convex = false; }
    if (!convex) continue;
    const tot = pts.reduce((t, p) => t + p.area, 0);
    if (best && tot < best.tot * 0.6) continue;
    for (let r = 0; r < 4; r++) {
      const img = [0, 1, 2, 3].map((t) => cw[(r + t) % 4]), H = homography(pageCW, img.map((p) => [p.x, p.y])); if (!H) continue;
      const byIdx = []; img.forEach((p, t) => { byIdx[toIdx[t]] = p; });
      if (!byIdx.every((p, i) => { const k = p.area / sq(H, i); return k > 0.5 && k < 1.8; })) continue;
      const qs = qrScore(H); if (qs < 0.28) continue;
      const rule = ruleOk(H), sc = tot * (1 + qs) * (rule ? 3 : 1);
      if (!best || sc > best.sc) best = { sc, tot, H, pts: byIdx, qs, rule };
    }
  }
  if (!best?.rule) {   // ไม่ครบ 4 มุม → ลองจาก 3 มุม (มุมที่ 4 ถูกเย็บ/พับ/บัง) · รับเฉพาะเมื่อเส้นหัวกระดาษและ QR ตรงตำแหน่งเป๊ะ
    const sm = sampler(gray, w, h), t3 = top.slice(0, 8);
    let b3 = null;
    for (let a = 0; a < t3.length; a++) for (let b = a + 1; b < t3.length; b++) for (let c = b + 1; c < t3.length; c++) {
      const pts = [t3[a], t3[b], t3[c]], ar = pts.map((p) => p.area).sort((x, y) => y - x);
      if (ar[0] / ar[2] > 2.3) continue;
      const cx = (pts[0].x + pts[1].x + pts[2].x) / 3, cy = (pts[0].y + pts[1].y + pts[2].y) / 3;
      const cw = pts.slice().sort((p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx));
      for (let miss = 0; miss < 4; miss++) for (let r = 0; r < 3; r++) {
        const known = []; let k = 0;
        for (let t = 0; t < 4; t++) { const i = CW_IDX[(miss + 1 + t) % 4]; if (t < 3) { const p = cw[(r + k++) % 3]; known[i] = [p.x, p.y]; known[i].area = p.area; } }
        const m = CW_IDX[miss];
        const est = refine4(known, m, (H) => 0, 0); if (!est) continue;   // แค่ affine
        if (![0, 1, 2, 3].every((i) => i === m || (known[i].area / sq(est.H, i) > 0.5 && known[i].area / sq(est.H, i) < 1.8))) continue;
        if (qrScore(est.H) < 0.24) continue;
        const ref = refine4(known, m, (H, tol) => lineScore(sm, H, tol), 0, [0, 0], [[2.5, 22.5], [0.8, 3.2], [0.25, 1], [0.08, 0.32]]); if (!ref) continue;
        if (qrScore(ref.H) < 0.28 || !ruleOk(ref.H) || !edgeOk(ref.H)) continue;
        const tot = pts.reduce((s1, p) => s1 + p.area, 0), sc = tot * (1 + ref.sc / 40);
        if (!b3 || sc > b3.sc) b3 = { sc, H: ref.H, pts: ref.pts, m, known, off: [ref.du, ref.dv] };
      }
    }
    if (b3) return { ok: true, H: b3.H, meanAt, marks: 3, missing: b3.m, known: b3.known, off: b3.off, rule: true, pts: b3.pts, cands: top };
  }
  if (!best) return { ok: false, marks: Math.min(3, cands.filter((c) => c.area > (top[0]?.area || 0) * 0.35).length), cands: top };
  return { ok: true, H: best.H, meanAt, marks: 4, rule: best.rule, pts: best.pts.map((p) => [p.x, p.y]), cands: top };
}
/* อ่าน QR จากภาพต้นฉบับ (ความละเอียดเต็ม) เฉพาะบริเวณ QR แล้ว "ยืดให้ตรง" ก่อนส่งให้ jsQR — อ่านได้แม้ QR ในภาพเล็ก/เอียง */
export function readQrAt(src, sw, sh, H, k = 1) {
  if (!window.jsQR) return null;
  const Hs = (u, v) => { const [x, y] = H(u, v); return [x * k, y * k]; };
  const m0 = 4, x0 = QR.x - m0, y0 = QR.y - m0, sz = QR.size + 2 * m0;
  const quad = [[x0, y0], [x0 + sz, y0], [x0 + sz, y0 + sz], [x0, y0 + sz]].map(([u, v]) => Hs(u, v));
  const bx = Math.max(0, Math.floor(Math.min(...quad.map((q) => q[0])))), by = Math.max(0, Math.floor(Math.min(...quad.map((q) => q[1]))));
  const bw = Math.min(sw, Math.ceil(Math.max(...quad.map((q) => q[0])))) - bx, bh = Math.min(sh, Math.ceil(Math.max(...quad.map((q) => q[1])))) - by;
  if (bw < 20 || bh < 20) return null;
  const cv = document.createElement('canvas'); cv.width = bw; cv.height = bh;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, bx, by, bw, bh, 0, 0, bw, bh);
  const d = g.getImageData(0, 0, bw, bh).data;
  for (const ppm of [5, 8]) {   // ภาพเล็กก่อน (เร็วกว่า ~2.5 เท่า)
    const N = Math.round(sz * ppm), out = new Uint8ClampedArray(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const [x, y] = Hs(x0 + (i + 0.5) / ppm, y0 + (j + 0.5) / ppm), xi = Math.round(x) - bx, yi = Math.round(y) - by, o = (j * N + i) * 4;
      const v = xi >= 0 && yi >= 0 && xi < bw && yi < bh ? (d[(yi * bw + xi) * 4] * 77 + d[(yi * bw + xi) * 4 + 1] * 150 + d[(yi * bw + xi) * 4 + 2] * 29) >> 8 : 255;
      out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255;
    }
    const q = window.jsQR(out, N, N, { inversionAttempts: 'dontInvert' });
    if (q?.data) return q.data;
  }
  return null;
}

/* ตัดภาพส่วน ชื่อ + เลขประจำตัวที่เขียน (ยืดให้ตรง) ไว้ให้ครูดูยืนยัน */
export function cropMM(gray, w, h, H, x0, y0, x1, y1, ppm = 4) {
  const cw = Math.round((x1 - x0) * ppm), ch = Math.round((y1 - y0) * ppm);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d'), im = g.createImageData(cw, ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const [px, py] = H(x0 + i / ppm, y0 + j / ppm), x = Math.round(px), y = Math.round(py), o = (j * cw + i) * 4;
    const v = x >= 0 && y >= 0 && x < w && y < h ? gray[y * w + x] : 255;
    im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return cv;
}

/* แปลงภาพสีเป็นเทา (ย่อให้ด้านยาวไม่เกิน max) */
let grayCv = null;
export function toGray(src, sw, sh, max = 1600) {
  const k = Math.min(1, max / Math.max(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k);
  const cv = grayCv ||= document.createElement('canvas'); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }   // ใช้ canvas เดิมทุกเฟรม
  const g2 = cv.getContext('2d', { willReadFrequently: true }); g2.drawImage(src, 0, 0, w, h);
  const d = g2.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) gray[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return { gray, w, h, rgba: d, k: 1 / k };
}

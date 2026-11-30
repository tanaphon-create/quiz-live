// ข้อสอบกระดาษ: แบบกระดาษคำตอบ (A4) + อ่านกระดาษคำตอบจากภาพถ่าย (OMR)
// พิกัดทั้งหมดเป็นมิลลิเมตรบนกระดาษ A4 ตั้ง (210 × 297) — ใช้ชุดเดียวกันทั้งตอนพิมพ์และตอนสแกน

export const TH = ['ก', 'ข', 'ค', 'ง'];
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
export const SHEET_CSS = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:'Sarabun','IBM Plex Sans Thai Looped',sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always;background:#fff}
.hd{position:absolute;left:22mm;top:16mm;width:144mm;font-size:12.5pt;line-height:1.55}.hd b{font-size:14pt}.hd small{font-size:9.5pt;color:#333}.hd u{text-decoration:none;border-bottom:1px dotted #000;padding:0 4px}
.lt{position:absolute;width:4mm;text-align:center;font-size:10.5pt;font-weight:700;color:#333}
.qn{position:absolute;width:12mm;font-size:11pt;font-weight:700;text-align:left}
.bb{position:absolute;border:0.3mm solid #9a9a9a;border-radius:50%}
.paper{width:210mm;padding:16mm 18mm;font-size:13pt;line-height:1.6;page-break-after:always}.paper h1{font-size:17pt;margin:0 0 2mm}.paper .q{margin:0 0 4mm;break-inside:avoid}.paper .ch{display:grid;grid-template-columns:1fr 1fr;gap:0 8mm;margin-left:7mm}
@media screen{body{background:#888}.sheet,.paper{margin:10px auto;box-shadow:0 2px 12px rgba(0,0,0,.4);background:#fff}.bar{position:sticky;top:0;z-index:9;background:#2B2350;color:#fff;padding:10px 16px;font:600 15px sans-serif;display:flex;gap:12px;align-items:center}.bar button{font:inherit;padding:8px 16px;border-radius:10px;border:0;background:#FFC23D;cursor:pointer}}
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
  return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
}

/* ───────── อ่านกระดาษคำตอบ ───────── */
// gray: Uint8Array (w×h) · qr: มุม QR 4 มุม (px) เรียง ซ้ายบน ขวาบน ขวาล่าง ซ้ายล่าง · nch: จำนวนตัวเลือกต่อข้อ
export function readSheet(gray, w, h, qr, nch) {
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
    const a = area / (s0 * s0); if (a < 0.3 || a > 3.2) continue;
    const mx = sx / area, my = sy / area, vxx = sxx / area - mx * mx, vyy = syy / area - my * my, vxy = sxy / area - mx * my;
    const tr = vxx + vyy, det = vxx * vyy - vxy * vxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + disc, l2 = tr / 2 - disc;
    if (l2 <= 0 || l1 / l2 > 2.6) continue;                     // ยาวเกิน = ไม่ใช่สี่เหลี่ยม
    const solid = area / (12 * Math.sqrt(det)); if (solid < 0.78 || solid > 1.2) continue;   // ทึบ (วงแหวน/ตัวหนังสือจะต่ำกว่า)
    cands.push({ x: mx, y: my, a });
  }
  const toMM = homography(qr, QR_C), found = [], used = new Set();
  for (let i = 0; i < 4; i++) {
    let best = null;
    cands.forEach((c, j) => { if (used.has(j)) return; const [u, v] = toMM(c.x, c.y), d = Math.hypot(u - MARK_C[i][0], v - MARK_C[i][1]); if (d < 70 && (!best || d < best.d)) best = { ...c, d, j }; });
    if (best) used.add(best.j);
    found.push(best);
  }
  const nMark = found.filter(Boolean).length;
  if (nMark < 4) return { ok: false, why: 'marks', marks: nMark };   // ไม่เห็นครบ 4 มุม = ไม่ตรวจ (กันอ่านผิด)
  const H = homography(MARK_C, found.map((f) => [f.x, f.y]));
  if (!H) return { ok: false, why: 'homography' };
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

/* แปลงภาพสีเป็นเทา (ย่อให้ด้านยาวไม่เกิน max) */
export function toGray(src, sw, sh, max = 1600) {
  const k = Math.min(1, max / Math.max(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g2 = cv.getContext('2d', { willReadFrequently: true }); g2.drawImage(src, 0, 0, w, h);
  const d = g2.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) gray[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return { gray, w, h, rgba: d };
}

// อ่าน "กระดาษคำตอบแบบกากบาท" ที่ซื้อจากร้าน (ตาราง 4 แถว × 15 ข้อ = 60 ข้อ · ตัวเลือก ก–จ)
// ไม่มีสี่เหลี่ยมดำ/QR — ใช้ "แถบเลขข้อสีน้ำตาล" 4 แถบ (ช่อง ข้อ 1–15, 16–30, 31–45, 46–60) เป็นจุดอ้างอิง
//   1) หาแถบน้ำตาลแนวตั้ง 4 แถบ (สีอุ่นกว่ากระดาษ) → ได้ขอบซ้าย/บน/ล่างของแต่ละแถว + ระยะห่างระหว่างแถว
//   2) แบ่ง 15 แถวตามเส้นคั่นในแถบ (ปรับตามความโค้งของกระดาษทีละแถว) · 5 ช่องระหว่างแถบหนึ่งถึงแถบถัดไป
//   3) วัด "หมึก" กลางช่อง (ปากกาน้ำเงิน หรือดินสอ/ปากกาเข้ม) → ช่องที่หมึกมากสุด = คำตอบ
// ผล ans[i]: 0–4 = ก–จ · -1 = ไม่ได้กา · -2 = กามากกว่า 1 ช่อง (นับผิด)
export const XROWS = 15, XBLOCKS = 4, XCH = 5, XMAX = XROWS * XBLOCKS;

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const median = (arr) => { if (!arr.length) return 0; const s = Float32Array.from(arr).sort(); return s[s.length >> 1]; };

/* ภาพย่อสำหรับหาตาราง: warm = r − b (แถบน้ำตาลอุ่นกว่ากระดาษ), lum = ความสว่าง */
function shrink(img, maxW) {
  const { data, w, h } = img, k = Math.max(1, Math.round(w / maxW)), sw = Math.floor(w / k), sh = Math.floor(h / k);
  const warm = new Float32Array(sw * sh), lum = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) { const i = ((y * k + dy) * w + x * k + dx) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; }
    const n = k * k, j = y * sw + x; r /= n; g /= n; b /= n;
    warm[j] = r - b; lum[j] = 0.3 * r + 0.59 * g + 0.11 * b;
  }
  return { warm, lum, w: sw, h: sh, k };
}

/* หาแถบเลขข้อ: กลุ่มพิกเซลสีอุ่นที่ยาวแนวตั้ง แคบ และขนานกัน 4 แถบ */
function findStrips(sm, type = 'auto') {
  const { warm, lum, w, h } = sm, N = w * h;
  // สีกระดาษ = ค่ากลางของพิกเซลสว่าง
  const bright = []; for (let i = 0; i < N; i += 7) if (lum[i] > 120) bright.push(warm[i]);
  const paperW = median(bright);
  const pl = []; for (let i = 0; i < N; i += 7) if (Math.abs(warm[i] - paperW) < 6 && lum[i] > 50) pl.push(lum[i]);
  const paperL = median(pl);   // แถบน้ำตาลเข้มกว่ากระดาษเสมอ (หัวตาราง "ข้อ" สีอ่อนจะไม่ถูกนับรวม)
  const best = []; let bg = null;
  // รอบแรก: แถบเลขข้อสีน้ำตาล · ไม่เจอ → รอบสอง: กระดาษถ่ายเอกสาร (ขาวดำ) ใช้ "แถบเทาเข้มกว่ากระดาษ" แทน
  const passes = [[9, 0], [6, 0], [13, 0], [4, 0], [0, 0.16], [0, 0.10], [0, 0.24], [0, 0.07]];
  for (const [dT, gT] of passes.filter(([, g]) => type === 'auto' || (type === 'gray' ? g : !g))) {
    if (gT && best.some((b) => b.length === 4)) break;
    const mask = new Uint8Array(N);
    if (!gT) for (let i = 0; i < N; i++) { const d = warm[i] - paperW; mask[i] = d > dT && d < 55 && lum[i] > paperL * 0.38 && lum[i] < paperL - Math.max(6, paperL * 0.05) ? 1 : 0; }
    else { bg ||= localPaper(lum, w, h); for (let i = 0; i < N; i++) mask[i] = lum[i] > bg[i] * 0.3 && lum[i] < bg[i] * (1 - gT) && Math.abs(warm[i] - paperW) < 40 ? 1 : 0; }
    // ตัดเส้นตารางบาง ๆ ทิ้ง (opening ด้วยกล่องกว้าง ~เส้นตาราง×4) เหลือแต่แถบหนา แล้วต่อช่องในแถบกลับ (ปิดแนวตั้ง)
    const rx = Math.max(2, Math.round(w / 260)), ry = Math.max(1, Math.round(w / 400));
    let m = minmax(minmax(mask, w, h, rx, ry, 0), w, h, rx, ry, 1);
    // ตัดแถบแนวนอนกว้าง ๆ (หัวตาราง ก–จ / มือ) ที่ทำให้แถบเลขข้อติดกัน: ลบช่วงแนวนอนที่ยาวเกิน
    const maxRun = Math.round(w / 22);
    for (let y = 0; y < h; y++) { let x = 0; while (x < w) { if (!m[y * w + x]) { x++; continue; } let e = x; while (e < w && m[y * w + e]) e++; if (e - x > maxRun) m.fill(0, y * w + x, y * w + e); x = e; } }
    m = minmax(minmax(m, w, h, 0, ry * 3, 1), w, h, 0, ry * 3, 0);
    // โหมดขาวดำ: หัวตาราง ก–จ ก็เทาเหมือนกัน → เก็บเฉพาะสิ่งที่ยาวแนวตั้งต่อเนื่อง (opening แนวตั้ง) ตัดหัวตารางออกจากแถบ
    if (gT) { const R = Math.max(4, Math.round(h / 45)); m = minmax(minmax(m, w, h, 0, R, 0), w, h, 0, R, 1); }
    const comps = components(m, w, h).filter((c) => c.len > h * 0.2 && c.len / Math.max(1, c.wid) > 5 && c.fill > 0.45);
    const set = pickFour(comps, w);
    if (set) { set.gray = !!gT; best.push(set); }
    if (set && set.length === 4) break;
  }
  if (!best.length) return null;
  const set = best.sort((a, b) => b.length - a.length)[0];
  set.paper = { L: paperL, W: paperW };
  return set;
}

// ความสว่างของ "กระดาษเปล่า" รายตำแหน่ง (แสงไม่เท่ากันทั้งแผ่น) = เปอร์เซ็นไทล์ 85 ต่อช่องตาราง แล้วเกลี่ยแบบ bilinear
function localPaper(lum, w, h) {
  const cs = Math.max(8, Math.round(w / 28)), gw = Math.ceil(w / cs), gh = Math.ceil(h / cs), g = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const v = []; for (let y = gy * cs; y < Math.min(h, gy * cs + cs); y += 2) for (let x = gx * cs; x < Math.min(w, gx * cs + cs); x += 2) v.push(lum[y * w + x]);
    v.sort((a, b) => a - b); g[gy * gw + gx] = v[Math.floor(v.length * 0.85)] || 0;
  }
  // ช่องที่เป็นแถบ/ตัวหนังสือล้วนจะมืดเกินจริง → ยกด้วยค่าสูงสุดของเพื่อนบ้าน 3×3
  const g2 = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = gx + dx, Y = gy + dy; if (X >= 0 && Y >= 0 && X < gw && Y < gh) m = Math.max(m, g[Y * gw + X]); } g2[gy * gw + gx] = m; }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const fy = Math.min(gh - 1, Math.max(0, y / cs - 0.5)), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) { const fx = Math.min(gw - 1, Math.max(0, x / cs - 0.5)), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
      out[y * w + x] = (g2[y0 * gw + x0] * (1 - tx) + g2[y0 * gw + x1] * tx) * (1 - ty) + (g2[y1 * gw + x0] * (1 - tx) + g2[y1 * gw + x1] * tx) * ty; } }
  return out;
}
// กรองต่ำสุด/สูงสุดแบบกล่อง (แยกแกน) · mx=1 ขยาย, 0 กร่อน
function minmax(m, w, h, rx, ry, mx) {
  const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = mx ? 0 : 1; for (let d = -rx; d <= rx; d++) { const X = x + d; const b = X < 0 || X >= w ? 0 : m[y * w + X]; if (mx ? b : !b) { v = mx; break; } } t[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = mx ? 0 : 1; for (let d = -ry; d <= ry; d++) { const Y = y + d; const b = Y < 0 || Y >= h ? 0 : t[Y * w + x]; if (mx ? b : !b) { v = mx; break; } } o[y * w + x] = v;
  }
  return o;
}
function components(m, w, h) {
  const lab = new Int32Array(w * h), out = [], st = [];
  let id = 0;
  for (let s = 0; s < w * h; s++) {
    if (!m[s] || lab[s]) continue;
    id++; st.push(s); lab[s] = id;
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; const px = [];
    while (st.length) {
      const i = st.pop(), x = i % w, y = (i / w) | 0;
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; if (n % 2 === 0 || n < 4000) px.push(i);
      if (x > 0 && m[i - 1] && !lab[i - 1]) { lab[i - 1] = id; st.push(i - 1); }
      if (x < w - 1 && m[i + 1] && !lab[i + 1]) { lab[i + 1] = id; st.push(i + 1); }
      if (y > 0 && m[i - w] && !lab[i - w]) { lab[i - w] = id; st.push(i - w); }
      if (y < h - 1 && m[i + w] && !lab[i + w]) { lab[i + w] = id; st.push(i + w); }
    }
    if (n < 60) continue;
    const cx = sx / n, cy = sy / n, vxx = sxx / n - cx * cx, vyy = syy / n - cy * cy, vxy = sxy / n - cx * cy;
    // แกนหลัก (ควรเกือบแนวตั้ง)
    const ang = 0.5 * Math.atan2(2 * vxy, vxx - vyy), ux = Math.cos(ang), uy = Math.sin(ang);
    let ax = ux, ay = uy; if (Math.abs(ay) < Math.abs(ax)) continue;   // แกนยาวต้องเป็นแนวตั้ง
    if (ay < 0) { ax = -ax; ay = -ay; }
    const bx = ay, by = -ax;   // แกนขวาง (ชี้ไปทางขวา)
    const ps = [], qs = [];
    for (const i of px) { const x = i % w - cx, y = ((i / w) | 0) - cy; ps.push(x * ax + y * ay); qs.push(x * bx + y * by); }
    ps.sort((a, b) => a - b); qs.sort((a, b) => a - b);
    const p0 = ps[Math.floor(ps.length * 0.004)], p1 = ps[Math.floor(ps.length * 0.996) - 1], q0 = qs[Math.floor(qs.length * 0.02)], q1 = qs[Math.floor(qs.length * 0.98) - 1];
    const len = p1 - p0, wid = q1 - q0;
    out.push({ n, cx, cy, ax, ay, bx, by, p0, p1, q0, q1, len, wid, fill: n / Math.max(1, len * wid) });
  }
  return out;
}

/* เลือก 4 แถบที่ยาวเท่า ๆ กัน เรียงซ้าย→ขวา ระยะห่างสม่ำเสมอ (ยอมรับ 2–3 แถบถ้าหาไม่ครบ) */
function pickFour(cs, W) {
  if (cs.length < 2) return null;
  cs = cs.slice().sort((a, b) => a.cx - b.cx);
  let best = null, bestSc = -1;
  const n = cs.length;
  const tryset = (set) => {
    const L = set.map((c) => c.len), Lm = median(L);
    if (L.some((l) => Math.abs(l - Lm) > Lm * 0.18)) return;
    const gaps = []; for (let i = 1; i < set.length; i++) gaps.push(set[i].cx - set[i - 1].cx);
    const g = median(gaps); if (g < set[0].wid * 3.5 || g > set[0].wid * 12) return;
    if (gaps.some((x) => Math.abs(x - g) > g * 0.2)) return;
    const tops = set.map((c) => c.cy + c.ay * c.p0); if (Math.max(...tops) - Math.min(...tops) > Lm * 0.2) return;
    const sc = set.length * 10 + Lm / 1000;
    if (sc > bestSc) { bestSc = sc; best = set; }
  };
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    tryset([cs[a], cs[b]]);
    for (let c = b + 1; c < n; c++) { tryset([cs[a], cs[b], cs[c]]); for (let d = c + 1; d < n; d++) tryset([cs[a], cs[b], cs[c], cs[d]]); }
  }
  return best;
}

/* มุมของแถบ (พิกัดภาพเต็ม) */
function stripQuad(c, k) {
  const P = (p, q) => [(c.cx + c.ax * p + c.bx * q) * k, (c.cy + c.ay * p + c.by * q) * k];
  return { tl: P(c.p0, c.q0), tr: P(c.p0, c.q1), bl: P(c.p1, c.q0), br: P(c.p1, c.q1) };
}

/* หัว–ท้ายแถบ: ไล่ความสว่างตามแนวแถบ — ตัวแถบ (น้ำตาล) เข้มกว่ากระดาษ/หัว "ข้อ" ชัดเจน
   เอาช่วงเข้มที่ยาวที่สุด (ยอมให้มีช่องสว่างสั้น ๆ ได้) เป็นช่วงข้อ 1–15 */
function refineStrip(img, q, ref) {
  const top = lerp(q.tl, q.tr, 0.5), bot = lerp(q.bl, q.br, 0.5), wv = [q.tr[0] - q.tl[0], q.tr[1] - q.tl[1]];
  const L = Math.hypot(bot[0] - top[0], bot[1] - top[1]); if (L < 60) return q;
  const ax = [(bot[0] - top[0]) / L, (bot[1] - top[1]) / L];
  const s0 = -Math.round(L * 0.3), s1 = Math.round(L * 1.3), P = new Float32Array(s1 - s0 + 1);
  for (let s = s0; s <= s1; s++) {
    const v = [];
    for (const u of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]) v.push(brownAt(img, top[0] + ax[0] * s + wv[0] * u, top[1] + ax[1] * s + wv[1] * u, ref));
    P[s - s0] = median(v);
  }
  // P = ความเป็น "สีน้ำตาลเข้ม" (เข้มกว่า + อุ่นกว่ากระดาษ) · หัว "ข้อ"/กระดาษ ≈ 0
  const body = median(Array.from(P.subarray(-s0 + Math.round(L * 0.1), -s0 + Math.round(L * 0.9))));
  if (!(body > 18)) return q;   // แยกไม่ออก ใช้ค่าเดิม
  const thr = body * 0.45, gap = Math.max(3, Math.round(L / XROWS * 0.25));
  let best = null, st = -1, lastDark = -1;
  const close = () => { if (st >= 0 && (!best || lastDark - st > best[1] - best[0])) best = [st, lastDark]; };
  for (let i = 0; i < P.length; i++) {
    if (P[i] <= thr) continue;
    if (st < 0 || i - lastDark > gap) { close(); st = i; }
    lastDark = i;
  }
  close();
  if (!best || best[1] - best[0] < L * 0.6) return q;
  const at = (s) => [top[0] + ax[0] * s, top[1] + ax[1] * s], T = at(best[0] + s0), B = at(best[1] + 1 + s0);
  // ขอบซ้าย–ขวาของแถบ: ไล่ตามแนวขวาง (ค่ากลางตลอดความยาวแถบ) หาช่วงสีน้ำตาล
  const W = Math.hypot(wv[0], wv[1]), bx = [wv[0] / W, wv[1] / W], edge = [];
  for (let o = -Math.round(W * 1.2); o <= Math.round(W * 1.2); o++) {
    const v = []; for (let k = 1; k < 24; k++) { const c = lerp(T, B, k / 24); v.push(brownAt(img, c[0] + bx[0] * o, c[1] + bx[1] * o, ref)); }
    edge.push([o, median(v)]);
  }
  const mid = edge.findIndex(([o]) => o === 0); let lo = mid, hi = mid;
  if (edge[mid][1] > thr) { while (lo > 0 && edge[lo - 1][1] > thr) lo--; while (hi < edge.length - 1 && edge[hi + 1][1] > thr) hi++; }
  let o0 = -W / 2, o1 = W / 2;
  if (hi - lo > W * 0.5 && hi - lo < W * 1.6) { o0 = edge[lo][0]; o1 = edge[hi][0] + 1; }
  const P2 = (c, o) => [c[0] + bx[0] * o, c[1] + bx[1] * o];
  return { tl: P2(T, o0), tr: P2(T, o1), bl: P2(B, o0), br: P2(B, o1) };
}
function brownAt(img, x, y, ref) {
  const { data, w, h } = img; x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return 0;
  const i = (y * w + x) * 4, L = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
  return (ref.L - L) + 2 * (data[i] - data[i + 2] - ref.W);
}
function lumAt(img, x, y) {
  const { data, w, h } = img; x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return -1;
  const i = (y * w + x) * 4; return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
}

/* โครงตาราง: แต่ละแถว (block) มี 15 แถว × 5 ช่อง
   ขอบซ้าย = ขอบขวาแถบเลขข้อ · ขอบขวา = ขอบซ้ายแถบถัดไป (แถวสุดท้าย: ต่อด้วยระยะเท่าแถวก่อนหน้า)
   เส้นแบ่งแถว: เริ่มจากระยะเท่ากัน แล้วเลื่อนหาเส้นตาราง (เส้นเข้มพาดทั้ง 5 ช่อง) ใกล้ ๆ ทีละเส้น */
function buildGrid(img, quads) {
  const nb = quads.length, U = Array.from({ length: XROWS + 1 }, (_, r) => r / XROWS);
  const L = quads.map((q) => U.map((t) => lerp(q.tr, q.br, t))), S = quads.map((q) => U.map((t) => lerp(q.tl, q.bl, t)));
  const blocks = [];
  for (let b = 0; b < nb; b++) {
    const left = L[b].map((p) => p.slice());
    let right;
    if (b + 1 < nb) right = S[b + 1].map((p) => p.slice());
    else {
      if (b > 0) right = S[b].map((p, i) => [2 * p[0] - S[b - 1][i][0], 2 * p[1] - S[b - 1][i][1]]);
      else right = left.map((p, i) => [p[0] + (L[b][i][0] - S[b][i][0]) * 5.2, p[1] + (L[b][i][1] - S[b][i][1]) * 5.2]);
      fitRight(img, left, right);   // แถวสุดท้ายไม่มีแถบถัดไปช่วยบอกขอบขวา → หาเส้นตั้งของตารางเอง
    }
    refineRows(img, left, right);
    blocks.push({ left, right });
  }
  return blocks;
}
function fitRight(img, left, right) {
  // หาสัดส่วนความกว้างแยกช่วงบน (แถว 0–5) และช่วงล่าง (แถว 10–15) แล้วเกลี่ยตามแถว — รองรับกระดาษโค้ง
  const lineDark = (a, b) => { const v = []; for (let i = 1; i < 20; i++) { const p = lerp(a, b, i / 20), x = lumAt(img, p[0], p[1]); if (x >= 0) v.push(x); } v.sort((x, y) => x - y); return v.length ? v[Math.floor(v.length * 0.4)] : 255; };
  const fitSpan = (r0, r1) => {
    let best = 1e9, bf = 1;
    for (let f = 0.84; f <= 1.161; f += 0.005) {
      const RT = lerp(left[r0], right[r0], f), RB = lerp(left[r1], right[r1], f); let sc = 0;
      for (let k = 1; k <= XCH; k++) sc += lineDark(lerp(left[r0], RT, k / XCH), lerp(left[r1], RB, k / XCH));
      sc += Math.abs(f - 1) * 15;
      if (sc < best) { best = sc; bf = f; }
    }
    return bf;
  };
  const ft = fitSpan(0, 5), fb = fitSpan(10, XROWS);
  for (let r = 0; r <= XROWS; r++) { const t = Math.max(0, Math.min(1, (r - 2.5) / 10)), f = ft + (fb - ft) * t; right[r] = lerp(left[r], right[r], f); }
}
function refineRows(img, left, right) {
  const dir = (A) => { const d = Math.hypot(A[XROWS][0] - A[0][0], A[XROWS][1] - A[0][1]) || 1; return [(A[XROWS][0] - A[0][0]) / d, (A[XROWS][1] - A[0][1]) / d, d / XROWS]; };
  const [lx, ly, pitch] = dir(left), [rx, ry] = dir(right);
  const lineLum = (r, o) => {
    const a = [left[r][0] + lx * o, left[r][1] + ly * o], b = [right[r][0] + rx * o, right[r][1] + ry * o], v = [];
    for (let i = 1; i < 30; i++) { const p = lerp(a, b, i / 30), x = lumAt(img, p[0], p[1]); if (x >= 0) v.push(x); }
    v.sort((x, y) => x - y); return v.length ? v[Math.floor(v.length * 0.4)] : 255;
  };
  const rad = Math.max(2, Math.round(pitch * 0.3)), off = [0];
  for (let r = 1; r < XROWS; r++) {
    let bo = 0, bv = 1e9;
    for (let o = -rad; o <= rad; o++) { const v = lineLum(r, o) + Math.abs(o) / rad * 4; if (v < bv) { bv = v; bo = o; } }
    off.push(bo);
  }
  off.push(0);
  const sm = off.slice(); for (let r = 1; r < XROWS; r++) sm[r] = median([off[r - 1], off[r], off[r + 1]]);
  for (let r = 1; r < XROWS; r++) { left[r] = [left[r][0] + lx * sm[r], left[r][1] + ly * sm[r]]; right[r] = [right[r][0] + rx * sm[r], right[r][1] + ry * sm[r]]; }
}
// มุมของช่อง (block b, แถว r, ตัวเลือก c)
export function cellQuad(bl, r, c) {
  const a = bl.left[r], b = bl.right[r], d = bl.left[r + 1], e = bl.right[r + 1];
  const t0 = c / XCH, t1 = (c + 1) / XCH;
  return [lerp(a, b, t0), lerp(a, b, t1), lerp(d, e, t1), lerp(d, e, t0)];
}

/* หมึกในช่อง: สุ่มจุดกลางช่อง (ตัดขอบ 20%) นับจุดที่ "น้ำเงิน" หรือ "เข้มกว่ากระดาษชัดเจน"
   ไม่นับ "เส้นตรงทั้งแถว/ทั้งคอลัมน์" ของจุดสุ่ม = เส้นตารางที่เหลื่อมเข้ามา (กากบาทเป็นเส้นทแยง จึงไม่โดนตัด) */
const GN = 20;
function inkScore(img, qd, paper) {
  const { data, w, h } = img, val = new Float32Array(GN * GN); let n = 0;
  const dk = Math.max(18, paper.lum * 0.12), dr = Math.max(40, paper.lum * 0.35);
  for (let i = 0; i < GN; i++) for (let j = 0; j < GN; j++) {
    const u = 0.2 + 0.6 * (i / (GN - 1)), v = 0.2 + 0.6 * (j / (GN - 1));
    const p = lerp(lerp(qd[0], qd[1], u), lerp(qd[3], qd[2], u), v);
    const x = Math.round(p[0]), y = Math.round(p[1]); if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const k = (y * w + x) * 4, r = data[k], g = data[k + 1], b = data[k + 2], L = 0.3 * r + 0.59 * g + 0.11 * b;
    n++;
    // ความเป็นหมึก 0–1: เข้มกว่ากระดาษ (ดินสอ/ปากกาดำ) หรือ น้ำเงินกว่ากระดาษ (ปากกาน้ำเงิน)
    const dark = (paper.lum - L - dk) / dr, blue = ((b - r) - paper.br - 12) / 45 * (L < paper.lum - 8 ? 1 : 0);
    val[i * GN + j] = Math.max(0, Math.min(1, Math.max(dark, blue)));
  }
  SPREAD = 0; if (!n) return 0;
  const drop = new Uint8Array(GN * GN);
  for (let i = 0; i < GN; i++) { let c = 0; for (let j = 0; j < GN; j++) c += val[i * GN + j] > 0.35; if (c >= GN * 0.7) for (let j = 0; j < GN; j++) drop[i * GN + j] = 1; }
  for (let j = 0; j < GN; j++) { let c = 0; for (let i = 0; i < GN; i++) c += val[i * GN + j] > 0.35; if (c >= GN * 0.7) for (let i = 0; i < GN; i++) drop[i * GN + j] = 1; }
  let ink = 0; const R = new Uint8Array(GN), C = new Uint8Array(GN);
  for (let t = 0; t < GN * GN; t++) if (!drop[t]) { ink += val[t]; if (val[t] > 0.35) { R[(t / GN) | 0] = 1; C[t % GN] = 1; } }
  // spread = จำนวนแถว/คอลัมน์ของจุดสุ่มที่โดนหมึก (กากบาทกระจายทั้งช่อง · จุดเปื้อนกระจุกที่เดียว)
  let sr = 0, sc = 0; for (let i = 0; i < GN; i++) { sr += R[i]; sc += C[i]; }
  SPREAD = Math.min(sr, sc);
  return ink / n;
}
let SPREAD = 0;
function paperOf(img, blocks) {
  const { data, w, h } = img, L = [], BR = [];
  for (const bl of blocks) for (let r = 0; r < XROWS; r += 2) for (let c = 0; c < XCH; c++) {
    const q = cellQuad(bl, r, c);
    for (const [u, v] of [[0.25, 0.3], [0.75, 0.7], [0.3, 0.75], [0.7, 0.25]]) {
      const p = lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v), x = Math.round(p[0]), y = Math.round(p[1]);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const k = (y * w + x) * 4; L.push(0.3 * data[k] + 0.59 * data[k + 1] + 0.11 * data[k + 2]); BR.push(data[k + 2] - data[k]);
    }
  }
  // ช่องว่างมีมากกว่าช่องที่กา → ค่ากลางคือกระดาษ
  return { lum: median(L), br: median(BR) };
}

// on = เกณฑ์ "มีรอยกา" ของแผ่นนี้ (คิดจากระดับรอยเปื้อนของช่องว่างทั้งแผ่น)
// คืน [คำตอบ, ไม่แน่ใจ?] — ไม่แน่ใจ = ให้ครูดูข้อนั้นอีกที
export function decide(sc, on = 0.05, sp = [9, 9, 9, 9, 9]) {
  const o = sc.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
  const [t, ti] = o[0], s = o[1][0];
  if (s >= on && s >= t * 0.5) return [-2, s < on * 1.5];                 // กามากกว่า 1 ช่อง
  if (t >= on && t >= s * 1.8) return [ti, t < on * 1.3 || t < s * 2.5];   // กาชัด
  if (t >= 0.03 && t >= s * 4 + 0.005 && sp[ti] >= 6) return [ti, true];   // กาจาง แต่ช่องอื่นสะอาด (และเป็นเส้นกระจาย ไม่ใช่จุดเปื้อน)
  return [-1, t >= 0.03];
}
function sheetOn(all) {
  const v = Float32Array.from(all).sort(), q = (p) => v[Math.min(v.length - 1, Math.floor(v.length * p))];
  // ช่องส่วนใหญ่ว่าง → ค่าที่ 60% คือรอยเปื้อนทั่วไป · กาจริงต้องเด่นกว่ามาก
  return Math.max(0.025, q(0.6) * 3 + 0.012, Math.min(0.06, q(0.985) * 0.3));
}

/* อ่านทั้งแผ่น: img = {data (RGBA), w, h} · n = จำนวนข้อที่ใช้ (≤ 60) · quads = กำหนดเอง (ถ้าหาอัตโนมัติไม่ได้) */
// หมุนรูป 90° (cw = ตามเข็ม) — ถือมือถือแนวนอนแต่ล็อกจอแนวตั้ง กระดาษจะมาแบบตะแคง
function rot90(img, cw) {
  const { data, w, h } = img, out = new Uint8ClampedArray(w * h * 4), W = h, H = w;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = cw ? h - 1 - y : y, Y = cw ? x : w - 1 - x, s = (y * w + x) * 4, d = (Y * W + X) * 4;
    out[d] = data[s]; out[d + 1] = data[s + 1]; out[d + 2] = data[s + 2]; out[d + 3] = 255;
  }
  return { data: out, w: W, h: H };
}
const rotBy = (img, deg) => (deg === 0 ? img : deg === 90 ? rot90(img, true) : deg === 270 ? rot90(img, false) : rot90(rot90(img, true), true));
// ลองตามลำดับ: มุมที่เคยใช้ได้ล่าสุด → 0° → 90° → 270° (→ 180° ถ้ากลับหัว) · คืน rot = องศาที่หมุน (ตามเข็ม) ให้หน้าเว็บหมุนภาพแสดงผลตาม
export function readXSheet(img, n = XMAX, manual = null, opt = {}) {
  if (manual) return { ...readX1(img, n, manual, opt), rot: 0 };
  const order = opt.rots || [...new Set([opt.rot || 0, 0, 90, 270])], tried = new Set();
  let best = null;
  const tryRot = (rot) => { tried.add(rot); const r = readX1(rotBy(img, rot), n, null, opt); return { ...r, rot }; };
  for (const rot of order) {
    if (tried.has(rot)) continue;
    let r = tryRot(rot);
    if (r.ok && r.upside) { const f = (rot + 180) % 360; if (!tried.has(f)) { const r2 = tryRot(f); if (r2.ok && !r2.upside) return r2; } }
    if (r.ok && !r.upside) return r;
    if (r.ok) best = r;   // กลับหัวแต่หาทางอื่นไม่ได้ → ใช้ถ้าไม่มีทางเลือก
    else if (!best || (!best.ok && (r.found || 0) > (best.found || 0))) best = r;
  }
  return best;
}
// กลับหัวไหม: แถวหัวตาราง "1 2 3 4 5" (สีเข้ม) ต้องอยู่ "เหนือ" ข้อแรกของทุกช่วง · ใต้ข้อสุดท้ายเป็นขอบกระดาษ (สว่าง)
function upsideDown(img, blocks, ref) {
  let above = 0, below = 0, n = 0;
  for (const bl of blocks) {
    const L = bl.left, R = bl.right, dT = [L[1][0] - L[0][0], L[1][1] - L[0][1]], dB = [L[XROWS][0] - L[XROWS - 1][0], L[XROWS][1] - L[XROWS - 1][1]];
    for (let u = 0.1; u <= 0.9; u += 0.05) for (const f of [0.35, 0.5, 0.65]) {
      const t = lerp(L[0], R[0], u), b = lerp(L[XROWS], R[XROWS], u);
      const a1 = lumAt(img, t[0] - dT[0] * f, t[1] - dT[1] * f), b1 = lumAt(img, b[0] + dB[0] * f, b[1] + dB[1] * f);
      if (a1 < 0 || b1 < 0) continue;
      above += ref - a1; below += ref - b1; n++;
    }
  }
  return n > 20 && below / n > above / n + 12;
}
function readX1(img, n = XMAX, manual = null, opt = {}) {
  let quads;
  if (manual?.nums) {
    // ตำแหน่งที่แตะคลาดได้ → ขยับให้ตรงแถบเลขข้อจริง (ถ้าหาเจอและไม่ห่างจากที่แตะเกินครึ่งช่อง)
    const sm = shrink(img, 900), N = sm.w * sm.h, br = [], pl = [];
    for (let i = 0; i < N; i += 7) if (sm.lum[i] > 120) br.push(sm.warm[i]);
    const W = median(br); for (let i = 0; i < N; i += 7) if (Math.abs(sm.warm[i] - W) < 6 && sm.lum[i] > 50) pl.push(sm.lum[i]);
    const ref = { L: median(pl), W };
    quads = numberQuads(manual.nums).map((q) => {
      const cw = Math.hypot(q.tr[0] - q.tl[0], q.tr[1] - q.tl[1]), r = refineStrip(img, q, ref);
      const d = Math.max(...['tl', 'tr', 'bl', 'br'].map((k) => Math.hypot(r[k][0] - q[k][0], r[k][1] - q[k][1])));
      return d < cw * 0.9 ? r : q;
    });
  }
  else if (manual) quads = manualQuads(manual);
  else {
    const sm = shrink(img, 900), strips = findStrips(sm, opt.type || 'auto');
    if (!strips || strips.length < Math.min(XBLOCKS, Math.ceil(n / XROWS))) return { ok: false, why: strips ? 'strips' : 'none', found: strips?.length || 0 };
    quads = strips.map((c) => refineStrip(img, stripQuad(c, sm.k), strips.paper));
  }
  const blocks = buildGrid(img, quads), paper = paperOf(img, blocks);
  const upside = !manual && upsideDown(img, blocks, paper.lum);
  const scores = [], spreads = [];
  // วัดทุกช่องของตาราง (แม้ข้อที่ไม่ได้ใช้) เพื่อหาระดับรอยเปื้อนของแผ่น
  for (let i = 0; i < blocks.length * XROWS; i++) {
    const bl = blocks[Math.floor(i / XROWS)], r = i % XROWS;
    const sc = [], sp = []; for (let c = 0; c < XCH; c++) { sc.push(inkScore(img, cellQuad(bl, r, c), paper)); sp.push(SPREAD); }
    scores.push(sc); spreads.push(sp);
  }
  const on = sheetOn(scores.flat());
  scores.length = Math.min(scores.length, n);
  const dd = scores.map((sc, i) => decide(sc, on, spreads[i])), ans = dd.map((d) => d[0]), unsure = dd.map((d) => d[1]);
  while (ans.length < n) { ans.push(-1); unsure.push(false); scores.push([0, 0, 0, 0, 0]); }
  return { ok: true, ans, unsure, scores, on, blocks, quads, paper, upside };
}

/* โหมดกำหนดเอง: ครูแตะ 4 มุมของ "ตัวตาราง" (ซ้ายบนของช่องข้อ 1 · ขวาบนของช่อง จ ข้อ 46 · ขวาล่าง · ซ้ายล่าง)
   ถือว่ากว้าง 24 หน่วย (แต่ละแถว = ช่องเลขข้อ 1 + ช่องตอบ 5) */
function manualQuads([tl, tr, br, bl]) {
  const out = [];
  for (let b = 0; b < XBLOCKS; b++) {
    const u0 = (b * 6) / 24, u1 = (b * 6 + 1) / 24;
    out.push({ tl: lerp(tl, tr, u0), tr: lerp(tl, tr, u1), bl: lerp(bl, br, u0), br: lerp(bl, br, u1) });
  }
  return out;
}

/* โหมดแตะเลขข้อ: ครูแตะ "กลางช่องเลขข้อ" 1 · 15 · 46 · 60 (กระดาษไม่มีจุดจับ ใช้เลขข้อเป็นจุดอ้างอิงแทน)
   ตารางกว้าง 24 หน่วย (แต่ละแถว = ช่องเลขข้อ 1 + ช่องตอบ 5) → เลข 1/15 อยู่ที่ u=0.5 · เลข 46/60 อยู่ที่ u=18.5 */
export function numberQuads([p1, p15, p46, p60]) {
  const u0 = 0.5, u1 = 18.5, t0 = 0.5 / XROWS, t1 = (XROWS - 0.5) / XROWS;
  const M = (u, t) => { const a = (u - u0) / (u1 - u0), b = (t - t0) / (t1 - t0), top = lerp(p1, p46, a), bot = lerp(p15, p60, a); return lerp(top, bot, b); };
  const out = [];
  for (let b = 0; b < XBLOCKS; b++) out.push({ tl: M(b * 6, 0), tr: M(b * 6 + 1, 0), bl: M(b * 6, 1), br: M(b * 6 + 1, 1) });
  return out;
}


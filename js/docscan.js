/* Ghost Class · สแกนเอกสาร
   กล้อง → จับกรอบกระดาษสด (OpenCV) + ตัวกันสั่น → ถ่าย (กดเอง/อัตโนมัติเมื่อถือนิ่ง) → ปรับมุมเอง → ดัดภาพให้ตรง + ฟิลเตอร์ → รูป JPG / PDF
   ทุกอย่างทำในเครื่อง ไม่อัปโหลด ไม่ใช้ฐานข้อมูล */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

const S = { pages: [], cur: -1, from: 'scr-cam', auto: false, filter: ls('ds.filter', 'auto'), pdf: ls('ds.pdf', 'a4'), saved: true };
let CV = null;
const MAX_SRC = 3200, MAX_OUT = 2400;

/* ───────── ทั่วไป ───────── */
let toastT = 0;
function toast(t, ms = 2400) { const d = $('toast'); d.textContent = t; d.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { d.hidden = true; }, ms); }
function show(id) {
  document.querySelectorAll('.scr').forEach((s) => s.classList.toggle('on', s.id === id));
  if (id === 'scr-cam') startCam(); else stopCam();
  if (id === 'scr-pages') renderPages();
}
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; };
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const toBlob = (cv, type = 'image/jpeg', q = 0.88) => new Promise((r) => cv.toBlob(r, type, q));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ───────── โหลด OpenCV (มีสำรอง 2 แหล่ง) ───────── */
function loadCV() {
  const urls = ['https://docs.opencv.org/4.10.0/opencv.js', 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js'];
  return new Promise((res) => {
    let i = 0;
    const next = () => {
      if (i >= urls.length) { res(null); return; }
      const s = document.createElement('script'); s.src = urls[i++]; s.async = true;
      s.onerror = next;
      s.onload = () => { const t0 = Date.now(); const poll = () => { const c = window.cv; if (c && c.Mat && c.imread) res({ cv: c }); /* ห่อไว้: ตัว cv เป็น thenable ถ้า resolve ตรง ๆ จะวนไม่จบ */ else if (Date.now() - t0 > 45000) next(); else setTimeout(poll, 100); }; poll(); };
      document.head.append(s);
    };
    next();
  });
}

/* ───────── จับกรอบกระดาษ ───────── */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const qDist = (a, b) => Math.max(...a.map((p, i) => dist(p, b[i])));
const lerpQ = (a, b, t) => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * t, y: p.y + (b[i].y - p.y) * t }));
const polyArea = (q) => Math.abs(q.reduce((s, p, i) => { const n = q[(i + 1) % q.length]; return s + p.x * n.y - n.x * p.y; }, 0)) / 2;
const FULL = () => [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
function orderQuad(pts) {   // เรียงเป็น บนซ้าย → บนขวา → ล่างขวา → ล่างซ้าย
  const cx = pts.reduce((s, p) => s + p.x, 0) / 4, cy = pts.reduce((s, p) => s + p.y, 0) / 4;
  const byAng = [...pts].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  let k = 0; byAng.forEach((p, i) => { if (p.x + p.y < byAng[k].x + byAng[k].y) k = i; });
  return [0, 1, 2, 3].map((i) => byAng[(k + i) % 4]);
}
function quadOK(q, W, H) {
  if (polyArea(q) < 0.1 * W * H) return false;
  const m = Math.min(W, H);
  for (let i = 0; i < 4; i++) {
    const a = q[(i + 3) % 4], b = q[i], c = q[(i + 1) % 4];
    if (dist(b, c) < 0.12 * m) return false;
    const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y };
    const ang = Math.acos(clamp((v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1), -1, 1)) * 180 / Math.PI;
    if (ang < 45 || ang > 135) return false;
  }
  return true;
}
function median(data) { const h = new Uint32Array(256); for (let i = 0; i < data.length; i++) h[data[i]]++; let c = 0; for (let v = 0; v < 256; v++) { c += h[v]; if (c >= data.length / 2) return v; } return 128; }

function support(sup, W, q) {   // สัดส่วนของแต่ละด้านที่ทับเส้นขอบจริงในภาพ
  const d = sup.data, r = [];
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4]; let hit = 0; const N = 40;
    for (let k = 1; k < N; k++) { const x = Math.round(a.x + (b.x - a.x) * k / N), y = Math.round(a.y + (b.y - a.y) * k / N); if (d[y * W + x]) hit++; }
    r.push(hit / (N - 1));
  }
  return r;
}
function collect(cv, bin, W, H, cand, sup) {
  const cs = new cv.MatVector(), hier = new cv.Mat(), A = W * H;
  cv.findContours(bin, cs, hier, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
  for (let i = 0; i < cs.size(); i++) {
    const c = cs.get(i), area = cv.contourArea(c);
    if (area < 0.1 * A || area > 0.985 * A) { c.delete(); continue; }
    const hull = new cv.Mat(); cv.convexHull(c, hull, false, true);
    const peri = cv.arcLength(hull, true); let q = null;
    for (const e of [0.015, 0.02, 0.03, 0.045, 0.06]) {
      const ap = new cv.Mat(); cv.approxPolyDP(hull, ap, e * peri, true);
      if (ap.rows === 4) { const d = ap.data32S; q = [0, 1, 2, 3].map((j) => ({ x: d[j * 2], y: d[j * 2 + 1] })); }
      ap.delete(); if (q) break;
    }
    hull.delete(); c.delete();
    if (!q) continue;
    q = orderQuad(q);
    if (!quadOK(q, W, H)) continue;
    const mx = W * 0.015, my = H * 0.015;
    const edge = q.filter((p) => p.x < mx || p.y < my || p.x > W - mx || p.y > H - my).length;   // มุมติดขอบภาพ = น่าจะเป็นขอบภาพ ไม่ใช่กระดาษ
    if (edge >= 3) continue;
    const sp = support(sup, W, q), avg = sp.reduce((a, b) => a + b, 0) / 4;
    if (Math.min(...sp) < 0.3 || avg < 0.6) continue;     // ด้านที่ลากข้ามที่ว่าง (เช่น มือบังมุม) = ไม่ใช่ขอบกระดาษจริง
    cand.push({ q, score: polyArea(q) * (1 - 0.18 * edge) * (0.5 + 0.5 * avg) });
  }
  cs.delete(); hier.delete();
}
/* วิธีที่ 2: หาเส้นตรง (Hough) แล้วประกอบเป็นกรอบ — ใช้ได้แม้ขอบกระดาษจาง/ขาดเป็นช่วง ๆ (กระดาษขาวบนพื้นขาว กระดาษยับ) */
function lineCands(cv, edges, sup, W, H, cand) {
  const m = Math.min(W, H), segs = new cv.Mat();
  cv.HoughLinesP(edges, segs, 1, Math.PI / 180, 25, m * 0.12, m * 0.06);
  const d = segs.data32S, L = [];
  for (let i = 0; i < segs.rows; i++) {
    const x1 = d[i * 4], y1 = d[i * 4 + 1], x2 = d[i * 4 + 2], y2 = d[i * 4 + 3], len = Math.hypot(x2 - x1, y2 - y1);
    let a = Math.atan2(y2 - y1, x2 - x1); if (a < 0) a += Math.PI; if (a >= Math.PI) a -= Math.PI;
    const nx = -Math.sin(a), ny = Math.cos(a), rho = ((x1 + x2) / 2) * nx + ((y1 + y2) / 2) * ny;
    // รวมเส้นที่ทิศใกล้กันและอยู่แนวเดียวกัน (ขอบเดียวกันที่ขาดเป็นท่อน ๆ)
    const hit = L.find((l) => { let da = Math.abs(l.a - a); da = Math.min(da, Math.PI - da); return da < 0.09 && Math.abs(l.nx * ((x1 + x2) / 2) + l.ny * ((y1 + y2) / 2) - l.rho) < m * 0.025; });
    if (hit) { const w = hit.len + len; hit.px = (hit.px * hit.len + (x1 + x2) / 2 * len) / w; hit.py = (hit.py * hit.len + (y1 + y2) / 2 * len) / w; hit.len = w; }
    else L.push({ a, nx, ny, rho, len, px: (x1 + x2) / 2, py: (y1 + y2) / 2 });
  }
  segs.delete();
  const hz = [], vt = [];
  L.sort((p, q) => q.len - p.len).slice(0, 16).forEach((l) => ((l.a < Math.PI / 4 || l.a > 3 * Math.PI / 4) ? hz : vt).push(l));
  const X = (p, q) => {   // จุดตัดของสองเส้น (จุด + ทิศ)
    const dx1 = Math.cos(p.a), dy1 = Math.sin(p.a), dx2 = Math.cos(q.a), dy2 = Math.sin(q.a), den = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(den) < 1e-6) return null; const t = ((q.px - p.px) * dy2 - (q.py - p.py) * dx2) / den;
    return { x: p.px + t * dx1, y: p.py + t * dy1 };
  };
  const hs = hz.slice(0, 7), vs = vt.slice(0, 7);
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) for (let k = 0; k < vs.length; k++) for (let l = k + 1; l < vs.length; l++) {
    const [t, b] = hs[i].py < hs[j].py ? [hs[i], hs[j]] : [hs[j], hs[i]], [lf, rt] = vs[k].px < vs[l].px ? [vs[k], vs[l]] : [vs[l], vs[k]];
    const q = [X(t, lf), X(t, rt), X(b, rt), X(b, lf)]; if (q.some((p) => !p)) continue;
    if (q.some((p) => p.x < -W * 0.02 || p.y < -H * 0.02 || p.x > W * 1.02 || p.y > H * 1.02)) continue;
    q.forEach((p) => { p.x = clamp(p.x, 0, W - 1); p.y = clamp(p.y, 0, H - 1); });
    if (!quadOK(q, W, H)) continue;
    const sp = support(sup, W, q), avg = sp.reduce((a2, b2) => a2 + b2, 0) / 4;
    if (Math.min(...sp) < 0.25 || avg < 0.5) continue;
    cand.push({ q, score: polyArea(q) * (0.3 + 0.7 * avg) * 0.97 });
  }
}
/** หากรอบกระดาษในภาพ (canvas ขนาดเล็ก) → มุม 4 จุดแบบ 0..1 หรือ null */
function detect(canvas) {
  if (!CV) return null;
  const cv = CV, mats = [], M = (m) => { mats.push(m); return m; };
  try {
    const src = M(cv.imread(canvas)), W = src.cols, H = src.rows;
    const gray = M(new cv.Mat()); cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    const k = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(9, 9)));
    cv.morphologyEx(gray, gray, cv.MORPH_CLOSE, k);            // ลบตัวหนังสือบนกระดาษ ให้เหลือแต่ขอบ
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    const med = median(gray.data), cand = [];
    const edges = M(new cv.Mat()), k3 = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(3, 3)));
    const sup = M(new cv.Mat()), k5 = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(5, 5)));
    cv.Canny(gray, sup, 8, 24); cv.dilate(sup, sup, k5);   // แผนที่ขอบแบบไว (ขอบจาง ๆ ก็นับ) ใช้ตรวจว่าด้านของกรอบทับขอบจริง
    for (const [lo, hi] of [[Math.max(8, 0.66 * med), Math.min(255, 1.33 * med)], [25, 75], [50, 150]]) {
      cv.Canny(gray, edges, lo * 0.5, hi * 0.6); cv.dilate(edges, edges, k3); collect(cv, edges, W, H, cand, sup);
    }
    const th = M(new cv.Mat()); cv.threshold(gray, th, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU); collect(cv, th, W, H, cand, sup);
    const le = M(new cv.Mat()); cv.Canny(gray, le, 10, 30); lineCands(cv, le, sup, W, H, cand);
    if (!cand.length) return null;
    cand.sort((a, b) => b.score - a.score);
    return cand[0].q.map((p) => ({ x: p.x / W, y: p.y / H }));
  } catch (e) { console.warn('detect', e); return null; }
  finally { mats.forEach((m) => m.delete()); }
}
function detectOn(src, maxSide) {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height)), c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return detect(c);
}

/* ───────── กล้อง + ตัวกันสั่น ───────── */
const video = $('video'), ov = $('overlay'), small = document.createElement('canvas');
const sctx = small.getContext('2d', { willReadFrequently: true });
let stream = null, loopOn = false, lastDet = 0, capturing = false, lastCap = 0;
const NEED = 10;                         // จำนวนเฟรมนิ่งติดกัน (~1 วินาที) ก่อนถือว่า "พร้อม"
const TR = { q: null, cand: null, stable: 0, miss: 0, disp: null, block: null };
function track(q) {
  if (q) {
    TR.miss = 0;
    if (!TR.q) { if (TR.cand && qDist(q, TR.cand) < 0.06) { TR.q = q; TR.cand = null; } else TR.cand = q; TR.stable = 0; return; }
    const d = qDist(q, TR.q);
    if (d < 0.035) { TR.q = lerpQ(TR.q, q, 0.3); TR.stable++; }
    else if (d < 0.1) { TR.q = lerpQ(TR.q, q, 0.55); TR.stable = Math.max(0, TR.stable - 3); }
    else if (TR.cand && qDist(q, TR.cand) < 0.06) { TR.q = q; TR.cand = null; TR.stable = 0; }   // กรอบใหม่จริง (เห็นซ้ำ 2 ครั้ง)
    else { TR.cand = q; TR.stable = Math.max(0, TR.stable - 2); }                              // เฟรมหลุด ไม่เชื่อทันที
  } else {
    TR.miss++; TR.stable = Math.max(0, TR.stable - 1);
    if (TR.miss > 8) { TR.q = null; TR.cand = null; TR.stable = 0; TR.block = null; }
  }
  if (TR.block && TR.q && qDist(TR.q, TR.block) > 0.15) TR.block = null;   // เลื่อนไปแผ่นใหม่แล้ว
}
function vidRect() {
  const cw = ov.clientWidth, ch = ov.clientHeight, vw = video.videoWidth || 1, vh = video.videoHeight || 1, s = Math.min(cw / vw, ch / vh);
  return { x: (cw - vw * s) / 2, y: (ch - vh * s) / 2, w: vw * s, h: vh * s };
}
function drawOverlay() {
  const dpr = devicePixelRatio || 1, cw = ov.clientWidth, ch = ov.clientHeight;
  if (ov.width !== Math.round(cw * dpr) || ov.height !== Math.round(ch * dpr)) { ov.width = Math.round(cw * dpr); ov.height = Math.round(ch * dpr); }
  const g = ov.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cw, ch);
  if (TR.q) TR.disp = TR.disp ? lerpQ(TR.disp, TR.q, 0.35) : TR.q.map((p) => ({ ...p }));
  else TR.disp = null;
  if (!TR.disp) return;
  const r = vidRect(), P = TR.disp.map((p) => ({ x: r.x + p.x * r.w, y: r.y + p.y * r.h }));
  const ready = TR.stable >= NEED, col = ready ? '#2EE59D' : '#FFD45C';
  g.beginPath(); g.rect(0, 0, cw, ch); P.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
  g.fillStyle = 'rgba(10,8,30,.42)'; g.fill('evenodd');
  g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath();
  g.fillStyle = ready ? 'rgba(46,229,157,.16)' : 'rgba(255,212,92,.10)'; g.fill();
  g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 12; g.stroke(); g.shadowBlur = 0;
  P.forEach((p) => { g.beginPath(); g.arc(p.x, p.y, 8, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = col; g.stroke(); });
}
let msgLast = '';
function say(t, cls = '') { const m = $('camMsg'); if (t !== msgLast) { m.textContent = t; msgLast = t; } m.className = 'cam-msg' + (cls ? ' ' + cls : ''); }
function uiTick() {
  const sh = $('shutter'), prog = $('shProg');
  const ready = TR.q && TR.stable >= NEED;
  sh.classList.toggle('ready', !!ready);
  prog.style.strokeDasharray = `${S.auto && TR.q && !TR.block ? Math.min(100, (TR.stable / (NEED + 3)) * 100) : 0} 100`;
  if (!CV) say('⏳ กำลังโหลดตัวจับกรอบ…');
  else if (!TR.q) say('📄 หันกล้องให้เห็นกระดาษครบ 4 มุม');
  else if (!ready) say('✋ ถือนิ่ง ๆ แป๊บนึง…', 'warn');
  else say(S.auto ? '📸 กำลังถ่าย…' : '👍 พอดีแล้ว กดถ่ายได้เลย', 'ok');
}
function loop(t) {
  if (!loopOn) return;
  requestAnimationFrame(loop);
  if (video.readyState >= 2 && video.videoWidth && CV && !capturing && t - lastDet > 100) {
    lastDet = t;
    const vw = video.videoWidth, vh = video.videoHeight, k = 360 / Math.max(vw, vh);
    small.width = Math.round(vw * k); small.height = Math.round(vh * k);
    sctx.drawImage(video, 0, 0, small.width, small.height);
    track(detect(small));
    if (S.auto && TR.q && !TR.block && TR.stable >= NEED + 3 && performance.now() - lastCap > 1800) capture(true);
  }
  drawOverlay(); uiTick();
}
async function startCam() {
  if (stream) { loopOn = true; requestAnimationFrame(loop); return; }
  if (!navigator.mediaDevices?.getUserMedia) { camOff('เบราว์เซอร์นี้เปิดกล้องไม่ได้', 'ลองเปิดด้วย Chrome หรือ Safari หรือเลือกรูปเอกสารจากเครื่องแทน'); return; }
  say('กำลังเปิดกล้อง…');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
    if (!$('scr-cam').classList.contains('on')) { stopCam(); return; }
    video.srcObject = stream; await video.play().catch(() => {});
    $('camOff').hidden = true;
    const tr = stream.getVideoTracks()[0], caps = tr.getCapabilities?.() || {};
    $('torchBtn').hidden = !caps.torch; $('torchBtn').setAttribute('aria-pressed', 'false');
    loopOn = true; requestAnimationFrame(loop);
  } catch (e) {
    stream = null;
    if (e.name === 'NotAllowedError') camOff('ยังไม่ได้อนุญาตให้ใช้กล้อง', 'กดรูปแม่กุญแจ/ตั้งค่าเว็บไซต์ในแถบที่อยู่ แล้วอนุญาต "กล้อง" — หรือเลือกรูปเอกสารจากเครื่องแทน');
    else if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') camOff('ไม่พบกล้องในเครื่องนี้', 'เลือกรูปเอกสารจากเครื่องแทนได้เลย');
    else camOff('เปิดกล้องไม่ได้', 'ปิดแอปอื่นที่ใช้กล้องอยู่ แล้วลองใหม่ — หรือเลือกรูปจากเครื่องแทน');
  }
}
function stopCam() { TR.block = null; loopOn = false; if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; } TR.q = TR.disp = TR.cand = null; TR.stable = 0; }
function camOff(t, p) { $('camOffT').textContent = t; $('camOffP').textContent = p; $('camOff').hidden = false; say(''); $('camMsg').className = 'cam-msg'; }

async function capture(auto = false) {
  if (capturing) return;
  if (video.readyState < 2 || video.videoWidth < 64) { toast('กล้องยังไม่พร้อม รอสักครู่ หรือเลือกรูปจากเครื่องแทน'); return; }
  capturing = true; lastCap = performance.now();
  const fl = $('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
  try { navigator.vibrate?.(30); } catch {}
  const vw = video.videoWidth, vh = video.videoHeight, k = Math.min(1, MAX_SRC / Math.max(vw, vh));
  let c = document.createElement('canvas'); c.width = Math.round(vw * k); c.height = Math.round(vh * k);
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  let q = TR.q ? TR.q.map((p) => ({ ...p })) : null;
  const r = CV ? detectOn(c, 900) : null;            // ภาพนิ่งความละเอียดสูงกว่า → มุมแม่นขึ้น
  if (r && (!q || qDist(r, q) < 0.08)) q = r;
  const hi = await photo(q);                         // มือถือที่รองรับ: ใช้ภาพถ่ายเต็มความละเอียดเซนเซอร์
  if (hi) { c = hi.c; q = hi.q; }
  const page = addPage(c, q); page.isNew = true;
  TR.stable = 0; capturing = false;
  openEdit(S.pages.indexOf(page), 'scr-cam');      // ถ่ายแล้วไปหน้าจับมุมทันที เหมือนเครื่องสแกน
}

/* ภาพถ่ายความละเอียดสูง (Chrome Android) — ถ้าสัดส่วนภาพต่างจากวิดีโอ ต้องจับกรอบบนภาพถ่ายใหม่ได้ ไม่งั้นใช้เฟรมวิดีโอ */
async function photo(q) {
  try {
    const tr = stream?.getVideoTracks()[0]; if (!tr || !('ImageCapture' in window)) return null;
    const blob = await Promise.race([new ImageCapture(tr).takePhoto(), wait(2500).then(() => null)]); if (!blob) return null;
    const bmp = await createImageBitmap(blob), k = Math.min(1, MAX_SRC / Math.max(bmp.width, bmp.height));
    if (Math.max(bmp.width, bmp.height) * k <= Math.max(video.videoWidth, video.videoHeight) * 1.1) return null;   // ไม่ได้ละเอียดกว่า
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    const sameAspect = Math.abs(c.width / c.height - video.videoWidth / video.videoHeight) < 0.02;
    const r = CV ? detectOn(c, 900) : null;
    if (r && (!q || !sameAspect || qDist(r, q) < 0.1)) return { c, q: r };
    if (sameAspect) return { c, q };
    return null;
  } catch { return null; }
}

/* ───────── หน้าเอกสาร ───────── */
let pid = 0;
function addPage(src, quad) {
  const p = { id: ++pid, src, quad: quad || FULL(), found: !!quad, filter: S.filter, out: null, outKey: '', url: '' };
  S.pages.push(p); S.saved = false;
  process(p).then(updateThumb);
  updateThumb();
  return p;
}
function updateThumb() {
  const n = S.pages.length, last = S.pages[n - 1];
  $('toPages').disabled = !n;
  $('lastThumb').querySelector('span').textContent = n;
  $('lastThumb').style.backgroundImage = last && last.url ? `url("${last.url}")` : '';
}
async function loadFiles(files) {
  const list = [...files].filter((f) => f.type.startsWith('image/'));
  if (!list.length) { toast('เลือกได้เฉพาะไฟล์รูปภาพ'); return; }
  toast(`กำลังเปิดรูป ${list.length} รูป…`, 6000);
  let firstIdx = S.pages.length;
  for (const f of list) {
    try {
      const url = URL.createObjectURL(f), img = new Image(); img.decoding = 'async';
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      const k = Math.min(1, MAX_SRC / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      addPage(c, CV ? detectOn(c, 900) : null).isNew = true;
    } catch { toast('เปิดรูป ' + f.name + ' ไม่ได้'); }
  }
  $('fileIn').value = ''; $('toast').hidden = true;
  if (S.pages.length > firstIdx) openEdit(firstIdx, $('scr-pages').classList.contains('on') ? 'scr-pages' : 'scr-cam');
}

/* ───────── ดัดภาพ + ฟิลเตอร์ ───────── */
const keyOf = (p) => JSON.stringify([p.src.width, p.src.height, p.rv || 0, p.quad.map((q) => [q.x.toFixed(4), q.y.toFixed(4)]), p.filter]);
function outSize(p) {
  const W = p.src.width, H = p.src.height, P = p.quad.map((q) => ({ x: q.x * W, y: q.y * H }));
  let w = Math.max(dist(P[0], P[1]), dist(P[3], P[2])), h = Math.max(dist(P[0], P[3]), dist(P[1], P[2]));
  const k = Math.min(1, MAX_OUT / Math.max(w, h)); return { P, w: Math.max(8, Math.round(w * k)), h: Math.max(8, Math.round(h * k)) };
}
function whiten(cv, ch) {        // ลบเงา/พื้นหลังไม่เรียบ: หารด้วยพื้นหลังที่ประมาณได้
  const sm = new cv.Mat(), bg = new cv.Mat(), out = new cv.Mat(), k = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(7, 7));
  cv.resize(ch, sm, new cv.Size(Math.max(8, Math.round(ch.cols / 4)), Math.max(8, Math.round(ch.rows / 4))), 0, 0, cv.INTER_AREA);
  cv.dilate(sm, sm, k); cv.medianBlur(sm, sm, 21);
  cv.resize(sm, bg, new cv.Size(ch.cols, ch.rows), 0, 0, cv.INTER_LINEAR);
  cv.divide(ch, bg, out, 255);
  sm.delete(); bg.delete(); k.delete();
  return out;
}
function processCV(p, o) {
  const cv = CV, mats = [], M = (m) => { mats.push(m); return m; };
  try {
    const src = M(cv.imread(p.src));
    const sp = M(cv.matFromArray(4, 1, cv.CV_32FC2, o.P.flatMap((q) => [q.x, q.y])));
    const mx = o.w * 0.008, my = o.h * 0.008;   // ตัดขอบเข้ามานิดนึง ไม่ให้ติดเส้นขอบ/เงาโต๊ะ
    const dp = M(cv.matFromArray(4, 1, cv.CV_32FC2, [-mx, -my, o.w + mx, -my, o.w + mx, o.h + my, -mx, o.h + my]));
    const T = M(cv.getPerspectiveTransform(sp, dp)), dst = M(new cv.Mat());
    cv.warpPerspective(src, dst, T, new cv.Size(o.w, o.h), cv.INTER_LINEAR, cv.BORDER_REPLICATE);
    let res = dst;
    if (p.filter === 'auto') {
      const rgb = M(new cv.Mat()); cv.cvtColor(dst, rgb, cv.COLOR_RGBA2RGB);
      const planes = M(new cv.MatVector()); cv.split(rgb, planes);
      const outs = M(new cv.MatVector());
      for (let i = 0; i < 3; i++) { const ch = planes.get(i), w = whiten(cv, ch); w.convertTo(w, -1, 1.12, -22); outs.push_back(w); ch.delete(); w.delete(); }
      res = M(new cv.Mat()); cv.merge(outs, res);
    } else if (p.filter === 'gray' || p.filter === 'bw') {
      const g = M(new cv.Mat()); cv.cvtColor(dst, g, cv.COLOR_RGBA2GRAY);
      const w = M(whiten(cv, g));
      if (p.filter === 'gray') { w.convertTo(w, -1, 1.15, -25); res = w; }
      else { res = M(new cv.Mat()); cv.adaptiveThreshold(w, res, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 31, 14); }
    }
    const c = document.createElement('canvas'); cv.imshow(c, res); return c;
  } finally { mats.forEach((m) => m.delete()); }
}
/* สำรองเมื่อโหลด OpenCV ไม่ได้: ดัดภาพด้วย homography ใน JS + ฟิลเตอร์อย่างง่าย */
function homography(P, w, h) {       // จากพิกัดผลลัพธ์ → พิกัดภาพต้นฉบับ
  const D = [[0, 0], [w, 0], [w, h], [0, h]], A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = D[i], { x: u, y: v } = P[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  for (let c = 0; c < 8; c++) { let m = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r; [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
  return b.map((v, i) => v / A[i][i]);
}
function processJS(p, o) {
  const W = p.src.width, H = p.src.height, sd = p.src.getContext('2d').getImageData(0, 0, W, H).data;
  const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; const g = c.getContext('2d'), img = g.createImageData(o.w, o.h), d = img.data;
  const [a, b2, c2, d2, e, f, g2, h2] = homography(o.P, o.w, o.h);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const z = g2 * x + h2 * y + 1, u = clamp(Math.round((a * x + b2 * y + c2) / z), 0, W - 1), v = clamp(Math.round((d2 * x + e * y + f) / z), 0, H - 1);
    const si = (v * W + u) * 4, di = (y * o.w + x) * 4;
    let R = sd[si], G = sd[si + 1], B = sd[si + 2];
    if (p.filter !== 'none') { const L = 0.299 * R + 0.587 * G + 0.114 * B; if (p.filter === 'bw') R = G = B = L > 150 ? 255 : 0; else if (p.filter === 'gray') R = G = B = clamp((L - 30) * 1.3, 0, 255); else { R = clamp((R - 25) * 1.2, 0, 255); G = clamp((G - 25) * 1.2, 0, 255); B = clamp((B - 25) * 1.2, 0, 255); } }
    d[di] = R; d[di + 1] = G; d[di + 2] = B; d[di + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}
async function process(p) {
  const key = keyOf(p); if (p.out && p.outKey === key) return p;
  await wait(0);
  const o = outSize(p);
  let c; try { c = CV ? processCV(p, o) : processJS(p, o); } catch (e) { console.warn(e); c = processJS(p, o); }
  p.out = c; p.outKey = key;
  const blob = await toBlob(c, 'image/jpeg', 0.9);
  if (p.url) URL.revokeObjectURL(p.url);
  p.url = URL.createObjectURL(blob); p.blob = blob;
  return p;
}

/* ───────── หน้าปรับกรอบ ───────── */
const stage = $('stage'), ecv = $('editCv'), hds = [...document.querySelectorAll('.hd')];
let view = 'crop', fit = { s: 1, x: 0, y: 0 };
const curP = () => S.pages[S.cur];
function openEdit(i, from) {
  S.cur = i; S.from = from || 'scr-pages';
  const p = curP(); if (!p) return;
  show('scr-edit');
  const left = S.pages.filter((x) => x.isNew).length;
  $('editTitle').textContent = p.isNew ? `จับมุมกระดาษ · หน้า ${i + 1}` : `หน้า ${i + 1} จาก ${S.pages.length}`;
  setView('crop');
  $('editSub').textContent = p.found ? 'ลากจุดสีขาวที่มุมให้ตรงขอบกระดาษ' : 'หามุมไม่เจอ — ลากจุดสีขาวไปวางที่มุมกระดาษเอง';
  $('editDone').textContent = p.isNew && left > 1 ? `✓ ใช้หน้านี้ (เหลือ ${left - 1})` : '✓ ใช้หน้านี้';
  $('editBack').setAttribute('aria-label', p.isNew ? 'ถ่ายใหม่' : 'ย้อนกลับ');
  $('editBack').textContent = p.isNew ? '↺' : '‹'; $('editBack').title = p.isNew ? 'ทิ้งภาพนี้ ถ่ายใหม่' : 'ย้อนกลับ';
  syncChips(); layoutEdit();
}
function syncChips() { const f = curP()?.filter; document.querySelectorAll('.chips [data-f]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.f === f))); }
function layoutEdit() {
  const p = curP(); if (!p) return;
  const sw = stage.clientWidth, sh = stage.clientHeight, W = p.src.width, H = p.src.height;
  const s = Math.min((sw - 48) / W, (sh - 48) / H), dpr = devicePixelRatio || 1;
  fit = { s, x: (sw - W * s) / 2, y: (sh - H * s) / 2 };
  ecv.style.left = fit.x + 'px'; ecv.style.top = fit.y + 'px'; ecv.style.width = W * s + 'px'; ecv.style.height = H * s + 'px';
  ecv.width = Math.round(W * s * dpr); ecv.height = Math.round(H * s * dpr);
  const g = ecv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p.src, 0, 0, ecv.width, ecv.height);
  drawQuad();
}
const toScr = (q) => ({ x: fit.x + q.x * curP().src.width * fit.s, y: fit.y + q.y * curP().src.height * fit.s });
function drawQuad() {
  const p = curP(); if (!p) return;
  const P = p.quad.map(toScr);
  $('quadPoly').setAttribute('points', P.map((q) => `${q.x},${q.y}`).join(' '));
  hds.forEach((h, i) => { h.style.left = P[i].x + 'px'; h.style.top = P[i].y + 'px'; h.setAttribute('aria-valuetext', `${Math.round(p.quad[i].x * 100)}%, ${Math.round(p.quad[i].y * 100)}%`); });
}
function loupe(i, show) {
  const L = $('loupe'); if (!show) { L.hidden = true; return; }
  const p = curP(), q = p.quad[i], P = toScr(q), g = L.getContext('2d'), Z = 3, R = L.width / 2;
  const sx = q.x * p.src.width, sy = q.y * p.src.height, span = 110 / (Z * fit.s);
  g.fillStyle = '#000'; g.fillRect(0, 0, L.width, L.height);
  g.drawImage(p.src, sx - span / 2, sy - span / 2, span, span, 0, 0, L.width, L.height);
  g.strokeStyle = '#FFD45C'; g.lineWidth = 3; g.beginPath(); g.moveTo(R, R - 26); g.lineTo(R, R + 26); g.moveTo(R - 26, R); g.lineTo(R + 26, R); g.stroke();
  L.hidden = false;
  const up = P.y > 150; L.style.left = clamp(P.x - 55, 6, stage.clientWidth - 116) + 'px'; L.style.top = (up ? P.y - 160 : P.y + 50) + 'px';
}
let drag = null;
hds.forEach((h) => {
  h.addEventListener('pointerdown', (e) => { e.preventDefault(); h.setPointerCapture(e.pointerId); drag = { i: +h.dataset.c, h }; h.classList.add('drag'); loupe(drag.i, true); });
  h.addEventListener('pointermove', (e) => {
    if (!drag || drag.h !== h) return;
    const r = stage.getBoundingClientRect(), p = curP();
    p.quad[drag.i] = { x: clamp((e.clientX - r.left - fit.x) / (p.src.width * fit.s), 0, 1), y: clamp((e.clientY - r.top - fit.y) / (p.src.height * fit.s), 0, 1) };
    drawQuad(); loupe(drag.i, true);
  });
  const end = () => { if (!drag) return; h.classList.remove('drag'); drag = null; loupe(0, false); curP().found = true; };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  h.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    e.preventDefault(); const p = curP(), i = +h.dataset.c, st = e.shiftKey ? 0.02 : 0.004;
    p.quad[i] = { x: clamp(p.quad[i].x + d[0] * st, 0, 1), y: clamp(p.quad[i].y + d[1] * st, 0, 1) }; drawQuad();
  });
});
async function setView(v) {
  view = v;
  document.querySelectorAll('#scr-edit .seg [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  stage.classList.toggle('view-result', v === 'result');
  const img = $('resultImg');
  if (v === 'result') {
    const p = curP(); $('busy').hidden = false;
    await process(p); $('busy').hidden = true;
    if (view !== 'result' || curP() !== p) return;
    img.src = p.url; img.hidden = false;
  } else img.hidden = true;
}
function rotate(dir) {      // หมุนภาพต้นฉบับ + มุมกรอบไปด้วย (dir 1 = ขวา)
  const p = curP(), s = p.src, c = document.createElement('canvas'); c.width = s.height; c.height = s.width;
  const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(s, -s.width / 2, -s.height / 2);
  p.src = c; p.rv = (p.rv || 0) + 1;
  const q = p.quad.map((v) => (dir > 0 ? { x: 1 - v.y, y: v.x } : { x: v.y, y: 1 - v.x }));
  p.quad = orderQuad(q);
  layoutEdit(); if (view === 'result') setView('result');
}

/* ───────── รายการหน้า ───────── */
function renderPages() {
  const g = $('pgGrid'), n = S.pages.length;
  $('pgCount').textContent = n;
  if (!$('fname').value) $('fname').value = 'สแกน_' + stamp();
  g.innerHTML = n ? S.pages.map((p, i) => `<div class="pg">
      <button type="button" class="pg-img" data-edit="${i}" aria-label="แก้ไขหน้า ${i + 1}">${p.url && p.outKey === keyOf(p) ? `<img src="${p.url}" alt="หน้า ${i + 1}">` : '<span class="muted">⏳</span>'}</button>
      <span class="pg-no">${i + 1}</span>
      <div class="pg-acts"><button type="button" data-mv="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="เลื่อนหน้า ${i + 1} ไปก่อน">◀</button><button type="button" data-edit="${i}" aria-label="ปรับกรอบหน้า ${i + 1}">✂️</button><button type="button" data-mv="${i}" data-d="1" ${i < n - 1 ? '' : 'disabled'} aria-label="เลื่อนหน้า ${i + 1} ไปหลัง">▶</button><button type="button" data-del="${i}" aria-label="ลบหน้า ${i + 1}">🗑</button></div>
    </div>`).join('') : '<p class="empty">ยังไม่มีหน้าที่สแกน — กด “สแกนหน้าต่อไป” เพื่อเริ่ม</p>';
  ['savePdf', 'saveJpg', 'shareBtn'].forEach((id) => { $(id).disabled = !n; });
  S.pages.forEach((p) => { if (p.outKey !== keyOf(p)) process(p).then(() => { if ($('scr-pages').classList.contains('on')) renderPages(); }); });
}
async function allReady() { for (const p of S.pages) await process(p); }
const safeName = () => ($('fname').value.trim() || 'สแกน_' + stamp()).replace(/[\\/:*?"<>|]+/g, '-');

/* PDF แบบเล็กที่สุด: ฝังภาพ JPEG ทีละหน้า (ไม่ต้องโหลดไลบรารี) */
async function buildPDF() {
  await allReady();
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (id, ...body) => { offs[id] = len; put(`${id} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
  const n = S.pages.length;
  put('%PDF-1.4\n%âãÏÓ\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${S.pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] /Count ${n} >>`);
  for (let i = 0; i < n; i++) {
    const p = S.pages[i], bytes = new Uint8Array(await p.blob.arrayBuffer()), w = p.out.width, h = p.out.height;
    let PW, PH;
    if (S.pdf === 'a4') { const land = w > h; PW = land ? 841.89 : 595.28; PH = land ? 595.28 : 841.89; }
    else { const k = 595.28 / Math.min(w, h); PW = w * k; PH = h * k; }
    const s = Math.min(PW / w, PH / h), dw = w * s, dh = h * s, x = (PW - dw) / 2, y = (PH - dh) / 2;
    const cs = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${i} Do Q`;
    obj(3 + 3 * i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW.toFixed(2)} ${PH.toFixed(2)}] /Resources << /XObject << /Im${i} ${5 + 3 * i} 0 R >> >> /Contents ${4 + 3 * i} 0 R >>`);
    obj(4 + 3 * i, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
    obj(5 + 3 * i, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`, bytes, '\nendstream');
  }
  const total = 3 + 3 * n, xref = len;
  put(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let id = 1; id < total; id++) put(String(offs[id]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function busyBtn(btn, fn) { const t = btn.textContent; btn.disabled = true; btn.textContent = '⏳ กำลังเตรียมไฟล์…'; try { await fn(); } catch (e) { console.error(e); toast('ทำไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง'); } finally { btn.textContent = t; btn.disabled = !S.pages.length; } }

/* ───────── ปุ่มต่าง ๆ ───────── */
$('shutter').onclick = () => capture(false);
$('fileIn').onchange = (e) => loadFiles(e.target.files);
$('retryCam').onclick = () => { stopCam(); startCam(); };
$('toPages').onclick = () => show('scr-pages');
if ($('autoBtn')) $('autoBtn').onclick = () => { S.auto = !S.auto; lsSet('ds.auto', S.auto ? '1' : '0'); $('autoBtn').setAttribute('aria-pressed', String(S.auto)); toast(S.auto ? '⚡ ถ่ายอัตโนมัติเมื่อถือนิ่ง ~1 วินาที' : 'ปิดถ่ายอัตโนมัติ — กดปุ่มกลมเพื่อถ่าย'); };
$('torchBtn').onclick = async () => {
  const tr = stream?.getVideoTracks()[0]; if (!tr) return; const on = $('torchBtn').getAttribute('aria-pressed') !== 'true';
  try { await tr.applyConstraints({ advanced: [{ torch: on }] }); $('torchBtn').setAttribute('aria-pressed', String(on)); } catch { toast('เปิดไฟฉายไม่ได้ในเครื่องนี้'); }
};
document.querySelector('#scr-edit .seg').onclick = (e) => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); };
document.querySelector('.chips').onclick = (e) => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  curP().filter = S.filter = b.dataset.f; lsSet('ds.filter', S.filter); syncChips();
  setView('result');
};
$('rotL').onclick = () => rotate(-1);
$('rotR').onclick = () => rotate(1);
$('reDetect').onclick = () => {
  const p = curP(); if (!CV) { toast('ตัวจับกรอบยังโหลดไม่เสร็จ รอสักครู่'); return; }
  const q = detectOn(p.src, 1000);
  if (q) { p.quad = q; p.found = true; toast('🎯 เจอกรอบกระดาษแล้ว'); } else toast('หากรอบไม่เจอ — ลากมุมเองได้เลย');
  setView('crop'); drawQuad();
};
$('fullFrame').onclick = () => { curP().quad = FULL(); setView('crop'); drawQuad(); };
$('delPage').onclick = () => {
  const i = S.cur; if (!confirm(`ลบหน้า ${i + 1}?`)) return;
  const [p] = S.pages.splice(i, 1); if (p?.url) URL.revokeObjectURL(p.url);
  updateThumb(); const next = S.pages.findIndex((x) => x.isNew);
  if (next >= 0) openEdit(next, S.from); else show(S.pages.length ? 'scr-pages' : 'scr-cam');
};
$('editDone').onclick = () => {
  const p = curP(); p.isNew = false; process(p).then(updateThumb);
  const next = S.pages.findIndex((x) => x.isNew);            // นำเข้าหลายรูป: ไปจับมุมรูปถัดไป
  if (next >= 0) openEdit(next, S.from); else { show('scr-pages'); updateThumb(); }
};
$('editBack').onclick = () => {
  const p = curP();
  if (p?.isNew) {                                            // ยังไม่ได้ใช้ → ทิ้งแล้วกลับไปถ่ายใหม่
    S.pages.splice(S.cur, 1); if (p.url) URL.revokeObjectURL(p.url); updateThumb();
    const next = S.pages.findIndex((x) => x.isNew);
    if (next >= 0) { openEdit(next, S.from); return; }
    show(S.from === 'scr-pages' && S.pages.length ? 'scr-pages' : 'scr-cam'); return;
  }
  process(p).then(updateThumb); show(S.from === 'scr-cam' ? 'scr-cam' : 'scr-pages');
};
$('pagesBack').onclick = () => show('scr-cam');
$('scanMore').onclick = () => show('scr-cam');
$('pgGrid').onclick = (e) => {
  const ed = e.target.closest('[data-edit]'), mv = e.target.closest('[data-mv]'), del = e.target.closest('[data-del]');
  if (ed) openEdit(+ed.dataset.edit, 'scr-pages');
  else if (mv) { const i = +mv.dataset.mv, j = i + +mv.dataset.d; [S.pages[i], S.pages[j]] = [S.pages[j], S.pages[i]]; renderPages(); updateThumb(); }
  else if (del) { const i = +del.dataset.del; if (!confirm(`ลบหน้า ${i + 1}?`)) return; const [p] = S.pages.splice(i, 1); if (p?.url) URL.revokeObjectURL(p.url); renderPages(); updateThumb(); }
};
document.querySelectorAll('#pgSize [data-s]').forEach((b) => b.classList.toggle('on', b.dataset.s === S.pdf));
$('pgSize').onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b) return; S.pdf = b.dataset.s; lsSet('ds.pdf', S.pdf); document.querySelectorAll('#pgSize [data-s]').forEach((x) => x.classList.toggle('on', x === b)); };
$('savePdf').onclick = () => busyBtn($('savePdf'), async () => { const b = await buildPDF(); download(b, safeName() + '.pdf'); S.saved = true; toast(`📄 บันทึก PDF ${S.pages.length} หน้าแล้ว`); });
$('saveJpg').onclick = () => busyBtn($('saveJpg'), async () => {
  await allReady(); const n = S.pages.length;
  for (let i = 0; i < n; i++) { download(S.pages[i].blob, n > 1 ? `${safeName()}_${i + 1}.jpg` : `${safeName()}.jpg`); await wait(350); }
  S.saved = true; toast(`🖼 บันทึกรูป ${n} ไฟล์แล้ว`);
});
if (navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'application/pdf' })], 'a.pdf', { type: 'application/pdf' })] })) {
  $('shareBtn').hidden = false;
  $('shareBtn').onclick = () => busyBtn($('shareBtn'), async () => {
    const f = new File([await buildPDF()], safeName() + '.pdf', { type: 'application/pdf' });
    try { await navigator.share({ files: [f], title: safeName() }); S.saved = true; } catch (e) { if (e.name !== 'AbortError') throw e; }
  });
}
addEventListener('resize', () => { if ($('scr-edit').classList.contains('on')) layoutEdit(); });
addEventListener('beforeunload', (e) => { if (S.pages.length && !S.saved) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCam(); else if ($('scr-cam').classList.contains('on')) startCam(); });

/* เริ่ม */
startCam();
$('cvState').textContent = 'กำลังเตรียมตัวจับกรอบ…';
loadCV().then((w) => {
  const c = w && w.cv; CV = c || null;
  $('cvState').textContent = c ? 'จับกรอบอัตโนมัติพร้อมแล้ว' : 'โหลดตัวจับกรอบไม่ได้ — ถ่ายแล้วลากมุมเองได้';
  if (!c) say('โหลดตัวจับกรอบไม่ได้ — กดถ่าย แล้วลากมุมเองได้');
});
window.__ds = { S, detect, detectOn, track, TR, capture, addPage, loadFiles, buildPDF, get CV() { return CV; } };
})();

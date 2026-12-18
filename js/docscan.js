/* Ghost Class · สแกนเอกสาร
   กล้อง → จับกรอบกระดาษสดด้วย AI (DocCornerNet ผ่าน scanic) + ตัวกันสั่น → กดถ่าย → ปรับมุมเอง → ดัดภาพให้ตรง + ฟิลเตอร์ → รูป JPG / PDF
   ทุกอย่างทำในเครื่อง ไม่อัปโหลด ไม่ใช้ฐานข้อมูล */
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

const S = { pages: [], files: [], cur: -1, from: 'scr-cam', auto: false, filter: ls('ds.filter', 'auto'), pdf: ls('ds.pdf', 'a4'), saved: true };

/* ───────── เก็บงานไว้ในเครื่อง (IndexedDB): หน้าที่สแกนค้าง + ไฟล์ที่เก็บไว้ — รีเฟรช/แอปปิดเอง/แบตหมด ก็ไม่หาย ───────── */
const IDB = (() => {
  let dbp = null;
  const open = () => (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('gc-docscan', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('src'); d.createObjectStore('kv'); d.createObjectStore('files', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = async (store, mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error); }); };
  return {
    get: (st, k) => run(st, 'readonly', (s) => s.get(k)), all: (st) => run(st, 'readonly', (s) => s.getAll()),
    put: (st, v, k) => run(st, 'readwrite', (s) => (k === undefined ? s.put(v) : s.put(v, k))), del: (st, k) => run(st, 'readwrite', (s) => s.delete(k)),
  };
})();
let PERSIST = typeof indexedDB !== 'undefined';
const safe = (pr) => Promise.resolve(pr).catch((e) => { console.warn('idb', e); PERSIST = false; });
let metaT = 0;
function saveMeta(now = false) {
  if (!PERSIST) return;
  clearTimeout(metaT);
  const go = () => safe(IDB.put('kv', { pid, name: $('fname').value, pages: S.pages.map((p) => ({ id: p.id, w: p.w, h: p.h, quad: p.quad, found: p.found, filter: p.filter, rv: p.rv || 0 })) }, 'doc'));
  if (now) go(); else metaT = setTimeout(go, 300);
}
const saveSrc = (p) => PERSIST && p.srcBlob && safe(IDB.put('src', p.srcBlob, p.id));
let SC = null, ML = false;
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

/* ───────── โหลดตัวจับกรอบ: AI (DocCornerNet) + วิธีคลาสสิก จากไลบรารี scanic (MIT) เก็บไว้ในเว็บเราเอง ~3.5 MB ───────── */
const VENDOR = new URL('vendor/scanic/', location.href).href;
const ML_OPT = { assetBaseUrl: VENDOR, modelFetchTimeoutMs: 60000 };
async function loadSC() {
  try {
    const m = await import(VENDOR + 'scanic.js');
    const blank = document.createElement('canvas'); blank.width = blank.height = 64;
    try { await m.scanDocument(blank, { detector: 'ml', ml: ML_OPT }); ML = true; }   // โหลดโมเดล AI ไว้ก่อน
    catch (e) { console.warn('ML detector unavailable', e); ML = false; }
    return m;
  } catch (e) { console.warn('scanic', e); return null; }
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
const normQ = (c, W, H) => ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'].map((k) => ({ x: clamp(c[k].x / W, 0, 1), y: clamp(c[k].y / H, 0, 1) }));
const okN = (q) => quadOK(q.map((p) => ({ x: p.x * 1000, y: p.y * 1000 })), 1000, 1000);
/** หากรอบกระดาษ → มุม 4 จุดแบบ 0..1 หรือ null
 *  ใช้ AI (ทนพื้นรก/พื้นขาว/กระดาษยับ) เป็นหลัก · refine=true: ลองวิธีคลาสสิกด้วย ถ้าตรงกับ AI ใช้ของคลาสสิกเพราะชิดขอบละเอียดกว่า */
let detQ = Promise.resolve();
function detect(src, refine = false) {           // ต่อคิว: โมเดลรันได้ทีละงาน
  const run = detQ.then(() => detect1(src, refine)); detQ = run.catch(() => null); return run.catch(() => null);
}
function shrink(src, side) {          // ย่อภาพด้วยคุณภาพสูงก่อนส่งเข้าโมเดล (ย่อทีเดียวจากภาพใหญ่ → มุมเพี้ยน)
  let c = src;
  while (Math.max(c.width, c.height) > side * 2) { const t = document.createElement('canvas'); t.width = Math.round(c.width / 2); t.height = Math.round(c.height / 2); const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height); c = t; }
  if (Math.max(c.width, c.height) <= side * 1.2) return c;
  const k = side / Math.max(c.width, c.height), t = document.createElement('canvas'); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
  const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height); return t;
}
/* เก็บรายละเอียดมุม: AI ให้ตำแหน่งคร่าว ๆ (คลาดราว 1%) → หาขอบจริงใกล้ ๆ แต่ละด้าน แล้วฟิตเส้นตรงใหม่ */
function refineQuad(src, q) {
  const c = shrink(src, 900), W = c.width, H = c.height, m = Math.min(W, H);
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, G = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) G[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const I = (x, y) => { x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001); const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * W + x0; return (G[i] * (1 - fx) + G[i + 1] * fx) * (1 - fy) + (G[i + W] * (1 - fx) + G[i + W + 1] * fx) * fy; };
  const P = q.map((p) => ({ x: p.x * W, y: p.y * H })), band = Math.max(4, m * 0.03), lines = [];
  for (let s = 0; s < 4; s++) {
    const a = P[s], b = P[(s + 1) % 4], len = dist(a, b), dx = (b.x - a.x) / len, dy = (b.y - a.y) / len, nx = -dy, ny = dx, hits = [];
    for (let k = 1; k < 28; k++) {
      const t = 0.06 + 0.88 * k / 28, px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t; let best = 0, bo = 0;
      for (let o = -band; o <= band; o += 0.5) {       // ความต่างความสว่างตั้งฉากกับด้าน (เฉลี่ยตามแนวด้านเล็กน้อย กันจุดรบกวน)
        let g = 0; for (const u of [-2, 0, 2]) g += I(px + nx * (o + 1.5) + dx * u, py + ny * (o + 1.5) + dy * u) - I(px + nx * (o - 1.5) + dx * u, py + ny * (o - 1.5) + dy * u);
        if (Math.abs(g) > Math.abs(best)) { best = g; bo = o; }
      }
      if (Math.abs(best) > 24) hits.push({ t, o: bo, sg: Math.sign(best) });
    }
    const sg = Math.sign(hits.reduce((v, h) => v + h.sg, 0)) || 1, hs = hits.filter((h) => h.sg === sg);
    let line = { x: a.x, y: a.y, dx, dy, ok: false };
    if (hs.length >= 9) {
      const os = hs.map((h) => h.o).sort((u, v) => u - v), med = os[os.length >> 1], keep = hs.filter((h) => Math.abs(h.o - med) < m * 0.008);
      if (keep.length >= 8) {     // ฟิต o = c0 + c1·t (เส้นตรงที่เลื่อน/เอียงได้นิดหน่อยจากของเดิม)
        const n = keep.length, st = keep.reduce((v, h) => v + h.t, 0), so = keep.reduce((v, h) => v + h.o, 0), stt = keep.reduce((v, h) => v + h.t * h.t, 0), sto = keep.reduce((v, h) => v + h.t * h.o, 0);
        const c1 = (n * sto - st * so) / ((n * stt - st * st) || 1), c0 = (so - c1 * st) / n;
        const A = { x: a.x + nx * c0, y: a.y + ny * c0 }, B = { x: b.x + nx * (c0 + c1), y: b.y + ny * (c0 + c1) }, L = dist(A, B);
        line = { x: A.x, y: A.y, dx: (B.x - A.x) / L, dy: (B.y - A.y) / L, ok: true };
      }
    }
    lines.push(line);
  }
  const out = [];
  for (let i = 0; i < 4; i++) {        // มุม i = จุดตัดของด้าน i-1 กับด้าน i
    const p = lines[(i + 3) % 4], r = lines[i], den = p.dx * r.dy - p.dy * r.dx;
    let pt = P[i];
    if ((p.ok || r.ok) && Math.abs(den) > 1e-6) { const t = ((r.x - p.x) * r.dy - (r.y - p.y) * r.dx) / den, X = { x: p.x + t * p.dx, y: p.y + t * p.dy }; if (dist(X, P[i]) < band * 1.6) pt = X; }
    out.push({ x: clamp(pt.x / W, 0, 1), y: clamp(pt.y / H, 0, 1) });
  }
  return okN(out) ? out : q;
}
async function detect1(src, refine) {
  if (!SC) return null;
  if (ML) {
    try {
      const s = shrink(src, 320), r = await SC.scanDocument(s, { detector: 'ml', ml: ML_OPT });
      if (r.corners && (r.score ?? 0) >= 0.5) { const q = normQ(r.corners, s.width, s.height); if (okN(q)) return refine ? refineQuad(src, q) : q; }
      return null;
    } catch (e) { console.warn('ml', e); }
  }
  try {     // สำรอง: วิธีคลาสสิก (เครื่องเก่าที่รันโมเดลไม่ได้)
    const r = await SC.scanDocument(src, { maxProcessingDimension: 800 });
    if (r.corners && r.isValid !== false && (r.confidence ?? 0) >= 0.55) { const q = normQ(r.corners, src.width, src.height); if (okN(q)) return q; }
  } catch (e) { console.warn('classic', e); }
  return null;
}
async function detectOn(src, maxSide, refine) {
  const k = Math.min(1, maxSide / Math.max(src.width, src.height)), c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return detect(c, refine);
}
/* ───────── กล้อง + ตัวกันสั่น ───────── */
const video = $('video'), ov = $('overlay'), small = document.createElement('canvas');
const sctx = small.getContext('2d', { willReadFrequently: true });
let stream = null, loopOn = false, lastDet = 0, detBusy = false, capturing = false, lastCap = 0;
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
  if (!SC) say('⏳ กำลังโหลด AI จับกรอบ…');
  else if (!TR.q) say('📄 หันกล้องให้เห็นกระดาษครบ 4 มุม');
  else if (!ready) say('✋ ถือนิ่ง ๆ แป๊บนึง…', 'warn');
  else say(S.auto ? '📸 กำลังถ่าย…' : '👍 พอดีแล้ว กดถ่ายได้เลย', 'ok');
}
function loop(t) {
  if (!loopOn) return;
  requestAnimationFrame(loop);
  if (video.readyState >= 2 && video.videoWidth && SC && !capturing && !detBusy && t - lastDet > 90) {
    lastDet = t; detBusy = true;
    const vw = video.videoWidth, vh = video.videoHeight, k = 320 / Math.max(vw, vh);
    small.width = Math.round(vw * k); small.height = Math.round(vh * k);
    sctx.drawImage(video, 0, 0, small.width, small.height);
    detect(small, true).then((q) => { if (loopOn && !capturing) track(q); }).finally(() => { detBusy = false; });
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
  const r = await detectOn(c, 1000, true);           // ภาพนิ่งความละเอียดสูงกว่า → มุมแม่นขึ้น
  if (r) q = r;                                      // ใช้ผลจากภาพที่ถ่ายจริงก่อน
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
    const r = await detectOn(c, 1000, true);
    if (r && (!q || !sameAspect || qDist(r, q) < 0.1)) return { c, q: r };
    if (sameAspect) return { c, q };
    return null;
  } catch { return null; }
}

/* ───────── หน้าเอกสาร ───────── */
let pid = 0;
/* ภาพต้นฉบับเก็บเป็น JPEG (srcBlob) · แปลงกลับเป็น canvas (src) เฉพาะหน้าที่กำลังแก้/ประมวลผล
   — เดิมเก็บ canvas เต็มขนาดทุกหน้า (~30–50 MB/หน้า) มือถือแครชเมื่อสแกน 8–10 หน้า */
function setSrc(p, c) {
  p.src = c; p.w = c.width; p.h = c.height; p.srcBlob = null;
  p.srcReady = toBlob(c, 'image/jpeg', 0.92).then((b) => { if (p.src === c || !p.srcBlob) { p.srcBlob = b; saveSrc(p); } return b; });
}
async function hydrate(p) {
  if (p.src) return p.src;
  if (!p.srcBlob) await p.srcReady;
  const bmp = await createImageBitmap(p.srcBlob), c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0); bmp.close?.();
  p.src = c; return c;
}
const editing = () => ($('scr-edit').classList.contains('on') ? curP() : null);
function dehydrate(p) { if (p.src && p.srcBlob && p !== editing()) { p.src.width = p.src.height = 0; p.src = null; } }
function addPage(src, quad) {
  const p = { id: ++pid, quad: quad || FULL(), found: !!quad, filter: S.filter, outKey: '', url: '' };
  setSrc(p, src);
  S.pages.push(p); S.saved = false; saveMeta();
  process(p).then(updateThumb);
  updateThumb();
  return p;
}
function removePage(i) {
  const [p] = S.pages.splice(i, 1); if (!p) return;
  if (p.url) URL.revokeObjectURL(p.url);
  if (p.src) { p.src.width = p.src.height = 0; p.src = null; }
  if (PERSIST) safe(IDB.del('src', p.id));
  saveMeta();
}
function updateThumb() {
  const n = S.pages.length, last = S.pages[n - 1];
  $('toPages').disabled = !n && !S.files.length;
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
      const p = addPage(c, await detectOn(c, 1000, true)); p.isNew = true;
      await p.srcReady; dehydrate(p);                 // รูปต่อไปค่อยเปิด — ไม่ค้างภาพใหญ่หลายรูปพร้อมกัน
    } catch { toast('เปิดรูป ' + f.name + ' ไม่ได้'); }
  }
  $('fileIn').value = ''; $('toast').hidden = true;
  if (S.pages.length > firstIdx) openEdit(firstIdx, $('scr-pages').classList.contains('on') ? 'scr-pages' : 'scr-cam');
}

/* ───────── ดัดภาพ + ฟิลเตอร์ ───────── */
const keyOf = (p) => JSON.stringify([p.w, p.h, p.rv || 0, p.quad.map((q) => [q.x.toFixed(4), q.y.toFixed(4)]), p.filter]);
/* สัดส่วนจริงของกระดาษ (กว้าง/สูง) จากมุมที่ถ่ายเอียง — วิธีของ Zhang & He (Whiteboard scanning, 2007):
   ประมาณทางยาวโฟกัสของกล้องจากกรอบ แล้วคืนรูปทรงสี่เหลี่ยมผืนผ้าจริงในสามมิติ */
const PAPER = [1.4142, 1.2941, 1.6471, 1.5, 1.3333, 1];        // A4/A-series, Letter, Legal, 2:3, 3:4, จัตุรัส (สูง/กว้าง)
function trueRatio(P, W, H) {
  const u0 = W / 2, v0 = H / 2, L = Math.max(W, H);
  const m = [P[0], P[1], P[3], P[2]].map((p) => [p.x - u0, p.y - v0, 1]);     // m1 บนซ้าย, m2 บนขวา, m3 ล่างซ้าย, m4 ล่างขวา
  const X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const [m1, m2, m3, m4] = m, c14 = X(m1, m4);
  const k2 = D(c14, m3) / D(X(m2, m4), m3), k3 = D(c14, m2) / D(X(m3, m4), m2);
  const n2 = m2.map((v, i) => k2 * v - m1[i]), n3 = m3.map((v, i) => k3 * v - m1[i]);
  const cond = Math.min(Math.abs(n2[2]) * L / Math.hypot(n2[0], n2[1]), Math.abs(n3[2]) * L / Math.hypot(n3[0], n3[1]));   // ด้านคู่ใดคู่หนึ่งเกือบขนาน → ประมาณโฟกัสไม่ได้
  let f2 = cond > 0.03 ? -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]) : NaN;
  if (!(f2 > (0.45 * L) ** 2 && f2 < (2.5 * L) ** 2)) f2 = (0.78 * L) ** 2;     // ประมาณไม่ได้ → ใช้ค่ากล้องมือถือทั่วไป (~26 มม.)
  const wr = Math.sqrt((n2[0] ** 2 + n2[1] ** 2) / f2 + n2[2] ** 2), hr = Math.sqrt((n3[0] ** 2 + n3[1] ** 2) / f2 + n3[2] ** 2);
  let r = wr / hr;                                   // กว้าง/สูง
  if (!isFinite(r) || r <= 0) return null;
  const tall = r < 1, q = tall ? 1 / r : r;           // ถ้าใกล้ขนาดกระดาษมาตรฐาน ให้ใช้ค่ามาตรฐานไปเลย
  const snap = PAPER.find((s) => Math.abs(q / s - 1) < 0.035);
  if (snap) r = tall ? 1 / snap : snap;
  return r;
}
function outSize(p) {
  const W = p.src.width, H = p.src.height, P = p.quad.map((q) => ({ x: q.x * W, y: q.y * H }));
  let w = Math.max(dist(P[0], P[1]), dist(P[3], P[2])), h = Math.max(dist(P[0], P[3]), dist(P[1], P[2]));
  const r = trueRatio(P, W, H);
  if (r) { const big = Math.max(w, h); if (r >= 1) { w = big; h = big / r; } else { h = big; w = big * r; } }
  const k = Math.min(1, MAX_OUT / Math.max(w, h)); return { P, w: Math.max(8, Math.round(w * k)), h: Math.max(8, Math.round(h * k)), r };
}
/* ดัดภาพด้วย homography (bilinear) + ฟิลเตอร์ ทำใน JS ล้วน */
function homography(P, w, h) {       // จากพิกัดผลลัพธ์ → พิกัดภาพต้นฉบับ
  const D = [[0, 0], [w, 0], [w, h], [0, h]], A = [], b = [];
  for (let i = 0; i < 4; i++) { const [x, y] = D[i], { x: u, y: v } = P[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  for (let c = 0; c < 8; c++) { let m = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r; [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
  return b.map((v, i) => v / A[i][i]);
}
function warp(p, o) {
  const W = p.src.width, H = p.src.height, sd = p.src.getContext('2d').getImageData(0, 0, W, H).data;
  const c = document.createElement('canvas'); c.width = o.w; c.height = o.h; const g = c.getContext('2d', { willReadFrequently: true }), img = g.createImageData(o.w, o.h), d = img.data;
  const mx = o.w * 0.008, my = o.h * 0.008;   // ตัดขอบเข้ามานิดนึง ไม่ให้ติดเส้นขอบ/เงาโต๊ะ
  const [a, b2, c2, d2, e, f, g2, h2] = homography(o.P, o.w + 2 * mx, o.h + 2 * my);
  for (let y = 0; y < o.h; y++) { const yy = y + my;
    for (let x = 0; x < o.w; x++) { const xx = x + mx;
      const z = g2 * xx + h2 * yy + 1, u = clamp((a * xx + b2 * yy + c2) / z, 0, W - 1.001), v = clamp((d2 * xx + e * yy + f) / z, 0, H - 1.001);
      const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i0 = (y0 * W + x0) * 4, i1 = i0 + W * 4, di = (y * o.w + x) * 4;
      for (let k = 0; k < 3; k++) { const t = sd[i0 + k] + (sd[i0 + 4 + k] - sd[i0 + k]) * fx, bt = sd[i1 + k] + (sd[i1 + 4 + k] - sd[i1 + k]) * fx; d[di + k] = t + (bt - t) * fy; }
      d[di + 3] = 255;
    } }
  g.putImageData(img, 0, 0); return c;
}
function maxF(a, w, h, r) {   // dilate แบบแยกแกน (ลบตัวหนังสือสีเข้มออกจากภาพพื้นหลัง)
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) m = Math.max(m, a[y * w + k]); t[y * w + x] = m; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) m = Math.max(m, t[k * w + x]); o[y * w + x] = m; }
  return o;
}
function boxF(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { s += a[y * w + k]; n++; } t[y * w + x] = s / n; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { s += t[k * w + x]; n++; } o[y * w + x] = s / n; }
  return o;
}
function paperBg(c) {          // ประมาณ "สีกระดาษเปล่า" ทุกจุด (รวมเงา/แสงไม่เท่ากัน) แล้วขยายกลับเต็มขนาด
  const k = Math.min(1, 240 / Math.max(c.width, c.height)), w = Math.max(8, Math.round(c.width * k)), h = Math.max(8, Math.round(c.height * k));
  const s = document.createElement('canvas'); s.width = w; s.height = h; const g = s.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  for (let ch = 0; ch < 3; ch++) {
    let a = new Float32Array(w * h); for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + ch];
    a = boxF(boxF(maxF(a, w, h, 3), w, h, 4), w, h, 4);
    for (let i = 0; i < w * h; i++) d[i * 4 + ch] = a[i];
  }
  g.putImageData(im, 0, 0);
  const B = document.createElement('canvas'); B.width = c.width; B.height = c.height; const bg = B.getContext('2d', { willReadFrequently: true });
  bg.imageSmoothingQuality = 'high'; bg.drawImage(s, 0, 0, c.width, c.height);
  return bg.getImageData(0, 0, c.width, c.height).data;
}
function filterJS(c, f) {
  if (f === 'none') return c;
  const g = c.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, c.width, c.height), d = im.data, bg = paperBg(c), n = d.length;
  for (let i = 0; i < n; i += 4) {
    const r = Math.min(255, 255 * d[i] / Math.max(bg[i], 1)), gg = Math.min(255, 255 * d[i + 1] / Math.max(bg[i + 1], 1)), b = Math.min(255, 255 * d[i + 2] / Math.max(bg[i + 2], 1));
    if (f === 'auto') { d[i] = r * 1.12 - 22; d[i + 1] = gg * 1.12 - 22; d[i + 2] = b * 1.12 - 22; }
    else { const L = 0.299 * r + 0.587 * gg + 0.114 * b; d[i] = d[i + 1] = d[i + 2] = f === 'bw' ? (L < 212 ? 0 : 255) : L * 1.15 - 25; }
  }
  g.putImageData(im, 0, 0); return c;
}
let procQ = Promise.resolve();
function process(p) { const r = procQ.then(() => process1(p)); procQ = r.catch((e) => console.warn('process', e)); return r; }   // ทีละหน้า ไม่แย่งหน่วยความจำ
async function process1(p) {
  const key = keyOf(p);
  if (!S.pages.includes(p) || (p.blob && p.outKey === key)) { dehydrate(p); return p; }
  await wait(0);
  await hydrate(p);
  const o = outSize(p);
  const c = filterJS(warp(p, o), p.filter);
  const blob = await toBlob(c, 'image/jpeg', 0.9);
  p.ow = c.width; p.oh = c.height; c.width = c.height = 0;
  p.outKey = key;
  if (p.url) URL.revokeObjectURL(p.url);
  p.url = URL.createObjectURL(blob); p.blob = blob;
  await p.srcReady; dehydrate(p);
  return p;
}

/* ───────── หน้าปรับกรอบ ───────── */
const stage = $('stage'), ecv = $('editCv'), hds = [...document.querySelectorAll('.hd')];
let view = 'crop', fit = { s: 1, x: 0, y: 0 };
const curP = () => S.pages[S.cur];
async function openEdit(i, from) {
  S.cur = i; S.from = from || 'scr-pages';
  const p = curP(); if (!p) return;
  show('scr-edit');
  if (!p.src) { ecv.width = ecv.height = 0; $('busy').hidden = false; try { await hydrate(p); } finally { $('busy').hidden = true; } if (curP() !== p) return; }
  S.pages.forEach((x) => { if (x !== p) dehydrate(x); });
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
  const p = curP(); if (!p?.src) return;
  const sw = stage.clientWidth, sh = stage.clientHeight, W = p.w, H = p.h;
  const s = Math.min((sw - 48) / W, (sh - 48) / H), dpr = devicePixelRatio || 1;
  fit = { s, x: (sw - W * s) / 2, y: (sh - H * s) / 2 };
  ecv.style.left = fit.x + 'px'; ecv.style.top = fit.y + 'px'; ecv.style.width = W * s + 'px'; ecv.style.height = H * s + 'px';
  ecv.width = Math.round(W * s * dpr); ecv.height = Math.round(H * s * dpr);
  const g = ecv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p.src, 0, 0, ecv.width, ecv.height);
  drawQuad();
}
const toScr = (q) => ({ x: fit.x + q.x * curP().w * fit.s, y: fit.y + q.y * curP().h * fit.s });
function drawQuad() {
  const p = curP(); if (!p) return;
  const P = p.quad.map(toScr);
  $('quadPoly').setAttribute('points', P.map((q) => `${q.x},${q.y}`).join(' '));
  hds.forEach((h, i) => { h.style.left = P[i].x + 'px'; h.style.top = P[i].y + 'px'; h.setAttribute('aria-valuetext', `${Math.round(p.quad[i].x * 100)}%, ${Math.round(p.quad[i].y * 100)}%`); });
}
function loupe(i, show) {
  const L = $('loupe'); if (!show || !curP()?.src) { L.hidden = true; return; }
  const p = curP(), q = p.quad[i], P = toScr(q), g = L.getContext('2d'), Z = 3, R = L.width / 2;
  const sx = q.x * p.w, sy = q.y * p.h, span = 110 / (Z * fit.s);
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
    p.quad[drag.i] = { x: clamp((e.clientX - r.left - fit.x) / (p.w * fit.s), 0, 1), y: clamp((e.clientY - r.top - fit.y) / (p.h * fit.s), 0, 1) };
    drawQuad(); loupe(drag.i, true);
  });
  const end = () => { if (!drag) return; h.classList.remove('drag'); drag = null; loupe(0, false); curP().found = true; saveMeta(); };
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
  const p = curP(), s = p.src; if (!s) return;
  const c = document.createElement('canvas'); c.width = s.height; c.height = s.width;
  const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(dir * Math.PI / 2); g.drawImage(s, -s.width / 2, -s.height / 2);
  s.width = s.height = 0; setSrc(p, c); p.rv = (p.rv || 0) + 1;
  const q = p.quad.map((v) => (dir > 0 ? { x: 1 - v.y, y: v.x } : { x: v.y, y: 1 - v.x }));
  p.quad = orderQuad(q); saveMeta();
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
  ['savePdf', 'saveJpg', 'shareBtn', 'newDoc'].forEach((id) => { $(id).disabled = !n; });
  renderFiles(); saveMeta();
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
    const p = S.pages[i], bytes = new Uint8Array(await p.blob.arrayBuffer()), w = p.ow, h = p.oh;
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
async function busyBtn(btn, fn, keep = false) { const t = btn.textContent; btn.disabled = true; btn.textContent = '⏳ กำลังเตรียมไฟล์…'; try { await fn(); } catch (e) { console.error(e); toast('ทำไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง'); } finally { btn.textContent = t; btn.disabled = keep ? false : !S.pages.length; } }

/* ───────── หลายไฟล์: เก็บไฟล์ที่สแกนเสร็จไว้ในรายการ แล้วเริ่มไฟล์ใหม่ ───────── */
const mb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'application/pdf' })], 'a.pdf', { type: 'application/pdf' })] }));
async function smallThumb(blob) {
  try { const b = await createImageBitmap(blob), k = 220 / Math.max(b.width, b.height), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.(); return await toBlob(c, 'image/jpeg', 0.7); } catch { return null; }
}
function uniqName(n) { let k = 1, out = n; while (S.files.some((f) => f.name === out)) out = `${n}-${++k}`; return out; }
async function storeDoc() {
  const pdf = await buildPDF(), name = uniqName(safeName());
  const f = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, blob: pdf, pages: S.pages.length, size: pdf.size, at: Date.now(), thumb: await smallThumb(S.pages[0].blob) };
  S.files.unshift(f); if (PERSIST) await safe(IDB.put('files', f));
  while (S.pages.length) removePage(0);
  S.saved = true; $('fname').value = 'สแกน_' + stamp(); saveMeta(true);
  return f;
}
function renderFiles() {
  const box = $('filesBox'), n = S.files.length; box.hidden = !n;
  $('filesCount').textContent = n;
  (S.thumbUrls || []).forEach((u) => URL.revokeObjectURL(u)); S.thumbUrls = [];
  $('filesList').innerHTML = S.files.map((f) => {
    const u = f.thumb ? URL.createObjectURL(f.thumb) : ''; if (u) S.thumbUrls.push(u);
    return `<li class="fl"><span class="fl-th" ${u ? `style="background-image:url('${u}')"` : ''}>📄</span>
      <span class="fl-tx"><b>${f.name.replace(/[<>&"]/g, '')}.pdf</b><small>${f.pages} หน้า · ${mb(f.size)}</small></span>
      <span class="fl-acts"><button type="button" data-fdl="${f.id}" aria-label="บันทึก ${f.name}">⬇</button>${canShareFiles ? `<button type="button" data-fsh="${f.id}" aria-label="แชร์ ${f.name}">📤</button>` : ''}<button type="button" data-fdel="${f.id}" aria-label="ลบ ${f.name}">🗑</button></span></li>`;
  }).join('');
  $('shareAll').hidden = !canShareFiles;
  $('toPages').disabled = !S.pages.length && !n;
}
const fileOf = (f) => new File([f.blob], f.name + '.pdf', { type: 'application/pdf' });
async function restore() {
  if (!PERSIST) return;
  try {
    S.files = ((await IDB.all('files')) || []).sort((a, b) => b.at - a.at);
    const doc = await IDB.get('kv', 'doc');
    if (doc?.pages?.length) {
      pid = Math.max(pid, doc.pid || 0);
      const back = [];
      for (const m of doc.pages) {
        const b = await IDB.get('src', m.id); if (!b) continue;
        back.push({ ...m, src: null, srcBlob: b, srcReady: Promise.resolve(b), outKey: '', url: '' });
      }
      S.pages.unshift(...back);
      if (doc.name && !$('fname').value) $('fname').value = doc.name;
      if (back.length) { S.saved = false; toast(`↩️ กู้คืนหน้าที่สแกนค้างไว้ ${back.length} หน้า`, 4000); back.forEach((p) => process(p).then(updateThumb)); }
    }
  } catch (e) { console.warn('restore', e); }
  updateThumb(); renderFiles();
}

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
  curP().filter = S.filter = b.dataset.f; lsSet('ds.filter', S.filter); syncChips(); saveMeta();
  setView('result');
};
$('rotL').onclick = () => rotate(-1);
$('rotR').onclick = () => rotate(1);
$('reDetect').onclick = async () => {
  const p = curP(); if (!SC) { toast('AI จับกรอบยังโหลดไม่เสร็จ รอสักครู่'); return; }
  const q = await detectOn(p.src, 1000, true);
  if (q) { p.quad = q; p.found = true; toast('🎯 เจอกรอบกระดาษแล้ว'); } else toast('หากรอบไม่เจอ — ลากมุมเองได้เลย');
  setView('crop'); drawQuad();
};
$('fullFrame').onclick = () => { curP().quad = FULL(); setView('crop'); drawQuad(); };
$('delPage').onclick = () => {
  const i = S.cur; if (!confirm(`ลบหน้า ${i + 1}?`)) return;
  removePage(i);
  updateThumb(); const next = S.pages.findIndex((x) => x.isNew);
  if (next >= 0) openEdit(next, S.from); else show(S.pages.length ? 'scr-pages' : 'scr-cam');
};
$('editDone').onclick = () => {
  const p = curP(); p.isNew = false; saveMeta(); process(p).then(updateThumb);
  const next = S.pages.findIndex((x) => x.isNew);            // นำเข้าหลายรูป: ไปจับมุมรูปถัดไป
  if (next >= 0) openEdit(next, S.from); else { show('scr-pages'); updateThumb(); }
};
$('editBack').onclick = () => {
  const p = curP();
  if (p?.isNew) {                                            // ยังไม่ได้ใช้ → ทิ้งแล้วกลับไปถ่ายใหม่
    removePage(S.cur); updateThumb();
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
  else if (del) { const i = +del.dataset.del; if (!confirm(`ลบหน้า ${i + 1}?`)) return; removePage(i); renderPages(); updateThumb(); }
};
document.querySelectorAll('#pgSize [data-s]').forEach((b) => b.classList.toggle('on', b.dataset.s === S.pdf));
$('pgSize').onclick = (e) => { const b = e.target.closest('[data-s]'); if (!b) return; S.pdf = b.dataset.s; lsSet('ds.pdf', S.pdf); document.querySelectorAll('#pgSize [data-s]').forEach((x) => x.classList.toggle('on', x === b)); };
$('savePdf').onclick = () => busyBtn($('savePdf'), async () => { const b = await buildPDF(); download(b, safeName() + '.pdf'); S.saved = true; toast(`📄 บันทึก PDF ${S.pages.length} หน้าแล้ว`); });
$('saveJpg').onclick = () => busyBtn($('saveJpg'), async () => {
  await allReady(); const n = S.pages.length;
  for (let i = 0; i < n; i++) { download(S.pages[i].blob, n > 1 ? `${safeName()}_${i + 1}.jpg` : `${safeName()}.jpg`); await wait(350); }
  S.saved = true; toast(`🖼 บันทึกรูป ${n} ไฟล์แล้ว`);
});
$('newDoc').onclick = () => busyBtn($('newDoc'), async () => {
  const f = await storeDoc(); renderPages(); updateThumb();
  toast(`📁 เก็บ “${f.name}” (${f.pages} หน้า) แล้ว — สแกนไฟล์ใหม่ได้เลย`, 3200);
  show('scr-cam');
});
$('fname').addEventListener('input', () => saveMeta());
$('filesList').onclick = async (e) => {
  const dl = e.target.closest('[data-fdl]'), sh = e.target.closest('[data-fsh]'), del = e.target.closest('[data-fdel]');
  const f = S.files.find((x) => x.id === (dl || sh || del)?.dataset[dl ? 'fdl' : sh ? 'fsh' : 'fdel']); if (!f) return;
  if (dl) download(f.blob, f.name + '.pdf');
  else if (sh) { try { await navigator.share({ files: [fileOf(f)], title: f.name }); } catch (err) { if (err.name !== 'AbortError') toast('แชร์ไม่สำเร็จ'); } }
  else if (del) { if (!confirm(`ลบไฟล์ “${f.name}” ออกจากเครื่องนี้?`)) return; S.files = S.files.filter((x) => x !== f); if (PERSIST) safe(IDB.del('files', f.id)); renderFiles(); }
};
$('saveAll').onclick = () => busyBtn($('saveAll'), async () => { for (const f of S.files) { download(f.blob, f.name + '.pdf'); await wait(450); } toast(`⬇ บันทึก ${S.files.length} ไฟล์แล้ว`); }, true);
$('shareAll').onclick = () => busyBtn($('shareAll'), async () => { try { await navigator.share({ files: S.files.map(fileOf), title: 'ไฟล์สแกน' }); } catch (e) { if (e.name !== 'AbortError') throw e; } }, true);
if (canShareFiles) {
  $('shareBtn').hidden = false;
  $('shareBtn').onclick = () => busyBtn($('shareBtn'), async () => {
    const f = new File([await buildPDF()], safeName() + '.pdf', { type: 'application/pdf' });
    try { await navigator.share({ files: [f], title: safeName() }); S.saved = true; } catch (e) { if (e.name !== 'AbortError') throw e; }
  });
}
addEventListener('resize', () => { if ($('scr-edit').classList.contains('on')) layoutEdit(); });
addEventListener('beforeunload', (e) => { if (!PERSIST && S.pages.length && !S.saved) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('pagehide', () => saveMeta(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopCam(); saveMeta(true); } else if ($('scr-cam').classList.contains('on')) startCam(); });

/* เริ่ม */
startCam();
restore();
$('cvState').textContent = 'กำลังโหลด AI จับกรอบ…';
loadSC().then((m) => {
  SC = m;
  $('cvState').textContent = !m ? 'โหลดตัวจับกรอบไม่ได้ — ถ่ายแล้วลากมุมเองได้' : ML ? 'AI จับกรอบพร้อมแล้ว' : 'จับกรอบพร้อมแล้ว (โหมดพื้นฐาน)';
  if (!m) say('โหลดตัวจับกรอบไม่ได้ — กดถ่าย แล้วลากมุมเองได้');
});
window.__ds = { trueRatio, S, detect, detectOn, track, TR, capture, addPage, loadFiles, buildPDF, process, get SC() { return SC; }, get ML() { return ML; } };
})();

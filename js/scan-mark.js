// ภาพผลตรวจ: ยืดกระดาษคำตอบที่สแกนให้ตรง แล้ววาดวงเขียว (ถูก) / วงแดง + กากบาท (ผิด) / วงฟ้า (เฉลยของข้อที่ผิด)
// / กรอบส้ม (ไม่ได้ฝน) / กรอบม่วง + วงม่วงกากบาท (ฝนเกิน 1 ตัว = ผิด) พร้อมแถบคะแนนรวมด้านบน · บันทึกลง Google Drive ผ่าน Apps Script ของครู
import { TH, PAGE, layout, layout2, layout3 } from './omr.js?v=20261222a';

export const PPM = 5;          // พิกเซลต่อมิลลิเมตรของภาพผลตรวจ (A4 → 1050 × 1485)
const STRIP = 32;              // แถบสรุปคะแนนด้านบน (มม.)
const C = { ok: '#16A34A', bad: '#DC2626', key: '#0EA5E9', blank: '#F59E0B', dup: '#A21CAF', nk: '#94A3B8' };
const FONT = "'IBM Plex Sans Thai Looped', 'Sarabun', sans-serif";

/* ยืดกระดาษให้ตรงจากภาพต้นฉบับ (สี ความละเอียดสูงสุดที่มี) · H: มม. → พิกัดภาพเทา, k: ภาพเทา → ภาพต้นฉบับ */
export function warpSheet(src, sw, sh, H, k = 1, ppm = PPM) {
  const s = Math.min(1, 2600 / Math.max(sw, sh)), cw = Math.round(sw * s), ch = Math.round(sh * s);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, cw, ch);
  const d = g.getImageData(0, 0, cw, ch).data;
  const W = Math.round(PAGE.w * ppm), Hh = Math.round(PAGE.h * ppm), f = k * s;
  const out = document.createElement('canvas'); out.width = W; out.height = Hh;
  const og = out.getContext('2d'), im = og.createImageData(W, Hh), o = im.data;
  const t0 = H.h;   // คำนวณเองทีละพิกเซล (ไม่สร้าง array) — เร็วกว่าเรียก H() หลายเท่า
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / ppm, v = (j + 0.5) / ppm, z = f / (t0[6] * u + t0[7] * v + 1), x = (t0[0] * u + t0[1] * v + t0[2]) * z - 0.5, y = (t0[3] * u + t0[4] * v + t0[5]) * z - 0.5, p = (j * W + i) * 4;
    const x0 = Math.floor(x), y0 = Math.floor(y), ax = x - x0, ay = y - y0;
    if (x0 < 0 || y0 < 0 || x0 + 1 >= cw || y0 + 1 >= ch) { o[p] = o[p + 1] = o[p + 2] = 255; o[p + 3] = 255; continue; }
    const a = (y0 * cw + x0) * 4, b = a + 4, c = a + cw * 4, e = c + 4;
    for (let t = 0; t < 3; t++) o[p + t] = (d[a + t] * (1 - ax) + d[b + t] * ax) * (1 - ay) + (d[c + t] * (1 - ax) + d[e + t] * ax) * ay;
    o[p + 3] = 255;
  }
  og.putImageData(im, 0, 0);
  return out;
}

/* ตำแหน่งตัวเลือกของแต่ละข้อ (มม.) ตามแบบกระดาษ */
function geom(ver, nch, idLen, fmt) {
  if (ver === 3) { const L = layout3(nch, idLen, fmt); return L.qs.map((q) => ({ ch: q.box.map((b) => [b.x, b.y]), r: L.r })); }
  if (ver === 2) { const L = layout2(nch, idLen); return L.qs.map((q) => ({ ch: q.box.map((b) => [b.x, b.y]), r: L.box / 2 + 0.2, sq: true })); }
  const L = layout(nch); return L.qs.map((q) => ({ ch: q.bub.map((b) => [b.x, b.y]), r: L.r }));
}
const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/* วาดผลตรวจลงบนภาพที่ยืดแล้ว → canvas ใหม่ (มีแถบสรุปด้านบน) */
export function renderMarked(warp, o) {
  const ppm = warp.width / PAGE.w, top = STRIP * ppm, W = warp.width, Hh = warp.height + top;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.drawImage(warp, 0, top);
  const X = (u) => u * ppm, Y = (v) => top + v * ppm, L = (mm) => mm * ppm;
  const ring = (x, y, r, col, lw = 0.55, dash) => { c.beginPath(); c.arc(X(x), Y(y), L(r), 0, Math.PI * 2); c.setLineDash(dash ? dash.map(L) : []); c.lineWidth = L(lw); c.strokeStyle = col; c.stroke(); c.setLineDash([]); };
  const cross = (x, y, r, col) => { c.beginPath(); c.moveTo(X(x - r), Y(y - r)); c.lineTo(X(x + r), Y(y + r)); c.moveTo(X(x + r), Y(y - r)); c.lineTo(X(x - r), Y(y + r)); c.lineWidth = L(0.5); c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); };
  const box = (q, col) => {
    const xs = q.ch.map((p) => p[0]), y = q.ch[0][1], pad = q.r + 1.1, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad;
    c.beginPath(); c.roundRect(X(x0), Y(y - pad), L(x1 - x0), L(pad * 2), L(1.6)); c.setLineDash([L(1.4), L(0.9)]); c.lineWidth = L(0.55); c.strokeStyle = col; c.stroke(); c.setLineDash([]);
  };
  const tag = (txt, x, y, col) => {   // ป้ายเล็กใต้แถว (เช่น "ไม่ฝน")
    c.font = `700 ${L(2.5)}px ${FONT}`; const w = c.measureText(txt).width + L(1.4);
    c.fillStyle = col; c.beginPath(); c.roundRect(X(x) - w / 2, Y(y), w, L(3.2), L(0.8)); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, X(x), Y(y) + L(1.65)); c.textAlign = 'left';
  };
  const G = geom(o.ver, o.nch, o.idLen, o.fmt), n = { ok: 0, bad: 0, blank: 0, dup: 0, nk: 0 };
  G.forEach((q, i) => {
    const a = o.ans[i], k = o.key[i], R = q.r + 0.9;
    const at = (j) => q.ch[Math.min(j, q.ch.length - 1)];
    if (k == null || k < 0) { n.nk++; if (a >= 0) ring(...at(a), R, C.nk, 0.45, [1, 0.7]); return; }
    if (a === k) { n.ok++; ring(...at(a), R, C.ok, 0.65); return; }
    ring(...at(k), R, C.key, 0.6);                                   // เฉลย (วงฟ้า — ไม่ให้สับสนกับวงเขียว = ตอบถูก)
    if (a >= 0) { n.bad++; ring(...at(a), R, C.bad, 0.65); cross(...at(a), q.r * 0.75, C.bad); }
    else if (a === -2) {                                             // ฝนเกิน 1 ตัวเลือก = ผิด · วงม่วงกากบาททุกวงที่ฝน
      n.dup++; box(q, C.dup);
      (o.multi?.[i] || []).forEach((j) => { ring(...at(j), R, C.dup, 0.65); cross(...at(j), q.r * 0.75, C.dup); });
      if ((o.multi?.[i] || []).includes(k)) ring(...at(k), R + 0.85, C.key, 0.55);   // เฉลยอยู่ในวงที่ฝนด้วย → วงฟ้าวงนอกให้ยังเห็น
    }
    else { n.blank++; box(q, C.blank); }
  });

  // แถบสรุปด้านบน
  const kn = o.key.filter((k) => k >= 0).length, full = kn * o.pts, pct = full ? Math.round((o.score / full) * 100) : 0;
  c.fillStyle = '#1F1A3D'; c.fillRect(0, 0, W, top);
  c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
  c.font = `700 ${L(7)}px ${FONT}`; c.fillText(o.sid ? `รหัส ${o.sid}` : 'ยังไม่ระบุรหัสนักเรียน', L(8), L(10.5));
  c.font = `600 ${L(4.4)}px ${FONT}`; c.fillStyle = '#E4DEFF';
  c.fillText(clip(c, [o.name, o.cls].filter(Boolean).join(' · ') || '—', L(118)), L(8), L(17));
  c.font = `500 ${L(3.3)}px ${FONT}`; c.fillStyle = '#B9B1E6';
  c.fillText(clip(c, o.title || '', L(118)), L(8), L(22.5));
  // คะแนน
  c.textAlign = 'right'; c.fillStyle = '#FFC23D'; c.font = `700 ${L(12)}px ${FONT}`;
  const sTxt = fmt(o.score), fTxt = ` / ${fmt(full)}`;
  c.font = `600 ${L(5)}px ${FONT}`; const fw = c.measureText(fTxt).width;
  c.fillStyle = '#fff'; c.fillText(fTxt, W - L(8), L(15));
  c.font = `700 ${L(12)}px ${FONT}`; c.fillStyle = '#FFC23D'; c.fillText(sTxt, W - L(8) - fw, L(15));
  c.font = `600 ${L(3.6)}px ${FONT}`; c.fillStyle = '#E4DEFF'; c.fillText(`คะแนน ${pct}%`, W - L(8), L(21.5));
  c.textAlign = 'left';
  // สัญลักษณ์ + จำนวน
  let x = L(8); const y = L(28.4);
  const leg = (draw, txt) => { draw(x + L(2), y - L(1.2)); c.font = `600 ${L(3.4)}px ${FONT}`; c.fillStyle = '#fff'; c.fillText(txt, x + L(5), y); x += L(5) + c.measureText(txt).width + L(5); };
  const sym = (col, kind) => (cx, cy) => {
    c.lineWidth = L(0.5); c.strokeStyle = col; c.setLineDash(kind === 'nk' ? [L(0.8), L(0.5)] : []);
    if (kind === 'box') { c.beginPath(); c.roundRect(cx - L(2.2), cy - L(1.6), L(4.4), L(3.2), L(0.8)); c.stroke(); }
    else { c.beginPath(); c.arc(cx, cy, L(1.6), 0, Math.PI * 2); c.stroke(); if (kind === 'x') { c.beginPath(); c.moveTo(cx - L(1), cy - L(1)); c.lineTo(cx + L(1), cy + L(1)); c.moveTo(cx + L(1), cy - L(1)); c.lineTo(cx - L(1), cy + L(1)); c.stroke(); } }
    c.setLineDash([]);
  };
  leg(sym('#4ADE80'), `ถูก ${n.ok}`);
  leg(sym('#F87171', 'x'), `ผิด ${n.bad}`);
  leg(sym('#38BDF8'), 'เฉลย');
  leg(sym('#FBBF24', 'box'), `ไม่ได้ฝน ${n.blank}`);
  leg(sym('#E879F9', 'box'), `ฝนเกิน 1 ตัว (ผิด) ${n.dup}`);
  if (n.nk) leg(sym('#CBD5E1', 'nk'), `ไม่มีเฉลย ${n.nk}`);
  return cv;
}
function clip(c, s, max) { if (c.measureText(s).width <= max) return s; while (s.length > 1 && c.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }

// toDataURL (ทำทันที) แทน canvas.toBlob ซึ่งบางเครื่อง/เบราว์เซอร์รอคิวนานหลายวินาที · เก็บ base64 ติดไว้ ไม่ต้องแปลงซ้ำตอนส่ง
export const toBlob = async (cv, type = 'image/jpeg', q = 0.88) => {
  const url = cv.toDataURL(type, q), data = url.slice(url.indexOf(',') + 1), bin = atob(data), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const blob = new Blob([u8], { type: url.slice(5, url.indexOf(';')) }); blob.b64 = data; return blob;
};
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });

/* ───────── Google Drive (ผ่าน Apps Script web app ที่ครู deploy เอง — ดู apps-script/ScanDrive.gs) ───────── */
export const termTxt = (t) => (t === '3' ? 'ภาคเรียนฤดูร้อน' : `ภาคเรียนที่ ${t || '?'}`);
export const folderName = ({ subj, term, year }) => ['ตรวจข้อสอบ', String(subj || '').trim() || 'ไม่ระบุวิชา', termTxt(term), String(year || '').trim()].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
export const fileName = (sid, type = 'image/jpeg') => `${String(sid).replace(/[^0-9A-Za-z_-]/g, '')}.${type === 'image/png' ? 'png' : 'jpg'}`;
export async function driveSave(api, idToken, { folder, name, blob }) {
  const r = await fetch(api, { method: 'POST', body: JSON.stringify({ action: 'scanImage', idToken, folder, name, mime: blob.type, data: blob.b64 || await b64(blob) }) });
  const j = await r.json().catch(() => ({ ok: false, error: 'ตอบกลับไม่ถูกต้อง (ตรวจลิงก์ Apps Script)' }));
  if (!j.ok) throw new Error(j.error || 'บันทึกไม่สำเร็จ');
  return j;
}
export async function drivePing(api, idToken) {
  const r = await fetch(api, { method: 'POST', body: JSON.stringify({ action: 'ping', idToken }) });
  return r.json();
}

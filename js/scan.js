// สแกนตรวจข้อสอบกระดาษ (มือถือครู): กล้อง → อ่าน QR (ชุดไหน) + เลขประจำตัวที่ฝน + ช่องที่กากบาท → ตรวจกับเฉลย → บันทึก · เช็คชื่อว่าใครส่งแล้ว
// รองรับกระดาษแบบเก่าด้วย (QR รายคน GCP1 + ระบายวงกลม)
import { connect, isTeacher } from './db.js';
import { sfx, unlock } from './sound.js';
import { $, esc, show, toast } from './ui.js';
import { TH, readSheet, readSheet2, readSheet3, idLenOf, cropMM, toGray, findSheet, readQrAt, decide3, idFrom, fmtOf } from './omr.js?v=20261223b';
import { warpSheet, renderMarked, toBlob, driveSave, drivePing, folderName, fileName, termTxt } from './scan-mark.js?v=20261223b';
import { KINDS, kindOf, link } from './exam-kind.js?v=20261223b';
import { sendToBook } from './to-book.js?v=20261223b';
import { writeQueue } from './wq.js?v=20261223b';
import { SCOREBOOK_API } from './config.js';
const clsOf = (sid) => paper.classes?.[paper.rosterCls?.[sid]] || (paper.rosterCls ? '' : paper.className) || '';
// นับเฉพาะห้องที่มีคนส่งแล้ว (ชุดที่ใช้ทุกห้องที่สอน)
const doneN = () => Object.keys(results).filter((s) => paper?.roster?.[s]).length;   // ไม่นับเลขที่ครูพิมพ์เองนอกรายชื่อ
const activeIds = () => { const all = Object.keys(paper?.roster || {}); if (!paper?.rosterCls || paper.clsSel) return all; const act = new Set(Object.keys(results).map((s) => paper.rosterCls[s])); return act.size ? all.filter((s) => act.has(paper.rosterCls[s])) : all; };

const qs = new URLSearchParams(location.search), PID = qs.get('p') || '';
let DB, me = '', paper = null, results = {}, stream = null, loopT = null, busy = false;
let cur = null, lastSig = '', same = 0, savedSig = '', lockUntil = 0;

const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); return d; })
  .catch((e) => { console.error(e); document.documentElement.classList.remove('gc-wait'); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });
async function onUser(u) {
  document.documentElement.classList.remove('gc-wait');
  if (u && isTeacher(u)) { if (me === u.uid) return; me = u.uid; return start(); }
  me = ''; show('login'); stopCam();
  const wrong = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrong ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์` : '';
  $('#loginBtn').hidden = !!wrong; $('#switchBtn').hidden = !wrong;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

/* ───────── เน็ตหลุดก็ตรวจต่อได้: คะแนนเข้าคิวในเครื่องก่อน แล้วส่งเอง ───────── */
const WQ = writeQueue({ db: () => DB, me: () => me, onState: (n) => { const b = $('#scNet'); b.hidden = !n; b.textContent = navigator.onLine === false ? `ออฟไลน์ ตรวจต่อได้ เก็บไว้ในเครื่อง ${n} คน` : `กำลังส่งคะแนนที่ค้าง ${n} คน…`; } });
const RES = () => `quiz/banks/${me}/papers/${PID}/results/`;
async function bookApi(body) {
  const tok = DB.mode === 'firebase' ? await DB.user().getIdToken() : 'local-test';
  const r = await fetch(SCOREBOOK_API, { method: 'POST', body: JSON.stringify({ ...body, idToken: tok }) }), j = await r.json(); if (!j.ok) throw j; return j;
}
const send = (pid, p, res) => sendToBook({ pid, p, results: res, bookApi, onSent: (b) => { p.booked = b; DB.set(`quiz/banks/${me}/papers/${pid}/booked`, b).catch(() => {}); if (!PID) drawHub(); } });
$('#scBook').onclick = () => { if (paper) send(PID, paper, results); };

/* ───────── หน้ารวมสแกน: เลือกชุดข้อสอบ แยกกลางภาค / ปลายภาค / นอกตาราง ───────── */
let hubAll = {}, hubKind = { term: 'mid', mid: 'mid', final: 'final', quiz: 'quiz' }[qs.get('kind')] || '';
async function hub() {
  show('hub'); WQ.flush();
  try { hubAll = (await DB.get(`quiz/banks/${me}/papers`)) || {}; } catch (e) { console.warn(e); $('#hbList').innerHTML = '<p class="hb-empty">โหลดไม่ได้ ตรวจอินเทอร์เน็ตแล้วรีเฟรช</p>'; return; }
  if (!hubKind) { try { hubKind = localStorage.getItem('gc_scan_kind') || ''; } catch {} }
  const has = (k) => Object.values(hubAll).some((p) => p && kindOf(p) === k);
  if (!KINDS[hubKind]) hubKind = Object.entries(hubAll).sort((a, b) => (b[1]?.createdAt || 0) - (a[1]?.createdAt || 0)).map(([, p]) => p && kindOf(p))[0] || 'mid';
  if (qs.get('kind') === 'term' && !has('mid') && has('final')) hubKind = 'final';
  drawHub();
}
function drawHub() {
  const list = Object.entries(hubAll).filter(([, p]) => p?.roster || p?.n).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0)), cnt = (k) => list.filter(([, p]) => kindOf(p) === k).length;
  $('#hbTabs').innerHTML = Object.entries(KINDS).map(([k, v]) => `<button type="button" role="tab" data-k="${k}" aria-selected="${k === hubKind}">${v.short}<small>${cnt(k)}</small></button>`).join('');
  $('#hbList').innerHTML = list.filter(([, p]) => kindOf(p) === hubKind).map(([pid, p]) => {
    const res = p.results || {}, by = {}; for (const s of Object.keys(p.roster || {})) { const c = p.classes?.[p.rosterCls?.[s]] || p.className || 'ห้อง'; (by[c] ||= [0, 0])[1]++; if (res[s]) by[c][0]++; }
    const all = Object.values(by), cls = p.clsSel ? Object.entries(by) : Object.entries(by).filter(([, v]) => v[0]), done = all.reduce((t, v) => t + v[0], 0), tot = (cls.length ? cls.map((x) => x[1]) : all).reduce((t, v) => t + v[1], 0), miss = (p.key || []).filter((k) => k < 0).length;
    return `<article class="hb-card"><div class="hb-t"><b>${esc(p.title)}</b><small>${esc([p.subjCode, p.subject].filter(Boolean).join(' ') || 'ไม่ระบุวิชา')} · ${p.n} ข้อ · ${p.xsheet ? 'แถบน้ำตาล' : 'กระดาษของระบบ'}</small></div>
      <div class="hb-n"><b>${done}</b>/${tot}</div><div class="hb-bar"><i style="width:${tot ? done / tot * 100 : 0}%"></i></div>
      ${cls.length ? `<div class="hb-cls">${cls.sort((a, b) => a[0].localeCompare(b[0], 'th', { numeric: true })).map(([c, [d, t]]) => `<span class="${d >= t ? 'ok' : ''}">${esc(c)} <b>${d}/${t}</b></span>`).join('')}</div>` : ''}
      ${miss ? `<p class="hb-warn">ยังไม่ได้ใส่เฉลย ${miss} ข้อ</p>` : ''}
      <div class="hb-act"><a class="hb-go" href="${link(`${p.xsheet ? 'xscan' : 'scan'}.html?p=${encodeURIComponent(pid)}`)}">เปิดกล้องตรวจ</a><button type="button" data-send="${esc(pid)}" ${done ? '' : 'disabled'}>${p.booked?.at ? 'ส่งคะแนนอีกครั้ง' : 'ส่งเข้าสมุดคะแนน'}</button></div></article>`; }).join('')
    || `<p class="hb-empty">ยังไม่มีชุดข้อสอบในหมวด${KINDS[hubKind].name}<br>สร้างกระดาษคำตอบก่อน แล้วกลับมาสแกนที่นี่</p>`;
  $('#hbNew').href = link(`exam.html?kind=${hubKind}&tab=paper&new=1`); $('#hbNewT').textContent = `สร้างกระดาษคำตอบ${KINDS[hubKind].name}`; $('#hbX').href = link(`xscan.html?kind=${hubKind}`);
}
$('#hbTabs').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; hubKind = b.dataset.k; try { localStorage.setItem('gc_scan_kind', hubKind); } catch {} drawHub(); };
$('#hbList').onclick = (e) => { const b = e.target.closest('[data-send]'); if (b) send(b.dataset.send, hubAll[b.dataset.send]); };

async function start() {
  if (!PID) return hub();
  show('scan'); $('#scBack').href = link('scan.html');
  const CK = `scan.paper.${PID}`;   // สำเนาชุดข้อสอบในเครื่อง: เปิดตอนเน็ตไม่ดีก็ตรวจได้
  try { paper = await Promise.race([DB.get(`quiz/banks/${me}/papers/${PID}`), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 9000))]); if (paper) { try { const { questions, ...slim } = paper; localStorage.setItem(CK, JSON.stringify(slim)); } catch {} } }
  catch (e) { console.warn('paper', e); try { paper = JSON.parse(localStorage.getItem(CK) || 'null'); } catch {} }
  if (paper?.xsheet) return location.replace(link(`xscan.html?p=${encodeURIComponent(PID)}`));
  if (!paper) { $('#scTitle').textContent = 'ไม่พบชุดข้อสอบนี้'; $('#scSub').textContent = 'กด ‹ เพื่อเลือกชุดข้อสอบ'; return; }
  $('#scTitle').textContent = paper.title; $('#scSub').textContent = `${paper.className} · ${paper.n} ข้อ${PTS() === 0.5 ? ' · หาร 2' : ''}`;
  DB.on(`quiz/banks/${me}/papers/${PID}/results`, (v) => { results = { ...(v || {}), ...WQ.local(RES()) }; count(); });
  results = { ...(paper.results || {}), ...WQ.local(RES()) }; WQ.flush();
  DB.on(`quiz/banks/${me}/papers/${PID}/key`, (k) => { if (k) { paper.key = k; if (cur) { cur.score = grade(cur.ans); drawResult(); } } });
  loadDrive(); idle(); startCam();
}
function count() { $('#scCount').textContent = `✅ ${doneN()}/${activeIds().length}`; if (!cur) idle(); }

/* ───────── กล้อง ───────── */
async function startCam() {
  try {
    // ขอความละเอียดสูง (QR/วงคำตอบเล็ก) + โฟกัสอัตโนมัติต่อเนื่อง
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } }, audio: false })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }));
    const v = $('#scVideo'); v.srcObject = stream; await v.play();
    const track = stream.getVideoTracks()[0], caps = track.getCapabilities?.() || {};
    if (caps.focusMode?.includes?.('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    if (caps.zoom?.max >= 1.5) { const z = $('#scZoom'), mn = Math.max(1, caps.zoom.min || 1); let x = mn; z.hidden = false; z.onclick = () => { x = x > mn ? mn : Math.min(2, caps.zoom.max); z.textContent = x > mn ? 'ซูม 2×' : 'ซูม 1×'; track.applyConstraints({ advanced: [{ zoom: x }] }).catch(() => {}); }; }
    if (caps.torch) { $('#scTorch').hidden = false; let on = false; $('#scTorch').onclick = () => { on = !on; track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); }; }
    $('#scOff').hidden = true; loop();
  } catch (e) { console.warn(e); $('#scOff').hidden = false; }
}
function stopCam() { clearTimeout(loopT); stream?.getTracks().forEach((t) => t.stop()); stream = null; clearOverlay(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCam(); else if (paper && !stream) startCam(); });
function loop(wait = 60) {
  clearTimeout(loopT);
  loopT = setTimeout(async () => {
    const v = $('#scVideo');
    if (v.videoWidth && !busy && Date.now() <= lockUntil) clearOverlay();
    let r = null;
    if (Date.now() <= lockUntil) seenAt = Date.now();   // ช่วงหยุดรอครู ไม่นับว่าแผ่นหายไป (ไม่งั้นแผ่นเดิมจะถูกอ่านซ้ำ)
    if (v.videoWidth && !busy && Date.now() > lockUntil) { busy = true; try { r = analyse(v, v.videoWidth, v.videoHeight, false); } catch (e) { console.warn(e); } busy = false; }
    loop(r || trk ? 30 : 110);   // เจอกระดาษแล้ว → อ่านภาพต่อไปทันที · ยังไม่เจอ → เว้นจังหวะ ประหยัดแบต
  }, wait);
}
$('#scFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const img = new Image(); img.src = URL.createObjectURL(f); await img.decode().catch(() => {});
  if (!img.naturalWidth) return toast('เปิดรูปไม่ได้');
  const r = analyse(img, img.naturalWidth, img.naturalHeight, true);
  if (!r) toast('อ่านรูปนี้ไม่ได้ — ถ่ายให้เห็นสี่เหลี่ยมดำอย่างน้อย 3 มุม และเห็นหัวกระดาษ/QR ชัด ๆ', 4000);
};

/* ───────── อ่าน 1 ภาพ ─────────
   1) หาสี่เหลี่ยมดำ 4 มุมก่อน (เห็นชัดแม้ถือกล้องไกล) → 2) อ่าน QR จากภาพที่ยืดตรงแล้ว (ความละเอียดเต็ม)
   สำรอง: หา QR ทั้งภาพแบบเดิม · ถ้าเจอกระดาษแต่อ่าน QR ไม่ได้หลายเฟรม → อ่านต่อด้วยแบบของชุดนี้ (มีคำเตือน) */
let frameN = 0, qrMiss = 0;
/* ── อ่านสดแบบเร็ว (กระดาษแบบที่ 3) ──
   รวมความเข้มของช่องจากหลายภาพติดกัน แล้วตัดสินจากค่าเฉลี่ย: 2 ภาพแรกตรงกัน = ผ่านทันที · มือสั่น/รอยจาง = เฉลี่ยไม่เกิน 5 ภาพ (ข้อที่ก้ำกึ่งขึ้นป้ายให้ดู)
   held = แผ่นที่เพิ่งแสดงผลไป ยังค้างในกล้อง → ไม่ตรวจซ้ำจนกว่าจะเปลี่ยนแผ่น */
let trk = null, held = null, seenAt = 0;
const GONE = 700;
const parseQr = (t) => { const m = /^GCP([23]):([^:]+)(?::(\d+))?$/.exec(t || ''); return m && { ver: +m[1], pid: m[2], sid: m[3] || '' }; };
const sameSheet = (a, b) => (!a.id || !b.id || a.id === b.id) && a.answers.reduce((n, x, i) => n + (x !== b.answers[i]), 0) <= Math.max(2, a.answers.length * 0.1);
const mean = (s, n) => s.map((f) => f.map((v) => v / n)), plus = (s, f) => (s ? s.map((q, i) => q.map((v, k) => v + f[i][k])) : f.map((q) => q.slice()));
function liveV3(src, sw, sh, g, f) {
  const now = Date.now(), fmt = fmtOf(paper);
  if (now - seenAt > GONE) { trk = null; held = null; } seenAt = now;
  const r = readSheet3(g.gray, g.w, g.h, f, paper.nch, idLenOf(paper), fmt); if (!r.ok) return null;
  guide('ok');
  if (held && sameSheet(held, r)) { if (cur?.saved) hint('✅ บันทึกแล้ว — <b>เปลี่ยนแผ่นต่อไปได้เลย</b>'); return r; }
  if (trk && !sameSheet(trk.last, r)) trk = null;
  trk ||= { n: 0, miss: 0, qr: null, edge: new Set() };
  trk.n++; trk.last = r; trk.fills = plus(trk.fills, r.fills); trk.idF = plus(trk.idF, r.idFill); r.edge.forEach((i) => trk.edge.add(i));
  let qrTxt = null; if (!trk.qr) { qrTxt = readQrAt(src, sw, sh, f.H, g.k); trk.qr = parseQr(qrTxt); if (!trk.qr) trk.miss++; }
  overlay(f, g, sw, sh, !!trk.qr);
  if (qrTxt && !trk.qr) { hint('QR นี้ไม่ใช่กระดาษคำตอบของ Ghost Class'); guide('bad'); trk = null; return null; }
  if (trk.qr && trk.qr.pid !== PID) { hint('⚠️ กระดาษนี้เป็นของ <b>ชุดข้อสอบอื่น</b> — เปิดหน้าสแกนของชุดนั้นแทน'); guide('bad'); trk = null; return null; }
  const D = decide3(mean(trk.fills, trk.n), fmt === 'cross'), I = idFrom(mean(trk.idF, trk.n)), key = I.idRaw + '|' + D.answers.join(','), steady = trk.prev === key; trk.prev = key;
  if (!trk.qr && trk.miss < 6) { hint('✅ เจอกระดาษแล้ว — กำลังอ่าน QR… <b>ถือนิ่ง ๆ</b> หรือขยับเข้าใกล้อีกนิด'); guide('half'); return r; }
  if (!(steady && trk.n >= 2) && trk.n < 5) { hint(f.missing >= 0 ? '✅ อ่านได้จาก 3 มุม (มุมที่ถูกเย็บไม่ต้องเห็น)… ถือนิ่ง ๆ' : '✅ อ่านได้แล้ว… ถือนิ่ง ๆ'); return r; }
  const unsure = [...new Set([...D.unsure, ...r.unsure.filter((i) => r.answers[i] !== D.answers[i]), ...[...trk.edge].filter((i) => D.answers[i] === -1)])].sort((a, b) => a - b);
  const qr = trk.qr; held = { id: I.id, answers: D.answers }; trk = null;
  present(src, sw, sh, g, { H: r.H, ...D, ...I, unsure }, 3, qr?.sid || '', !qr, false);
  return r;
}
// ยืดภาพ + แสดงผล (ใช้ทั้งกล้องสดและรูปถ่าย)
function present(src, sw, sh, g, r, ver, qrSid, unverified, still) {
  let warp = null; try { warp = warpSheet(src, sw, sh, r.H, g.k); } catch (e) { console.warn(e); }   // ภาพกระดาษที่ยืดตรงแล้ว (ไว้วาดผลตรวจ)
  const sid = (qrSid && matchId(qrSid)) || matchId(r.id);
  showResult(sid, r.answers, still, { raw: r.idRaw, guess: sid ? '' : guessId(r.idRaw), unverified, crop: ver === 3 ? cropMM(g.gray, g.w, g.h, r.H, 15, 51, 195, 76.5, 3) : cropMM(g.gray, g.w, g.h, r.H, 20, 25.5, 168, 52, 3) }, { warp, ver, multi: r.multi, unsure: r.unsure });
}
// ฝนเลขขาด/ซ้ำ 1 หลัก แต่ตรงกับนักเรียนในรายชื่อเพียงคนเดียว → เสนอชื่อให้ครูกดยืนยัน (ไม่บันทึกเอง)
function guessId(raw) {
  const p = String(raw || ''), bad = (p.match(/[_?]/g) || []).length; if (bad !== 1 || p.length < 4) return '';
  const re = new RegExp('^' + p.replace(/[_?]/g, '\\d') + '$'), hit = Object.keys(paper.roster || {}).filter((k) => re.test(k));
  return hit.length === 1 ? hit[0] : '';
}
function analyse(src, sw, sh, still) {
  frameN++;
  const g = toGray(src, sw, sh, still ? 1800 : 1440);
  const f = findSheet(g.gray, g.w, g.h, still || frameN % 4 === 0 && !trk);
  if (!still && f.ok && f.rule && paper.sheetV === 3) return liveV3(src, sw, sh, g, f);
  let qtxt = null, whole = null;
  if (f.ok) qtxt = readQrAt(src, sw, sh, f.H, g.k);
  const v3q = /^GCP3:/.test(qtxt || '') || (!qtxt && paper.sheetV === 3);
  if (f.ok && v3q && !f.rule) f.ok = false, f.marks = 3;   // มุมที่เจออาจผิด (เช่น วงคำตอบที่ฝน) → ไม่อ่าน
  if (f.ok && !qtxt && paper.sheetV !== 3) f.weak = true;
  if (!qtxt && (still || !f.ok && frameN % 3 === 0)) {
    whole = window.jsQR?.(new Uint8ClampedArray(g.rgba.buffer), g.w, g.h, { inversionAttempts: 'dontInvert' }) || null;
    qtxt = whole?.data || null;
  }
  if (!still) overlay(f, g, sw, sh, !!qtxt);
  if (!f.ok && !whole) {
    if (!cur) hint(f.marks ? `เห็นสี่เหลี่ยมดำ ${f.marks}/4 มุม — ถอยกล้องให้เห็น <b>ทั้งแผ่น</b> (มุมที่ถูกเย็บไม่เห็นก็ได้ ขอให้เห็นอีก 3 มุม)` : 'ส่องกระดาษคำตอบให้เห็น <b>สี่เหลี่ยมดำอย่างน้อย 3 มุม</b>');
    guide(f.marks ? 'half' : ''); return null;
  }
  const m = qtxt && (/^GCP1:([^:]+):(\d+)$/.exec(qtxt) || /^GCP([23]):([^:]+)(?::(\d+))?$/.exec(qtxt));
  if (qtxt && !m) { hint('QR นี้ไม่ใช่กระดาษคำตอบของ Ghost Class'); guide('bad'); return null; }
  let ver, pid, unverified = false;
  if (m) { ver = m[0].startsWith('GCP1') ? 1 : +m[1]; pid = ver === 1 ? m[1] : m[2]; qrMiss = 0; }
  else {
    qrMiss++;
    if (paper.sheetV !== 3 || !f.ok || (!still && qrMiss < 6)) { if (!cur) hint('✅ เจอกระดาษแล้ว — กำลังอ่าน QR… <b>ถือนิ่ง ๆ</b> หรือขยับเข้าใกล้อีกนิด'); guide('half'); return null; }
    ver = paper.sheetV; pid = PID; unverified = true;
  }
  if (pid !== PID) { hint('⚠️ กระดาษนี้เป็นของ <b>ชุดข้อสอบอื่น</b> — เปิดหน้าสแกนของชุดนั้นแทน'); guide('bad'); return null; }
  let arg = f;
  if (!f.ok) { const L = whole.location; arg = [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner].map((c) => [c.x, c.y]); }
  const v2 = ver > 1;   // แผ่นเดียวทั้งห้อง (2 = กากบาท, 3 = ฝนวงกลม)
  const r = ver === 3 ? readSheet3(g.gray, g.w, g.h, arg, paper.nch, idLenOf(paper), fmtOf(paper)) : ver === 2 ? readSheet2(g.gray, g.w, g.h, arg, paper.nch, idLenOf(paper)) : readSheet(g.gray, g.w, g.h, arg, paper.nch);
  if (!r.ok) { hint(`เห็นสี่เหลี่ยมดำ ${r.marks || 0}/4 มุม — ถอยกล้องออกให้เห็น <b>ทั้งแผ่น</b>`); guide('half'); return null; }
  guide('ok');
  const sid = v2 ? matchId(r.id) : m[2], sig = (sid || '?' + r.idRaw) + '|' + r.answers.join(',');
  if (still) { same = 2; lastSig = sig; } else { same = sig === lastSig ? same + 1 : 1; lastSig = sig; }
  if (same < 2) { hint(f.missing >= 0 ? '✅ อ่านได้จาก 3 มุม (มุมที่ถูกเย็บไม่ต้องเห็น)… ถือนิ่ง ๆ อีกนิด' : '✅ อ่านได้แล้ว… ถือนิ่ง ๆ อีกนิด'); return r; }
  if (sig === savedSig) return r;                           // แผ่นเดิมที่บันทึกไปแล้ว
  if (v2) { held = { id: r.id, answers: r.answers }; present(src, sw, sh, g, r, ver, m?.[3] || '', unverified, still); return r; }
  let warp = null; try { warp = warpSheet(src, sw, sh, r.H, g.k); } catch (e) { console.warn(e); }
  showResult(sid, r.answers, still, null, { warp, ver, multi: r.multi });
  return r;
}
/* กรอบบนภาพกล้อง: เห็นว่าระบบจับอะไรได้แล้ว (เขียว = เจอทั้งแผ่น · ส้ม = เจอบางมุม) */
function overlay(f, g, sw, sh, qrOk) {
  const cv = $('#scOv'), cam = $('#scCam'); if (!cv || !cam) return;
  const ew = cam.clientWidth, eh = cam.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(ew * dpr) || cv.height !== Math.round(eh * dpr)) { cv.width = Math.round(ew * dpr); cv.height = Math.round(eh * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, ew, eh);
  const s = Math.max(ew / sw, eh / sh), ox = (ew - sw * s) / 2, oy = (eh - sh * s) / 2, P = ([x, y]) => [ox + x * g.k * s, oy + y * g.k * s];
  const poly = (pts, stroke, fill, lw = 3, dash = []) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p)))); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } c.setLineDash(dash); c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); c.setLineDash([]); };
  if (f.ok && !f.weak) {
    const H = f.H, rect = (x, y, w2, h2) => [[x, y], [x + w2, y], [x + w2, y + h2], [x, y + h2]].map(([u, v]) => H(u, v));
    poly(rect(0, 0, 210, 297), '#22C55E', 'rgba(34,197,94,.10)', 4);
    [[8, 8], [192, 8], [8, 279], [192, 279]].forEach(([x, y], i) => (i === f.missing ? poly(rect(x - 1.5, y - 1.5, 13, 13), '#F5A524', null, 3, [6, 5]) : poly(rect(x - 1.5, y - 1.5, 13, 13), '#22C55E', 'rgba(34,197,94,.35)', 3)));   // มุมที่ถูกเย็บ/บัง = เส้นประส้ม
    poly(rect(168, 20, 30, 30), qrOk ? '#22C55E' : '#F5A524', null, 3, qrOk ? [] : [6, 5]);
  } else {
    const big = (f.cands || []).filter((k) => k.area > (f.cands[0]?.area || 0) * 0.35).slice(0, 4);
    for (const k of big) { const r = Math.sqrt(k.area) * 0.8; poly([[k.x - r, k.y - r], [k.x + r, k.y - r], [k.x + r, k.y + r], [k.x - r, k.y + r]], '#F5A524', 'rgba(245,165,36,.25)', 3); }
  }
}
function clearOverlay() { const cv = $('#scOv'); cv?.getContext('2d').clearRect(0, 0, cv.width, cv.height); }
// เลขที่ฝน → เลขในรายชื่อ (ยอมให้ต่างกันที่เลข 0 นำหน้า)
function matchId(id) {
  if (!id) return '';
  if (paper.roster?.[id]) return id;
  const z = id.replace(/^0+/, '');
  return Object.keys(paper.roster || {}).find((k) => k.replace(/^0+/, '') === z) || '';
}
function hint(h) { $('#scHint').innerHTML = h; }
function guide(s) { $('#scGuide').className = 'sc-guide ' + s; }

/* ───────── ผลตรวจ ───────── */
const PTS = () => (+paper.pts === 0.5 ? 0.5 : 1), fmtS = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
function grade(ans) { return paper.key.reduce((a, k, i) => a + (k >= 0 && ans[i] === k ? 1 : 0), 0) * PTS(); }
const keyed = () => paper.key.filter((k) => k >= 0).length;
function showResult(sid, ans, still, v2, img) {
  const name = paper.roster?.[sid];
  cur = { sid, name: name || '', ans: ans.slice(), score: grade(ans), saved: false, unknown: !name, raw: v2?.raw || '', crop: v2?.crop || null, unverified: !!v2?.unverified, warp: img?.warp || null, ver: img?.ver || 3, multi: img?.multi || [], unsure: img?.unsure || [], guess: v2?.guess || '', drive: '' };
  sfx.pop(); if (navigator.vibrate) navigator.vibrate(50);
  drawResult();
  if (cur.unknown) { hint(v2 ? '⚠️ อ่านเลขประจำตัวที่ฝนไม่ได้/ไม่อยู่ในห้องนี้ — <b>เลือกชื่อ หรือพิมพ์เลขประจำตัว</b> แล้วบันทึก' : '⚠️ เลขประจำตัวนี้ไม่อยู่ในรายชื่อห้องของชุดนี้'); lockUntil = Date.now() + 600000; return; }
  const prev = results[sid];
  if ($('#scAuto').checked && (!prev || confirmReplace(prev))) save();
  else hint(prev ? 'แผ่นนี้เคยตรวจแล้ว — กด “บันทึกทับ” ถ้าต้องการแก้' : 'ตรวจแล้ว — กด “บันทึก”');
  lockUntil = Date.now() + (cur.ver === 3 ? 350 : 1800);   // แบบที่ 3 รู้ว่าแผ่นเดิมยังค้างอยู่ จึงไม่ต้องพักนาน
}
const confirmReplace = (prev) => prev && prev.ans && prev.ans.join(',') === cur.ans.join(',');   // ผลเหมือนเดิม = ไม่ต้องถาม
function drawResult() {
  if (!cur) return idle();
  const c = cur, kn = keyed(), pct = kn ? Math.round((c.score / (kn * PTS())) * 100) : 0, prev = results[c.sid];
  const who = c.name || (c.offRoster ? 'นอกรายชื่อห้องนี้ (พิมพ์เลขเอง)' : c.raw ? 'ยังไม่รู้ว่าเป็นใคร' : 'ไม่พบชื่อในห้องนี้');
  const canId = !!c.raw || c.unknown;
  $('#scResult').innerHTML = `<div class="sr-head ${c.unknown ? 'warn' : ''}">
      <div class="sr-who"><b>${esc(who)}</b><small>เลขประจำตัว ${esc(c.sid || (c.raw ? 'ที่ฝน: ' + c.raw.replace(/_/g, '·') : ''))}${c.sid && clsOf(c.sid) ? ' · ' + esc(clsOf(c.sid)) : ''}</small></div>
      <div class="sr-score ${c.score >= 10 ? 'pass' : 'fail'}"><b>${fmtS(c.score)}</b><small>/ ${kn < paper.n ? fmtS(kn * PTS()) + ' (มีเฉลย)' : fmtS(paper.n * PTS())} · ${pct}%</small></div></div>
    ${kn < paper.n ? `<div class="sr-nokey">🔑 ยังไม่ได้ใส่เฉลย ${paper.n - kn} ข้อ — บันทึกคำตอบไว้ก่อนได้ ใส่เฉลยภายหลังระบบจะตรวจใหม่ให้</div>` : ''}
    ${(() => { const d = c.ans.map((a, i) => (a === -2 ? i : -1)).filter((i) => i >= 0);
      return d.length ? `<div class="sr-dup">✋ ฝนเกิน 1 ตัวเลือก ${d.length} ข้อ — นับเป็นผิดทันที: ${d.map((i) => `ข้อ ${i + 1}${c.multi[i]?.length ? ' (' + c.multi[i].map((k) => TH[k]).join('+') + ')' : ''}`).join(', ')}</div>` : ''; })()}
    ${c.unsure.length ? `<div class="sr-uns">⚠️ ควรดู ${c.unsure.length} ข้อ (รอยจาง/ก้ำกึ่ง): ${c.unsure.map((i) => i + 1).join(', ')} — แตะข้อเพื่อแก้</div>` : ''}
    ${c.unknown && c.guess ? `<button type="button" class="btn gold sr-guess" id="srGuess">👤 น่าจะเป็น ${esc(c.guess)} ${esc(paper.roster[c.guess])} — กดเพื่อยืนยัน</button>` : ''}
    ${c.unverified ? '<div class="sr-nokey">⚠️ อ่าน QR ไม่ชัด — ระบบตรวจด้วยแบบของชุดนี้ ดูให้แน่ใจว่าเป็นกระดาษของชุด “' + esc(paper.title) + '”</div>' : ''}
    ${c.crop ? '<div class="sr-crop" title="ชื่อและเลขที่นักเรียนเขียน — ดูให้ตรงกับชื่อด้านบน"></div>' : ''}
    ${c.raw ? `<label class="sr-pick"><span>${c.unknown ? '👉 เลือกนักเรียน' : 'ไม่ใช่คนนี้? เปลี่ยน'}</span><select id="srPick"><option value="">— เลือกจากรายชื่อ —</option>${Object.entries(paper.roster || {}).sort((a, b) => (!!results[a[0]] - !!results[b[0]]) || a[0].localeCompare(b[0])).map(([s, nm]) => `<option value="${esc(s)}" ${s === c.sid ? 'selected' : ''}>${results[s] ? '✅ ' : ''}${esc(s)} ${esc(nm)}${clsOf(s) ? ' (' + esc(clsOf(s)) + ')' : ''}</option>`).join('')}</select></label>` : ''}
    ${canId ? `<form class="sr-type ${c.unknown ? 'need' : ''}" id="srType"><span>${c.unknown ? '⌨️ หรือพิมพ์เลขประจำตัว' : '⌨️ พิมพ์เลขประจำตัวเอง'}</span><input id="srId" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="เช่น 15108" value="${c.offRoster ? esc(c.sid) : ''}"><button class="btn light sm" type="submit">ใช้เลขนี้</button></form>` : ''}
    <div class="sr-state">${c.saved ? '✅ บันทึกแล้ว — ส่องแผ่นต่อไปได้เลย' : prev ? '🔁 เคยตรวจแล้ว (' + prev.score + ' คะแนน)' : '⏳ ยังไม่บันทึก'}</div>
    ${c.warp ? `<figure class="sr-img" title="แตะเพื่อดูภาพใหญ่"></figure>${driveLine(c)}` : ''}
    <p class="sr-tip">แตะข้อเพื่อแก้คำตอบที่อ่านผิด (ก → ข → … → ว่าง)</p>
    <div class="sr-grid">${c.ans.map((a, i) => { const k = paper.key[i], ok = k >= 0 && a === k;
      return `<button class="sr-q ${k < 0 ? 'nk' : ok ? 'ok' : a === -1 ? 'blank' : a === -2 ? 'dup' : 'bad'}${c.unsure.includes(i) ? ' us' : ''}" data-q="${i}"><i>${i + 1}</i><b>${a >= 0 ? TH[a] : a === -2 ? (c.multi[i]?.length ? c.multi[i].map((k) => TH[k]).join('+') : 'ซ้ำ') : '–'}</b>${ok || k < 0 ? '' : `<small>เฉลย ${TH[k]}</small>`}</button>`; }).join('')}</div>
    <div class="sr-acts">${c.unknown ? '' : `<button class="btn ${c.saved ? 'light' : 'gold'} big" id="srSave">${c.saved ? '💾 บันทึกอีกครั้ง' : prev ? '💾 บันทึกทับ' : '💾 บันทึก'}</button>`}<button class="btn light big" id="srNext">ถัดไป ›</button></div>`;
  $('#srSave') && ($('#srSave').onclick = save);
  if (c.crop) $('#scResult .sr-crop').append(c.crop);
  if (c.warp) {
    const fig = $('#scResult .sr-img'); fig.append(marked(c)); fig.onclick = () => bigImage(c);
    $('#srDrive') && ($('#srDrive').onclick = () => toDrive(c));
    $('#srDl') && ($('#srDl').onclick = () => download(c));
    $('#srDset') && ($('#srDset').onclick = openDrive);
  }
  const pickSid = (s) => {
    c.sid = s; c.name = paper.roster[s]; c.unknown = false; c.offRoster = false; c.saved = false; c.picked = true; staleDrive(c); sfx.tap(); drawResult();
    hint(results[s] ? 'คนนี้เคยตรวจแล้ว — กด “บันทึกทับ” ถ้าต้องการแก้' : 'เลือกแล้ว — กด “บันทึก”');
  };
  $('#srGuess') && ($('#srGuess').onclick = () => { pickSid(c.guess); save(); });
  $('#srPick') && ($('#srPick').onchange = (e) => { if (e.target.value) pickSid(e.target.value); });
  $('#srType') && ($('#srType').onsubmit = (e) => {
    e.preventDefault();
    const v = $('#srId').value.replace(/\D/g, '').slice(0, 10);
    if (!v) { toast('พิมพ์เลขประจำตัวนักเรียน (ตัวเลข)'); return $('#srId').focus(); }
    const s = matchId(v);
    if (s) return pickSid(s);
    c.sid = v; c.name = ''; c.unknown = false; c.offRoster = true; c.saved = false; c.picked = true; staleDrive(c); sfx.tap(); drawResult();
    hint(`ใช้เลข <b>${esc(v)}</b> (ไม่อยู่ในรายชื่อห้องนี้) — กด “บันทึก” · ภาพจะใช้ชื่อไฟล์ ${esc(fileName(v))}`);
  });
  $('#srNext').onclick = () => { cur = null; lastSig = ''; same = 0; lockUntil = 0; idle(); };   // แผ่นที่เพิ่งบันทึกยังค้างในกล้องได้ ไม่บันทึกซ้ำ
  $('#scResult').querySelector('.sr-grid').onclick = (e) => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const i = +b.dataset.q, nc = paper.nch[i] || 4, a = c.ans[i];
    c.ans[i] = a === -1 || a === -2 ? 0 : a + 1 >= nc ? -1 : a + 1;
    c.score = grade(c.ans); c.saved = false; c.edited = true; c.unsure = c.unsure.filter((x) => x !== i); staleDrive(c); sfx.tap(); drawResult();
  };
}
async function save() {
  if (!cur || cur.unknown) return;
  unlock();
  const c = cur;
  try {
    const rec = { sid: c.sid, name: c.name, ans: c.ans, score: c.score, at: Date.now(), ...(c.edited ? { edited: true } : {}), ...(c.picked ? { picked: true } : {}), ...(c.offRoster ? { offRoster: true } : {}) };
    const p = WQ.set(RES() + c.sid, rec); results = { ...results, [c.sid]: rec }; count();   // เก็บลงเครื่องทันที ไม่ต้องรอเน็ต
    p.then((ok) => { if (!ok) { results = { ...results, [c.sid]: { ...rec, pending: true } }; toast('เน็ตไม่ดี เก็บคะแนนไว้ในเครื่องแล้ว จะส่งให้เอง', 3000); } });
    c.saved = true; savedSig = lastSig; lockUntil = Date.now() + (c.ver === 3 ? 350 : 1800); sfx.correct(); drawResult(); hint('✅ บันทึกแล้ว — ส่องแผ่นต่อไปได้เลย');
    if (drv.auto && drv.api && c.warp && c.drive !== 'ok') toDrive(c);   // อยู่ในคิวแล้ว = แทนที่ด้วยภาพล่าสุด
  } catch (e) { console.error(e); toast('บันทึกไม่สำเร็จ — ตรวจอินเทอร์เน็ต', 4000); }
}

/* ───────── ภาพผลตรวจ + Google Drive ───────── */
function marked(c) {
  const sig = sigOf(c);
  if (c.mk?.sig !== sig) c.mk = { sig, cv: renderMarked(c.warp, { ver: c.ver, fmt: fmtOf(paper), nch: paper.nch, idLen: idLenOf(paper), key: paper.key, ans: c.ans, multi: c.multi, pts: PTS(), score: c.score, sid: c.sid, name: c.name, cls: c.sid ? clsOf(c.sid) : '', title: paper.title }) };
  return c.mk.cv;
}
const sigOf = (c) => [c.sid, c.name, c.ans.join(','), paper.key.join(',')].join('|');
function staleDrive(c) { if (c.drive === 'ok' || c.drive === 'err') c.drive = 'stale'; }
function driveLine(c) {
  const fn = c.sid ? fileName(c.sid) : '', f = folderName(drv);
  const st = !drv.api ? `☁️ ยังไม่ได้เชื่อม Google Drive <button class="lnk" id="srDset" type="button">ตั้งค่า</button>`
    : c.drive === 'saving' ? '☁️ กำลังบันทึกภาพลง Drive…'
    : c.drive === 'queued' ? `☁️ อยู่ในคิวรอส่งลง Drive (${esc(c.driveFile || fn)}) — สแกนแผ่นต่อไปได้เลย`
    : c.drive === 'retry' ? `⏳ ส่งไม่สำเร็จ (${esc(c.driveErr || '')}) — ระบบจะลองส่งใหม่เอง`
    : c.drive === 'ok' ? `☁️ บันทึกลง Drive แล้ว: <b>${esc(c.driveFile || fn)}</b>${c.driveUrl ? ` · <a href="${esc(c.driveUrl)}" target="_blank" rel="noopener">เปิดดู</a>` : ''}`
    : c.drive === 'err' ? `⚠️ บันทึกลง Drive ไม่สำเร็จ: ${esc(c.driveErr || '')}`
    : c.drive === 'stale' ? '✏️ แก้ไขแล้ว — กดบันทึกภาพลง Drive อีกครั้ง'
    : c.sid ? `☁️ จะบันทึกเป็น <b>${esc(fn)}</b> ในโฟลเดอร์ “${esc(f)}”` : '☁️ ต้องมีเลขประจำตัวก่อน จึงบันทึกภาพลง Drive ได้';
  return `<div class="sr-drive ${c.drive}"><p>${st}</p><div class="sr-dacts"><button class="btn ${c.drive === 'ok' ? 'light' : 'green'} sm" id="srDrive" ${!c.sid || ['saving', 'queued', 'retry'].includes(c.drive) ? 'disabled' : ''}>☁️ ${c.drive === 'ok' ? 'บันทึกลง Drive อีกครั้ง' : 'บันทึกภาพลง Drive'}</button><button class="btn light sm" id="srDl">⬇️ ดาวน์โหลดภาพ</button></div></div>`;
}
/* คิวส่งภาพลง Drive: ส่งทีละรูปตามลำดับ (ไม่แย่งกันที่ Apps Script) · ส่งไม่สำเร็จ → ลองใหม่เอง (รอ 3, 6, 12 … สูงสุด 60 วิ)
   เน็ตหลุด → พักคิว แล้วส่งต่อเองเมื่อเน็ตกลับมา · ภาพเก็บในคิวตั้งแต่ตอนกดบันทึก (แก้คำตอบทีหลัง = เข้าคิวใหม่แทนอันเดิม) */
const queue = []; let qBusy = false, qTimer = null, qWait = 0, qErr = '';
const PERM = /ชื่อไฟล์ไม่ถูกต้อง|ไม่รู้จักคำสั่ง|ข้อมูลไม่ถูกต้อง/;
async function toDrive(c) {
  if (!c?.warp) return;
  if (!c.sid) { toast('พิมพ์เลขประจำตัวนักเรียนก่อน'); return $('#srId')?.focus(); }
  if (!drv.api) return openDrive();
  const blob = await toBlob(marked(c)), job = { c, sig: sigOf(c), name: fileName(c.sid, blob.type), folder: folderName(drv), blob, tries: 0 };
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].c === c && !queue[i].busy) queue.splice(i, 1);   // แทนอันเดิมที่ยังไม่ได้ส่ง
  queue.push(job); c.drive = 'queued'; c.driveFile = job.name;
  if (cur === c) drawResult();
  qBadge(); pump();
}
function pump(now) {
  if (now) { clearTimeout(qTimer); qTimer = null; qWait = 0; }
  if (qBusy || qTimer || !queue.length) return qBadge();
  if (!navigator.onLine) { qErr = 'ไม่มีอินเทอร์เน็ต'; return qBadge(); }   // รอ event 'online'
  const job = queue[0]; job.busy = true; qBusy = true;
  const c = job.c; c.drive = 'saving'; if (cur === c) drawResult(); qBadge();
  (async () => {
    try {
      const tok = DB.mode === 'firebase' ? await DB.user().getIdToken() : 'local-test';
      const j = await driveSave(drv.api, tok, { folder: job.folder, name: job.name, blob: job.blob });
      queue.shift(); qWait = 0; qErr = '';
      c.driveUrl = j.url || ''; c.driveFile = job.name;
      c.drive = queue.some((q) => q.c === c) ? 'queued' : sigOf(c) === job.sig ? 'ok' : 'stale';
    } catch (e) {
      console.warn(e); job.busy = false; job.tries++;
      const msg = e.message === 'Failed to fetch' ? 'เชื่อมต่อไม่ได้' : e.message || 'ไม่ทราบสาเหตุ';
      if (PERM.test(msg)) { queue.shift(); c.drive = 'err'; c.driveErr = msg; toast(`⚠️ บันทึกภาพ ${c.sid} ลง Drive ไม่ได้: ${msg}`, 5000); }
      else { c.drive = 'retry'; c.driveErr = msg; qErr = msg; qWait = Math.min(60, 3 * 2 ** Math.min(5, job.tries - 1)); qTimer = setTimeout(() => { qTimer = null; pump(); }, qWait * 1000); }
    }
    qBusy = false; if (cur === c) drawResult(); pump();
  })();
}
function qBadge() {
  const b = $('#scQueue'); if (!b) return;
  const n = queue.length;
  b.hidden = !n;
  b.className = 'btn sm sc-queue' + (qErr ? ' warn' : '');
  b.textContent = !n ? '' : qErr ? `⏳ รอส่ง ${n} รูป · ${qErr.length > 24 ? qErr.slice(0, 24) + '…' : qErr}` : `☁️ กำลังส่ง ${n} รูป`;
  b.title = qErr ? `ส่งไม่สำเร็จ: ${qErr} — ${qWait ? `จะลองใหม่ใน ${qWait} วินาที · ` : ''}แตะเพื่อลองส่งตอนนี้` : 'ภาพที่รอส่งลง Google Drive';
}
$('#scQueue').onclick = () => { if (!queue.length) return; if (qErr) toast('กำลังลองส่งใหม่…'); else toast(`รอส่งอีก ${queue.length} รูป: ${queue.map((q) => q.name).join(', ')}`, 4000); pump(true); };
addEventListener('online', () => { qErr = ''; pump(true); });
addEventListener('offline', () => { qErr = 'ไม่มีอินเทอร์เน็ต'; qBadge(); });
addEventListener('beforeunload', (e) => { if (queue.length) { e.preventDefault(); e.returnValue = ''; } });   // เตือนก่อนปิดหน้า ถ้ายังมีรูปค้างส่ง
async function download(c) {
  const blob = await toBlob(marked(c)), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = c.sid ? fileName(c.sid, blob.type) : `ผลตรวจ-${Date.now()}.jpg`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function bigImage(c) {
  const d = $('#imgDlg'); d.innerHTML = `<div class="sc-dhead"><b>ภาพผลตรวจ ${esc(c.sid || '')}</b><button class="btn light sm" id="imX">ปิด ✕</button></div><div class="sc-big"><img alt="ภาพกระดาษคำตอบที่ตรวจแล้ว" src="${marked(c).toDataURL('image/jpeg', 0.9)}"></div>`;
  d.showModal(); $('#imX').onclick = () => d.close();
}

// ค่าตั้ง Drive: ลิงก์ Apps Script (เก็บใน Firebase ของครูด้วย ใช้ได้ทุกเครื่อง) · รายวิชา/ภาคเรียน/ปี จำแยกตามชุดข้อสอบ
const DKEY = 'gc_scan_drive';
let drv = { api: '', auto: true, subj: '', term: '1', year: '' };
const dread = () => { try { return JSON.parse(localStorage.getItem(DKEY)) || {}; } catch { return {}; } };
function loadDrive() {
  const g = dread(), per = g.p?.[PID] || {};
  drv = { api: g.api || '', auto: g.auto !== false, subj: per.subj ?? (paper.subject || g.subj || ''), term: per.term ?? (paper.term || g.term || '1'), year: per.year ?? (paper.year || g.year || '') };
  DB.get(`quiz/banks/${me}/settings/scanDriveApi`).then((u) => { if (u && u !== drv.api) { drv.api = u; keepDrive(); if (cur) drawResult(); } }).catch(() => {});
}
function keepDrive() {
  const g = dread(); g.api = drv.api; g.auto = drv.auto; g.subj = drv.subj; g.term = drv.term; g.year = drv.year;
  g.p = { ...(g.p || {}), [PID]: { subj: drv.subj, term: drv.term, year: drv.year } };
  try { localStorage.setItem(DKEY, JSON.stringify(g)); } catch {}
}
const apiOk = (u) => /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(u);
function openDrive() {
  const d = $('#driveDlg');
  d.innerHTML = `<form method="dialog" id="dvForm"><div class="sc-dhead"><b>☁️ บันทึกภาพลง Google Drive</b><button class="btn light sm" value="x" formnovalidate>ปิด ✕</button></div>
    <p class="muted">ภาพที่ตรวจแล้วจะถูกบันทึกในโฟลเดอร์ (ใน “ไดรฟ์ของฉัน”) ตั้งชื่อไฟล์ตามเลขประจำตัวนักเรียน</p>
    <label class="dv-f"><span>รายวิชา</span><input id="dvSubj" maxlength="60" value="${esc(drv.subj)}" placeholder="เช่น ประวัติศาสตร์สากล"></label>
    <div class="dv-row"><label class="dv-f"><span>ภาคเรียน</span><select id="dvTerm">${[['1', 'ภาคเรียนที่ 1'], ['2', 'ภาคเรียนที่ 2'], ['3', 'ภาคเรียนฤดูร้อน']].map(([v, t]) => `<option value="${v}" ${drv.term === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="dv-f"><span>ปีการศึกษา</span><input id="dvYear" inputmode="numeric" maxlength="4" value="${esc(drv.year)}" placeholder="2569"></label></div>
    <div class="dv-prev">📁 <b id="dvFold"></b><small>ตัวอย่างชื่อไฟล์: 15108.jpg</small></div>
    <label class="dv-chk"><input type="checkbox" id="dvAuto" ${drv.auto ? 'checked' : ''}> บันทึกภาพลง Drive อัตโนมัติทุกครั้งที่บันทึกคะแนน</label>
    <details class="dv-api" ${drv.api ? '' : 'open'}><summary>🔗 การเชื่อมต่อ (ตั้งครั้งเดียว) ${drv.api ? '— เชื่อมแล้ว ✅' : '— ยังไม่ได้ตั้ง'}</summary>
      <p class="muted">วางลิงก์ Web app ของ Apps Script “ScanDrive” (ลงท้ายด้วย <code>/exec</code>) · <a href="https://github.com/tanaphon-create/quiz-live/blob/main/apps-script/README.md" target="_blank" rel="noopener">วิธีติดตั้งทีละขั้น</a></p>
      <input id="dvApi" class="dv-url" value="${esc(drv.api)}" placeholder="https://script.google.com/macros/s/…/exec">
      <button class="btn light sm" type="button" id="dvTest">ทดสอบการเชื่อมต่อ</button> <small id="dvMsg"></small></details>
    <button class="btn gold big dv-save" value="ok" id="dvOk">💾 บันทึกค่า</button></form>`;
  const prev = () => { $('#dvFold').textContent = folderName({ subj: $('#dvSubj').value, term: $('#dvTerm').value, year: $('#dvYear').value }); };
  ['dvSubj', 'dvTerm', 'dvYear'].forEach((id) => ($('#' + id).oninput = prev)); prev();
  $('#dvTest').onclick = async () => {
    const u = $('#dvApi').value.trim(); if (!apiOk(u)) { $('#dvMsg').textContent = '❌ ลิงก์ไม่ถูกต้อง ต้องเป็น https://script.google.com/macros/s/…/exec'; return; }
    $('#dvMsg').textContent = 'กำลังทดสอบ…';
    try { const tok = DB.mode === 'firebase' ? await DB.user().getIdToken() : 'local-test', j = await drivePing(u, tok); $('#dvMsg').textContent = j.ok ? `✅ เชื่อมต่อได้ (บันทึกลง Drive ของ ${j.email || 'ครู'})` : '❌ ' + (j.error || 'เชื่อมต่อไม่ได้'); }
    catch (e) { $('#dvMsg').textContent = '❌ เชื่อมต่อไม่ได้ — ตรวจว่า Deploy เป็น Web app และตั้ง Who has access: Anyone'; }
  };
  $('#dvOk').onclick = (e) => {
    const u = $('#dvApi').value.trim();
    if (u && !apiOk(u)) { e.preventDefault(); $('#dvApi').closest('details').open = true; $('#dvMsg').textContent = '❌ ลิงก์ไม่ถูกต้อง ต้องเป็น https://script.google.com/macros/s/…/exec'; return; }
    const changed = u !== drv.api;
    drv = { api: u, auto: $('#dvAuto').checked, subj: $('#dvSubj').value.trim(), term: $('#dvTerm').value, year: $('#dvYear').value.replace(/\D/g, '').slice(0, 4) };
    keepDrive(); if (changed) DB.set(`quiz/banks/${me}/settings/scanDriveApi`, u || null).catch(() => {});
    toast('บันทึกค่าแล้ว'); if (cur) drawResult();
  };
  d.showModal();
}
$('#scDrive').onclick = () => { if (paper) openDrive(); };
function idle() {
  if (!paper) return;
  const ids = activeIds(), left = ids.filter((s) => !results[s]).length, by = {};
  for (const s of ids) { const c = clsOf(s) || paper.className || 'ห้อง'; (by[c] ||= [0, 0])[1]++; if (results[s]) by[c][0]++; }
  const cls = `<div class="hb-cls">${Object.entries(by).sort((a, b) => a[0].localeCompare(b[0], 'th', { numeric: true })).map(([c, [d, t]]) => `<span class="${d >= t ? 'ok' : ''}">${esc(c)} <b>${d}/${t}</b></span>`).join('')}</div>`;
  $('#scResult').innerHTML = ids.length && !left
    ? `<div class="sr-idle"><img src="img/g3/trophy.webp?v=20261223b" alt="" width="130" height="130"><b>ตรวจครบทุกคนแล้ว</b>${cls}<button type="button" class="hb-go" id="scBook2">ส่งคะแนนเข้าสมุดคะแนน</button></div>`
    : `<div class="sr-idle"><img src="img/g3/scan.webp?v=20261223b" alt="" width="110" height="110"><b>ส่องกระดาษคำตอบทีละแผ่น</b><p>วางบนโต๊ะที่สว่าง ให้เห็นทั้งแผ่น ระบบอ่านเลขประจำตัว ตรวจ และบันทึกให้เอง</p><small>เหลืออีก ${left} คน</small>${cls}</div>`;
  $('#scBook2') && ($('#scBook2').onclick = () => $('#scBook').click());
}

/* ───────── รายชื่อ / เช็คชื่อ ───────── */
$('#scCount').onclick = () => {
  if (!paper) return;
  const list = activeIds().map((s) => [s, paper.roster[s]]).sort((a, b) => clsOf(a[0]).localeCompare(clsOf(b[0]), 'th', { numeric: true }) || a[0].localeCompare(b[0]));
  $('#rosterBody').innerHTML = `<div class="sc-dhead"><b>✅ เช็คชื่อ · ${esc(paper.className)}</b><button class="btn light sm" id="rsX">ปิด ✕</button></div>
    <p class="muted">ตรวจแล้ว ${doneN()} จาก ${list.length} คน</p>
    <ul class="sc-roster">${list.map(([sid, nm]) => { const r = results[sid]; return `<li class="${r ? 'ok' : ''}"><span>${r ? '✅' : '⬜'}</span><small>${clsOf(sid) ? esc(clsOf(sid)) + ' · ' : ''}${esc(sid)}</small><b>${esc(nm)}</b><em class="${r ? ((+r.score || 0) >= 10 ? 'pass' : 'fail') : ''}">${r ? fmtS(+r.score || 0) + '/' + fmtS(paper.n * PTS()) + ((+r.score || 0) >= 10 ? ' · ผ่าน' : ' · ไม่ผ่าน') : ''}</em></li>`; }).join('')}</ul>`;
  $('#rosterDlg').showModal(); $('#rsX').onclick = () => $('#rosterDlg').close();
};

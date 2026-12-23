// หน้าแรก Ghost Class: เวทีผีน้อย 3 มิติ ปัดเปลี่ยนหมวด แต่ละหมวดมีลิงก์เข้าเครื่องมือโดยตรง
const V = '20261223a';
const $ = (s) => document.querySelector(s);
const C = (bg, bg2, ink, acc, on, word, paper) => ({ bg, bg2, ink, acc, on, word, paper });
const SB = '../score-book/';
// links: [ชื่อ, คำอธิบาย, ลิงก์, ไม่ต้องล็อกอิน]
export const SCENES = [
  { id: 'book', nav: 'สมุดคะแนน', word: 'คะแนน', name: 'สมุดคะแนน', sub: 'กรอกคะแนนและเช็คชื่อ บันทึกลง Google Sheet ให้เอง', c: C('#5B3DF5', '#7C62FF', '#ffffff', '#FFD54A', '#2A1A00', '#7F67FF', '#F3F0FF'),
    ghost: { hold: 'book', mood: 'happy', size: 1.05 }, bits: ['chart', 'calendar', 'pencil', 'star', 'clip'],
    links: [['เปิดสมุดคะแนน', 'กรอกคะแนน เช็คชื่อ สุ่มชื่อ จัดกลุ่ม', SB], ['หน้าดูคะแนนของนักเรียน', 'นักเรียนพิมพ์เลขประจำตัว', SB + 'student.html', 1]] },
  { id: 'term', nav: 'กลางภาค ปลายภาค', word: 'สอบใหญ่', name: 'สอบกลางภาค ปลายภาค', sub: 'สร้างข้อสอบ ตรวจ และส่งคะแนนที่เดียว', c: C('#0E6B52', '#1F9674', '#ffffff', '#FFDC6B', '#0B2A1E', '#1E8D6D', '#ECF9F2'),
    ghost: { hold: 'paper', cap: true, size: 1.05 }, bits: ['medal', 'clock', 'pencil', 'cert', 'shield'],
    links: [['สอบกลางภาค', 'ข้อสอบกระดาษและห้องสอบออนไลน์', 'exam.html?kind=mid'], ['สอบปลายภาค', 'ข้อสอบกระดาษและห้องสอบออนไลน์', 'exam.html?kind=final'], ['สแกนตรวจกระดาษสอบ', 'ใช้กล้องมือถือ ส่งเข้าสมุดคะแนนได้เลย', 'scan.html?kind=term']] },
  { id: 'exam', nav: 'สอบนอกตาราง', word: 'สอบ', name: 'สอบนอกตาราง', sub: 'สอบย่อยออนไลน์ สุ่มข้อ ล็อกหน้าจอ และตรวจให้', c: C('#C9205F', '#E84C88', '#ffffff', '#FFE07A', '#3A0A1E', '#E2477F', '#FFF0F5'),
    ghost: { hold: 'laptop', size: 1.25 }, bits: ['phone', 'clock', 'bulb', 'shield', 'clip'],
    links: [['เปิดห้องสอบ', 'เลือกชุดข้อสอบแล้วรับ PIN', 'exam.html?kind=quiz&tab=open'], ['ห้องสอบและผลคะแนน', 'คุมสอบสด ดูผล ส่งคะแนน', 'exam.html?kind=quiz&tab=rooms'], ['คลังข้อสอบ', 'สร้างและแก้ชุดข้อสอบ', 'exam.html?kind=quiz&tab=bank'], ['ข้อสอบกระดาษ', 'พิมพ์กระดาษคำตอบ สอบย่อย', 'exam.html?kind=quiz&tab=paper']] },
  { id: 'scan', nav: 'สแกน', word: 'สแกน', name: 'สแกนตรวจข้อสอบ', sub: 'ส่องกล้องที่กระดาษ เห็นข้อถูกข้อผิดและคะแนนทันที', c: C('#0B5BC0', '#2F86EE', '#ffffff', '#FFD54A', '#2A1A00', '#2C7EE0', '#EDF5FF'),
    ghost: { hold: 'lens', size: 1.1, tilt: 0.2 }, bits: ['paper', 'camera', 'pencil', 'phone', 'medal'],
    links: [['ตรวจกระดาษคำตอบ', 'เลือกชุดข้อสอบแล้วเปิดกล้อง', 'scan.html'], ['ตรวจกระดาษแถบน้ำตาล', 'กากบาทด้วยปากกา เลือกตามเลขที่', 'xscan.html'], ['สแกนเอกสารเป็น PDF', 'ถ่ายหลายหน้า จัดให้ตรง', 'docscan.html', 1]] },
  { id: 'teach', nav: 'สอนในห้อง', word: 'ห้องเรียน', name: 'สอนในห้องเรียน', sub: 'เปิดบนจอโปรเจกเตอร์ นักเรียนร่วมด้วยมือถือ', c: C('#FFC42E', '#FFD564', '#3A2200', '#4A1FB8', '#ffffff', '#FFE293', '#FFF9E8'),
    ghost: { hold: 'pad', size: 1.15 }, bits: ['abc', 'chat', 'wheel', 'trophy', 'bell'],
    links: [['เกมคำถาม', 'แข่งตอบเรียลไทม์บนจอ', 'host.html'], ['โหมดห้องเรียน', 'ตอบ ABCD เป็นกลุ่ม กดแข่ง', 'live.html'], ['โหมดจัดการเรียนรู้', 'ถามตอบสด เมฆคำ ให้คะแนน', 'learn.html'], ['วงล้อมหาสนุก', 'สุ่มชื่อด้วยวงล้อ', 'wheel.html']] },
  { id: 'student', nav: 'นักเรียน', word: 'นักเรียน', name: 'สำหรับนักเรียน', sub: 'ใส่ PIN จากจอครูได้เลย ไม่ต้องล็อกอิน', c: C('#FF7A45', '#FF9A6B', '#331200', '#4A1F8F', '#ffffff', '#FFA47A', '#FFF4EC'),
    ghost: { hold: 'phone', mood: 'happy', wave: true, size: 1.1 }, bits: ['star', 'pad', 'bulb', 'abc', 'trophy'],
    links: [['เข้าร่วมเกม', '', 'play.html', 1], ['ทำข้อสอบ', '', 'take.html', 1], ['ห้องเรียนสด', '', 'buzz.html', 1], ['ร่วมตอบ', '', 'lq.html', 1], ['ลงชื่อในวงล้อ', '', 'wq.html', 1], ['ดูคะแนนของฉัน', '', SB + 'student.html', 1]] },
];
const HI = { christmas: 'สุขสันต์วันคริสต์มาส', thai: 'ร่วมใส่ผ้าไทย', night: 'ราตรีสวัสดิ์' };
const img = (id) => `img/g3/${id}.webp?v=${V}`;
const go1 = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const rows = (s) => s.links.map(([n, d, h, free]) => `<li><a href="${h}"${free ? '' : ' data-t'}><span><b>${n}</b>${d ? `<small>${d}</small>` : ''}</span>${go1}</a></li>`).join('');
const stage = $('#stage'), word = $('#word'), info = $('#info'), panel = $('#panel'), nav = $('#nav'), thumbs = $('#thumbs'), hero = $('#hero');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let cur = 0, S3 = null;

function fit() {   // คำยักษ์พอดีจอ
  const s = word.lastElementChild; if (!s) return; word.style.fontSize = '100px';
  word.style.fontSize = Math.min(stage.clientWidth * 0.94 / (s.offsetWidth || 1) * 100, stage.clientHeight * 0.5) + 'px';
}
export function go(i, dir = 0) {
  cur = (i + SCENES.length) % SCENES.length; const s = SCENES[cur], root = document.body;
  for (const [k, v] of Object.entries(s.c)) root.style.setProperty('--' + k, v);
  if (!root.classList.contains('on')) { getComputedStyle(root).backgroundColor; root.classList.add('on'); }
  document.querySelector('meta[name=theme-color]').content = s.c.bg;
  [...word.children].forEach((o) => { if (!dir || calm) return o.remove(); o.className = 'bye'; setTimeout(() => o.remove(), 420); });
  const w = document.createElement('span'); w.textContent = s.word; if (dir) w.className = 'hey'; word.style.setProperty('--d', dir || 1); word.append(w); fit();
  info.innerHTML = `<h1>${s.name.split(' ').map((x) => `<span>${x}</span>`).join(' ')}</h1><p>${s.sub}</p>`; panel.innerHTML = rows(s); panel.className = s.links.length > 4 ? 'two' : '';
  for (const b of [info, panel]) { b.style.setProperty('--d', dir || 1); if (dir) { b.classList.remove('sl'); void b.offsetWidth; b.classList.add('sl'); } }
  nav.querySelectorAll('button').forEach((b, n) => { b.setAttribute('aria-current', n === cur); });
  thumbs.querySelectorAll('button').forEach((b, n) => b.setAttribute('aria-current', n === cur));
  if (S3) S3.show(s.id, dir); else { hero.innerHTML = `<img src="${img(s.id)}" alt="" draggable="false">`; }
  if (dir) { try { localStorage.setItem('gc_scene', s.id); } catch {} }
}
const jump = (i) => { if (i !== cur) go(i, i > cur ? 1 : -1); };

async function load3d() {
  try {
    const { createStage } = await import(`./stage3d.js?v=${V}`);
    const st = await createStage(hero, SCENES);
    st.fest(document.documentElement.dataset.fest); st.show(SCENES[cur].id, 0); S3 = st;
    hero.querySelector('img')?.remove(); hero.classList.add('is3d'); st.warm();
    hero.addEventListener('stage-lost', () => { S3 = null; hero.classList.remove('is3d'); go(cur); });   // การ์ดจอหลุด → ใช้ภาพนิ่ง
  } catch (e) { console.info('ใช้ภาพนิ่งแทน 3D:', e?.message || e); }
}

export function initHome({ enter } = {}) {
  nav.innerHTML = SCENES.map((s, i) => `<button type="button" data-i="${i}">${s.nav}</button>`).join('');
  thumbs.innerHTML = SCENES.map((s, i) => `<button type="button" data-i="${i}" aria-label="${s.name}" title="${s.name}" style="--c:${s.c.bg}"><img src="${img(s.id)}" alt="" width="58" height="58" draggable="false"></button>`).join('');
  $('#groups').innerHTML = SCENES.map((s) => `<section class="grp" style="--c:${s.c.bg};--i:${s.c.ink}"><h3><img src="${img(s.id)}" alt="" width="64" height="64" loading="lazy">${s.name}</h3><ul>${rows(s)}</ul></section>`).join('');
  let first = 0; try { first = Math.max(0, SCENES.findIndex((s) => s.id === localStorage.getItem('gc_scene'))); } catch {}
  go(first);
  for (const b of [nav, thumbs]) b.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (t) jump(+t.dataset.i); });
  document.addEventListener('click', (e) => { const a = e.target.closest('a[data-t]'); if (a) enter?.(e, a.href); });
  $('#prev').onclick = () => go(cur - 1, -1); $('#next').onclick = () => go(cur + 1, 1);

  let id = null, x0 = 0, y0 = 0, t0 = 0, dx = 0, on = false;
  const end = (ok) => {
    if (id === null) return; id = null; const d = dx, fast = Math.abs(d) / Math.max(1, performance.now() - t0) > 0.45; dx = 0; stage.style.setProperty('--dx', 0); S3?.settle();
    if (ok && on && (Math.abs(d) > Math.min(110, innerWidth * 0.18) || (fast && Math.abs(d) > 24))) go(cur + (d < 0 ? 1 : -1), d < 0 ? 1 : -1);
    if (on) { const stop = (e) => { e.preventDefault(); e.stopPropagation(); }; stage.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => stage.removeEventListener('click', stop, true), 60); }
    on = false;
  };
  stage.addEventListener('pointerdown', (e) => { if (e.button || !e.isPrimary || e.target.closest('button,header')) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); dx = 0; on = false; });
  addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; dx = e.clientX - x0; if (!on && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) on = true; if (on) { stage.style.setProperty('--dx', dx.toFixed(1)); S3?.drag(Math.max(-1, Math.min(1, dx / innerWidth))); } });
  addEventListener('pointerup', (e) => e.pointerId === id && end(true)); addEventListener('pointercancel', (e) => e.pointerId === id && end(false));
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  hero.addEventListener('click', () => S3?.tap());
  let lock = 0;
  stage.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); if (Math.abs(e.deltaX) < 12 || Date.now() < lock) return; lock = Date.now() + 750; const d = e.deltaX > 0 ? 1 : -1; go(cur + d, d); }, { passive: false });
  addEventListener('keydown', (e) => { if (!/^Arrow(Left|Right)$/.test(e.key) || e.metaKey || e.altKey || e.target.closest?.('input,select,textarea,dialog,[role=radiogroup]') || scrollY > innerHeight * 0.6) return; const d = e.key === 'ArrowRight' ? 1 : -1; go(cur + d, d); });
  addEventListener('resize', fit); document.fonts?.ready.then(fit);
  const fest = () => { const f = document.documentElement.dataset.fest; $('#hi').textContent = HI[f] || ''; S3?.fest(f); };
  addEventListener('gc-fest', fest); fest();
  if (document.readyState === 'complete') load3d(); else addEventListener('load', load3d, { once: true });
}

// หน้าแรก: เวทีปัดเปลี่ยนสีทั้งหน้า — ปัดนิ้ว / ลากเมาส์ / ปุ่มลูกศร / จุดสี
import { ghost } from './ghost.js?v=20261222s';
const $ = (s) => document.querySelector(s);
const C = (bg, bg2, ink, acc, on, paper) => ({ bg, bg2, ink, acc, on, paper });
export const SCENES = [
  { id: 'book', word: 'คะแนน', name: 'สมุดคะแนน', sub: 'กรอกคะแนน เช็คชื่อ สุ่มชื่อ และบันทึกลง Google Sheet ให้เอง', href: '../score-book/', pose: 'score', teacher: true, c: C('#5B3DF5', '#8D74FF', '#ffffff', '#FFD54A', '#2A1A00', '#F3F0FF') },
  { id: 'exam', word: 'สอบ', name: 'สอบนอกตาราง', sub: 'คลังข้อสอบ เปิดห้องสอบ คุมสอบสด และพิมพ์ข้อสอบกระดาษ', href: 'exam.html', pose: 'exam', teacher: true, c: C('#C9205F', '#F4699B', '#ffffff', '#FFE07A', '#3A0A1E', '#FFF0F5') },
  { id: 'scan', word: 'ตรวจ', name: 'สแกนตรวจข้อสอบ', sub: 'ส่องกล้องที่กระดาษคำตอบ เห็นข้อถูกข้อผิดและคะแนนทันที', href: 'scan.html', pose: 'search', teacher: true, c: C('#0B5BC0', '#4A9CF7', '#ffffff', '#FFD54A', '#2A1A00', '#EDF5FF') },
  { id: 'host', word: 'เกม', name: 'เกมคำถาม', sub: 'เปิดห้องแข่งตอบบนจอ นักเรียนเข้าด้วยมือถือ', href: 'host.html', pose: 'game', teacher: true, c: C('#FFC42E', '#FFE088', '#3A2200', '#4A1FB8', '#ffffff', '#FFF9E8') },
  { id: 'live', word: 'ห้องเรียน', name: 'โหมดห้องเรียน', sub: 'ตอบ ABCD เป็นกลุ่ม กดแข่ง สุ่มคนตอบ และเก็บคะแนนกลุ่ม', href: 'live.html', pose: 'abcd', teacher: true, c: C('#0B6B4A', '#2FA678', '#ffffff', '#FFE07A', '#0B2A1E', '#ECF9F2') },
  { id: 'learn', word: 'ถามตอบ', name: 'โหมดจัดการเรียนรู้', sub: 'ถามสดผ่าน QR เลือกตอบ ความคิดเห็น เมฆคำ และให้คะแนน', href: 'learn.html', pose: 'chat', teacher: true, c: C('#241A5E', '#5744B8', '#ffffff', '#FF9CC8', '#3A0A24', '#F1EFFB') },
  { id: 'wheel', word: 'วงล้อ', name: 'วงล้อมหาสนุก', sub: 'นักเรียนสแกนใส่ชื่อ แล้วหมุนหาผู้โชคดี', href: 'wheel.html', pose: 'wheel', teacher: true, c: C('#FF8A3D', '#FFB987', '#331200', '#331200', '#ffffff', '#FFF4EC') },
  { id: 'docscan', word: 'สแกน', name: 'สแกนเอกสาร', sub: 'ถ่ายเอกสารด้วยมือถือ จัดให้ตรง แล้วบันทึกเป็น PDF', href: 'docscan.html', pose: 'book', c: C('#BFEFE6', '#ffffff', '#0B3B38', '#0B5F58', '#ffffff', '#EFFBF8') },
];
// ธีมที่เปิดอยู่ = ฉากทักทายฉากแรก
const FEST = {
  christmas: { word: 'คริสต์มาส', name: 'สุขสันต์วันคริสต์มาส', sub: 'ขอให้ปีนี้เต็มไปด้วยรอยยิ้มในห้องเรียน', pose: 'santa', c: C('#B3122F', '#EA5468', '#ffffff', '#FFE07A', '#3A0A12', '#FFF3F3') },
  thai: { word: 'ผ้าไทย', name: 'สวัสดีครับ', sub: 'ร่วมใส่ผ้าไทย สืบสานความเป็นไทยไปด้วยกัน', pose: 'thai', c: C('#8E1B3A', '#C94A6E', '#ffffff', '#F7C948', '#3A0A1A', '#FFF8EC') },
  night: { word: 'ราตรี', name: 'ราตรีสวัสดิ์', sub: 'ทบทวนบทเรียนสักนิดก่อนนอน', pose: 'night', c: C('#15123F', '#443A96', '#ffffff', '#FFE27A', '#241A00', '#EFEEFA') },
};
const stage = $('#stage'), word = $('#word'), hero = $('#hero'), info = $('#info'), dots = $('#dots');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const seg = Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null;
const parts = (t) => (seg ? [...seg.segment(t)].map((x) => x.segment) : [t]);
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
let list = [...SCENES], cur = 0, onEnter = null;

function fit() {   // คำยักษ์กว้าง ~92% ของจอ แต่ไม่สูงเกินเวที
  const s = word.lastElementChild; if (!s) return;
  word.style.fontSize = '100px';
  const w = s.offsetWidth || 1;
  word.style.fontSize = Math.min(stage.clientWidth * 0.92 / w * 100, stage.clientHeight * 0.52) + 'px';
}
function swap(box, html, dir) {
  [...box.children].forEach((o) => { if (dir && !reduce) { o.style.setProperty('--d', dir); o.className = 'bye'; setTimeout(() => o.remove(), 480); } else o.remove(); });
  const el = document.createElement(box === word ? 'span' : 'div'); el.innerHTML = html; el.style.setProperty('--d', dir || 1); if (dir) el.className = 'hey'; box.append(el);
}
export function go(i, dir = 0) {
  cur = (i + list.length) % list.length; const s = list[cur];
  for (const [k, v] of Object.entries(s.c)) document.body.style.setProperty('--' + k, v);
  if (!document.body.classList.contains('live')) { getComputedStyle(document.body).backgroundColor; document.body.classList.add('live'); }
  document.querySelector('meta[name=theme-color]').content = s.c.bg;
  swap(word, parts(s.word).map((g, n) => `<i style="--n:${n}">${g}</i>`).join(''), dir); fit();
  swap(hero, ghost(s.pose), dir);
  info.style.setProperty('--d', dir || 1); info.classList.toggle('still', !dir);
  info.innerHTML = `<h1>${s.name}</h1><p>${s.sub}</p><a class="hm-go" href="${s.href || '#all'}">${s.href ? 'เปิดใช้งาน' : 'เริ่มเลย'}${arrow}</a>`;
  info.querySelector('a').onclick = (e) => { if (!s.href) { e.preventDefault(); return go(cur + 1, 1); } onEnter?.(e, s); };
  [...dots.children].forEach((d, n) => d.setAttribute('aria-current', n === cur));
  if (dir) { try { localStorage.setItem('gc_scene', s.id); } catch {} }
}
function drawDots() { dots.innerHTML = list.map((s, i) => `<button type="button" class="hm-dot" style="--c:${s.c.bg}" data-i="${i}" aria-label="${s.name}" title="${s.name}"></button>`).join(''); }

export function initHome({ enter } = {}) {
  onEnter = enter; drawDots();
  let first = 0; try { first = Math.max(0, list.findIndex((s) => s.id === localStorage.getItem('gc_scene'))); } catch {}
  go(first);
  dots.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b && +b.dataset.i !== cur) go(+b.dataset.i, +b.dataset.i > cur ? 1 : -1); };
  $('#prev').onclick = () => go(cur - 1, -1); $('#next').onclick = () => go(cur + 1, 1);
  // ลาก/ปัด: ผีขยับตามนิ้ว ปล่อยแล้วเปลี่ยนฉาก
  let id = null, x0 = 0, y0 = 0, t0 = 0, dx = 0, on = false;
  const end = (ok) => {
    if (id === null) return; id = null; stage.classList.remove('drag');
    const fast = Math.abs(dx) / Math.max(1, performance.now() - t0) > 0.45, d = dx; dx = 0;
    hero.lastElementChild?.classList.add('back'); stage.style.setProperty('--dx', 0);
    if (ok && on && (Math.abs(d) > Math.min(110, innerWidth * 0.18) || (fast && Math.abs(d) > 24))) go(cur + (d < 0 ? 1 : -1), d < 0 ? 1 : -1);
    if (on) { const stop = (e) => { e.preventDefault(); e.stopPropagation(); }; stage.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => stage.removeEventListener('click', stop, true), 60); }
    on = false;
  };
  stage.addEventListener('pointerdown', (e) => { if (e.button || !e.isPrimary || e.target.closest('button,.hm-top')) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); dx = 0; on = false; hero.lastElementChild?.classList.remove('back'); });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return; dx = e.clientX - x0;
    if (!on && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { on = true; stage.classList.add('drag'); }
    if (on) stage.style.setProperty('--dx', dx.toFixed(1));
  });
  addEventListener('pointerup', (e) => e.pointerId === id && end(true));
  addEventListener('pointercancel', (e) => e.pointerId === id && end(false));
  stage.addEventListener('dragstart', (e) => e.preventDefault());
  // แทร็กแพดปัดซ้ายขวา (เลื่อนขึ้นลงยังเลื่อนหน้าเว็บตามปกติ)
  let lock = 0;
  stage.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault();
    if (Math.abs(e.deltaX) < 12 || Date.now() < lock) return; lock = Date.now() + 750; go(cur + (e.deltaX > 0 ? 1 : -1), e.deltaX > 0 ? 1 : -1);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (!/^Arrow(Left|Right)$/.test(e.key) || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select,dialog,[role=radiogroup]') || scrollY > innerHeight * 0.6 || !document.getElementById('intro').hidden) return;
    const d = e.key === 'ArrowRight' ? 1 : -1; go(cur + d, d);
  });
  addEventListener('resize', fit); document.fonts?.ready.then(fit);
  // ธีมเทศกาล: เพิ่มฉากทักทายไว้ฉากแรก
  const fest = () => {
    const f = document.documentElement.dataset.fest, s = FEST[f] && { id: 'fest-' + f, ...FEST[f] };
    if ((list[0].id.startsWith('fest-') ? list[0].id : '') === (s ? s.id : '')) return;
    const at = list[cur].id;
    list = s ? [s, ...SCENES] : [...SCENES]; drawDots();
    // ทักทายครั้งแรกของการเปิดเว็บเท่านั้น ครั้งต่อไปกลับมาที่เครื่องมือล่าสุด
    let hi = false; try { hi = !!s && sessionStorage.getItem('gc_hi') !== s.id; if (s) sessionStorage.setItem('gc_hi', s.id); } catch {}
    go(hi ? 0 : Math.max(0, list.findIndex((x) => x.id === at)));
  };
  addEventListener('gc-fest', fest); fest();
}

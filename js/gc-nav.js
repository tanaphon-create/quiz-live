// Ghost Class — เมนูครูรวม (ใช้เหมือนกันทุกหน้าของครู)
// ปุ่ม “☰ เมนู” บนแถบหัวของแต่ละหน้า → แผงเมนูจัดกลุ่ม: ไปเครื่องมืออื่นได้ทันที (ล็อกอินครั้งเดียวใช้ได้ทุกหน้า),
// คัดลอกลิงก์ให้นักเรียน, บัญชีที่ล็อกอินอยู่ และออกจากระบบจุดเดียว
// หน้าเว็บใส่ <script type="module" src=".../gc-nav.js" data-here="exam" data-header="header.topbar"></script>
const me = document.currentScript || document.querySelector('script[src*="gc-nav.js"]');
const ROOT = new URL('../', import.meta.url);          // .../quiz-live/
const SITE = new URL('../', ROOT);                      // .../ (ราก github.io ของครู)
const u = (p) => new URL(p, ROOT).href;
const here = me?.dataset.here || '';
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

const kindNow = new URLSearchParams(location.search).get('kind');
const HERE = here === 'exam' ? (kindNow === 'mid' || kindNow === 'final' ? kindNow : 'exam') : here;
const IMG = (n) => u(`img/g3/${n}.webp?v=20261223b`);
const GROUPS = [
  { t: 'คะแนนและการสอบ', items: [
    { id: 'book', im: 'book', name: 'สมุดคะแนน', sub: 'คะแนน เช็คชื่อ คะแนนเสริม', href: new URL('score-book/', SITE).href },
    { id: 'mid', im: 'term', name: 'สอบกลางภาค', sub: 'ทำกระดาษคำตอบ ตรวจ ส่งคะแนน', href: u('exam.html?kind=mid') },
    { id: 'final', im: 'trophy', name: 'สอบปลายภาค', sub: 'ทำกระดาษคำตอบ ตรวจ ส่งคะแนน', href: u('exam.html?kind=final') },
    { id: 'exam', im: 'exam', name: 'สอบนอกตาราง', sub: 'คลังข้อสอบ ห้องสอบออนไลน์', href: u('exam.html?kind=quiz') },
    { id: 'scan', im: 'scan', name: 'สแกนตรวจข้อสอบ', sub: 'ตรวจกระดาษคำตอบด้วยกล้อง', href: u('scan.html') },
    { id: 'docscan', im: 'docscan', name: 'สแกนเอกสาร', sub: 'ถ่ายเอกสารเก็บเป็น PDF', href: u('docscan.html') },
  ] },
  { t: 'สอนในห้อง', items: [
    { id: 'host', im: 'teach', name: 'เกมคำถาม', sub: 'แข่งตอบสดบนจอ', href: u('host.html') },
    { id: 'live', im: 'live', name: 'โหมดห้องเรียน', sub: 'ตอบเป็นกลุ่ม กดแข่ง', href: u('live.html') },
    { id: 'learn', im: 'learn', name: 'โหมดจัดการเรียนรู้', sub: 'ถามตอบสด เมฆคำ', href: u('learn.html') },
    { id: 'wheel', im: 'wheel', name: 'วงล้อสุ่มชื่อ', sub: 'สุ่มเรียกนักเรียน', href: u('wheel.html') },
  ] },
];
const STUDENT = [
  ['🎮 เข้าร่วมเกม', 'play.html'], ['🖥 ห้องเรียนสด', 'buzz.html'], ['💬 ร่วมตอบ', 'lq.html'], ['🎡 ลงชื่อวงล้อ', 'wq.html'],
  ['📝 ทำข้อสอบ', 'take.html'], ['🔎 ดูคะแนนของฉัน', new URL('score-book/student.html', SITE).href],
];

// วิธีใช้สั้น ๆ ของแต่ละหน้า (ปุ่ม “วิธีใช้” ข้างปุ่มเมนู)
const PAPER = ['กด “สร้างชุดใหม่” แล้วเลือกวิชา ห้อง และจำนวนข้อ', 'พิมพ์กระดาษคำตอบ แจกนักเรียน แล้วกดสแกนตรวจด้วยกล้องมือถือ', 'ตรวจครบแล้วกดส่งเข้าสมุดคะแนน ถ้าจะแก้ชื่อ ห้อง เฉลย หรือกระดาษ ให้กด “ตั้งค่า” บนชุดนั้น'];
const GUIDE = {
  mid: ['สอบกลางภาค', PAPER], final: ['สอบปลายภาค', PAPER],
  exam: ['สอบนอกตาราง', ['สร้างหรือนำเข้าข้อสอบที่ “คลังข้อสอบ”', 'ให้ทำบนมือถือ เลือก “สอบออนไลน์” หรือให้ทำบนกระดาษ เลือก “สอบกระดาษ”', 'ดูว่าใครสอบแล้ว ใครต้องแก้ตัว ที่ “ภาพรวม”']],
  scan: ['สแกนตรวจข้อสอบ', ['เลือกชุดข้อสอบ แล้วกดเปิดกล้องตรวจ', 'ถือให้เห็นมุมดำทั้ง 4 ของกระดาษ รอจนขึ้นคะแนน แล้วเปลี่ยนแผ่น', 'ตรวจครบแล้วกดส่งเข้าสมุดคะแนน']],
  docscan: ['สแกนเอกสาร', ['ส่องเอกสารให้เห็นครบทั้งแผ่น แล้วกดปุ่มกลม', 'ถ่ายหน้าต่อไปได้เลย กด “หน้าที่สแกน” เพื่อดูและจัดหน้า', 'ตั้งชื่อไฟล์ แล้วบันทึกเป็น PDF']],
  host: ['เกมคำถาม', ['สร้างชุดคำถาม หรือใช้ชุดที่มีอยู่', 'กด “เปิดห้อง” แล้วฉาย QR ให้นักเรียนสแกนเข้าเกม', 'เลือกรูปแบบเกม แล้วกดเริ่ม จบเกมส่งคะแนนเข้าสมุดได้']],
  live: ['โหมดห้องเรียน', ['เลือกห้องและชุดกลุ่ม แล้วกดเปิดห้อง', 'ให้นักเรียนสแกน QR เข้าห้อง', 'เลือกกิจกรรม เช่น กดแข่ง สุ่มตอบ หรือถามทั้งห้อง']],
  learn: ['โหมดจัดการเรียนรู้', ['เพิ่มคำถามที่จะใช้ในคาบ', 'กดเปิดห้อง แล้วให้นักเรียนสแกน QR', 'กดไปทีละคำถาม คำตอบขึ้นบนจอทันที']],
  wheel: ['วงล้อสุ่มชื่อ', ['เลือกห้องเรียน หรือให้นักเรียนสแกนลงชื่อเอง', 'กดหมุนวงล้อ', 'คนที่ถูกสุ่มแล้วจะถูกพักไว้ กดคืนชื่อได้']],
  book: ['สมุดคะแนน', ['เลือกห้องเรียนจากรายการห้อง', 'กดช่องคะแนนแล้วพิมพ์ตัวเลขได้เลย ระบบบันทึกให้เอง', 'กดที่หัวคอลัมน์เพื่อแก้ชื่องาน คะแนนเต็ม หรือลบ']],
};
/* ขนาดตัวอักษร (จำไว้ในเครื่อง ใช้ทุกหน้า) */
const FZ = [['0.92', 'เล็ก'], ['1', 'ปกติ'], ['1.12', 'ใหญ่'], ['1.25', 'ใหญ่มาก']];
const getFz = () => { try { return localStorage.getItem('gc_fz') || '1'; } catch { return '1'; } };

const css = `
.gcn-btn{display:inline-flex;align-items:center;gap:6px;flex:none;height:40px;padding:0 12px 0 6px;border-radius:14px;border:1px solid rgba(108,77,255,.22);background:#fff;color:#3B2A8F;font:inherit;font-weight:700;font-size:14px;cursor:pointer;box-shadow:0 4px 14px -8px rgba(60,30,160,.45);transition:transform .15s,box-shadow .15s}
.gcn-btn:hover{transform:translateY(-1px);box-shadow:0 8px 18px -8px rgba(60,30,160,.5)}
.gcn-btn img{width:28px;height:28px}
.gcn-btn .gcn-bars{font-size:16px;line-height:1}
.gcn-veil{position:fixed;inset:0;z-index:9998;background:rgba(20,10,50,.35);backdrop-filter:blur(2px);opacity:0;transition:opacity .2s}
.gcn-panel{position:fixed;z-index:9999;top:0;left:0;bottom:0;width:min(380px,92vw);background:#FBFAFF;color:#241a4d;box-shadow:12px 0 40px -12px rgba(30,10,90,.45);display:flex;flex-direction:column;transform:translateX(-102%);transition:transform .25s cubic-bezier(.2,.8,.2,1);font-family:inherit}
.gcn-open .gcn-veil{opacity:1}.gcn-open .gcn-panel{transform:none}
.gcn-head{display:flex;align-items:center;gap:10px;padding:16px 14px 14px;color:#fff;background:#5B3DF5}
.gcn-head img{width:48px;height:48px;object-fit:contain}.gcn-head b{font:600 20px 'Noto Sans Thai',sans-serif}.gcn-head b i{font-style:normal;color:#FFD45C}
.gcn-x{margin-left:auto;width:36px;height:36px;border-radius:11px;border:0;background:#ffffff1f;color:#fff;font-size:18px;cursor:pointer}
.gcn-body{flex:1;overflow-y:auto;padding:6px 12px 12px;overscroll-behavior:contain}
.gcn-g{margin:14px 0 4px;font-size:14px;font-weight:700;color:#5F5788;letter-spacing:.2px}
.gcn-a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:13px;text-decoration:none;color:inherit;transition:background .12s}
.gcn-a:hover{background:#F0ECFF}
.gcn-a .ic{width:52px;height:52px;flex:none;display:grid;place-items:center}.gcn-a .ic img{width:52px;height:52px;object-fit:contain;transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.gcn-a:hover .ic img{transform:translateY(-3px)}
.gcn-a b{display:block;font:600 16px/1.45 'Noto Sans Thai',sans-serif}.gcn-a small{display:block;font-size:14px;color:#5F5788;line-height:1.35}
.gcn-a.on{background:#5B3DF5;color:#fff}.gcn-a.on small{color:rgba(255,255,255,.85)}
.gcn-home{margin-top:6px}
.gcn-stu{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.gcn-stu button{border:1px solid #E4DEFA;background:#fff;border-radius:99px;padding:5px 11px;font:inherit;font-size:14px;color:#4b3aa8;cursor:pointer}
.gcn-stu button:hover{background:#F0ECFF}
.gcn-hint{font-size:13.5px;color:#9a93bd;margin:6px 2px 0}
.gcn-foot{border-top:1px solid #ECE8FA;padding:10px 14px calc(12px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:8px}
.gcn-who{flex:1;min-width:0;font-size:14px;color:#6d6496;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gcn-who b{color:#241a4d}
.gcn-out{border:0;border-radius:11px;padding:8px 12px;background:#FFE9EF;color:#B4234F;font:inherit;font-weight:700;font-size:14px;cursor:pointer}
.gcn-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10000;background:#241a4d;color:#fff;padding:9px 16px;border-radius:99px;font-size:14px;box-shadow:0 10px 30px -10px rgba(0,0,0,.5)}
@media (max-width:560px){.gcn-btn{height:36px;padding:0 9px 0 4px}.gcn-btn .gcn-t{display:none}.gcn-btn img{width:26px;height:26px}}
.gd-btn { display: inline-grid; place-items: center; flex: none; min-width: 44px; height: 40px; padding: 0 12px; border: 1px solid #ffffff66; border-radius: 14px; background: #ffffff26; color: inherit; font: 600 15px/1 'Noto Sans Thai',Anuphan,sans-serif; cursor: pointer; white-space: nowrap; }
.gd { width: min(460px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); overflow: auto; border: 0; border-radius: 28px; padding: 0 22px 22px; background: #fff; color: #241A4D; font: 400 17px/1.65 'Noto Sans Thai',Anuphan,sans-serif; }
.gd::backdrop { background: rgba(20, 10, 50, .5); }
.gd[open] { animation: gd-in .32s cubic-bezier(.2, .9, .3, 1.15); } @keyframes gd-in { from { opacity: 0; transform: translateY(26px) scale(.96); } }
.gd img { display: block; width: 116px; height: 116px; margin: 14px auto 0; object-fit: contain; animation: gd-bob 3s ease-in-out infinite; } @keyframes gd-bob { 50% { transform: translateY(-8px) rotate(-2deg); } }
.gd h3 { margin: 4px 0 10px; font-size: 22px; text-align: center; } .gd ol { margin: 0 0 18px; padding: 0; list-style: none; counter-reset: gd; }
.gd li { counter-increment: gd; display: grid; grid-template-columns: 36px 1fr; gap: 12px; padding: 11px 0; border-top: 1px solid #E8E3F5; } .gd li::before { content: counter(gd); display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: #EDE8FF; color: #4326C9; font-weight: 700; }
.gd button { width: 100%; min-height: 52px; border: 0; border-radius: 99px; background: #4326C9; color: #fff; font: 600 17px/1.4 'Noto Sans Thai',Anuphan,sans-serif; cursor: pointer; }
@media (max-width: 560px) { .gd-btn { height: 36px; padding: 0 8px; min-width: 38px; } .gd-btn span { display: none; } .gd-btn::before { content: '?'; font-size: 17px; font-weight: 700; } }
@media (prefers-reduced-motion: reduce) { .gd, .gd img, .gd[open] { animation: none; } }
@media print { .gd-btn { display: none !important; } }
.gcn-fz{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:4px}.gcn-fz button{min-height:46px;border:1.5px solid #D8D0F2;border-radius:14px;background:#fff;color:#2B2350;font:600 14px/1.3 inherit;font-family:inherit;cursor:pointer}.gcn-fz [aria-pressed=true]{background:#5B3DF5;border-color:#5B3DF5;color:#fff}
@media (prefers-reduced-motion:reduce){.gcn-panel,.gcn-veil{transition:none}}
@media print{.gcn-btn{display:none!important}}
`;

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function build() {
  if (window.__gcNav) return; window.__gcNav = true;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  const btn = el(`<button type="button" class="gcn-btn" aria-haspopup="dialog" aria-expanded="false" title="เมนูครู — ไปเครื่องมืออื่น"><img src="${IMG('wave')}" alt=""><span class="gcn-bars" aria-hidden="true">☰</span><span class="gcn-t">เมนู</span></button>`);
  // แทนปุ่มผี “กลับเมนูรวม” เดิมทุกจุดด้วยปุ่มเมนูนี้ (หน้าจอคุมสอบ/จอเกมที่ไม่มีปุ่มกลับ ก็จะไม่มีปุ่มเมนู กันกดออกกลางคัน)
  const buttons = [];
  const place = () => {
    document.querySelectorAll('.home-link').forEach((h) => { const c = btn.cloneNode(true); c.onclick = () => open(); h.replaceWith(c); buttons.push(c); if (GUIDE[HERE]) { const g = el('<button type="button" class="gd-btn" aria-label="วิธีใช้หน้านี้" title="วิธีใช้หน้านี้"><span>วิธีใช้</span></button>'); g.onclick = guide; c.after(g); } });
  };
  place();
  new MutationObserver(() => { if (document.querySelector('.home-link')) place(); }).observe(document.body, { childList: true, subtree: true });
  const wrap = el(`<div class="gcn" hidden>
    <div class="gcn-veil"></div>
    <aside class="gcn-panel" role="dialog" aria-modal="true" aria-label="เมนูครู">
      <div class="gcn-head"><img src="${IMG('wave')}" alt=""><b>Ghost <i>Class</i></b><button class="gcn-x" type="button" aria-label="ปิดเมนู">✕</button></div>
      <nav class="gcn-body">
        <a class="gcn-a gcn-home${here === 'hub' ? ' on' : ''}" href="${u('./')}"><span class="ic"><img src="${IMG('wave')}" alt=""></span><span><b>หน้าหลัก</b><small>เครื่องมือทั้งหมดและธีม</small></span></a>
        ${GROUPS.map((g) => `<div class="gcn-g">${g.t}</div>${g.items.map((i) => `<a class="gcn-a${i.id === HERE ? ' on' : ''}" href="${i.href}"${i.id === HERE ? ' aria-current="page"' : ''}><span class="ic"><img src="${IMG(i.im)}" alt="" loading="lazy"></span><span><b>${esc(i.name)}</b><small>${esc(i.sub)}</small></span></a>`).join('')}`).join('')}
        ${HERE === 'book' ? '' : `<div class="gcn-g">ขนาดตัวอักษร</div><div class="gcn-fz" role="group" aria-label="ขนาดตัวอักษร">${FZ.map(([v, t]) => `<button type="button" data-fz="${v}" aria-pressed="${getFz() === v}">${t}</button>`).join('')}</div>`}
        <div class="gcn-g">ลิงก์ให้นักเรียน <small style="font-weight:500">(กดเพื่อคัดลอก)</small></div>
        <div class="gcn-stu">${STUDENT.map(([t, p]) => `<button type="button" data-copy="${esc(new URL(p, ROOT).href)}">${t}</button>`).join('')}</div>
        <p class="gcn-hint">นักเรียนไม่ต้องล็อกอิน · ครูล็อกอินครั้งเดียวใช้ได้ทุกหน้า</p>
      </nav>
      <div class="gcn-foot"><span class="gcn-who">กำลังตรวจสอบบัญชี…</span><button class="gcn-out" type="button" hidden>ออกจากระบบ</button></div>
    </aside></div>`);
  document.body.append(wrap);
  const panel = wrap.querySelector('.gcn-panel');
  let last = null;
  function open() { return openP(); }
  const openP = () => { last = document.activeElement; wrap.hidden = false; void wrap.offsetWidth; document.documentElement.classList.add('gcn-open'); buttons.forEach((x) => x.setAttribute('aria-expanded', 'true')); (panel.querySelector('.gcn-a.on') || panel.querySelector('.gcn-a')).focus({ preventScroll: true }); refreshWho(); };
  const close = () => { document.documentElement.classList.remove('gcn-open'); buttons.forEach((x) => x.setAttribute('aria-expanded', 'false')); setTimeout(() => { if (!document.documentElement.classList.contains('gcn-open')) wrap.hidden = true; }, 260); last?.focus?.({ preventScroll: true }); };
  wrap.querySelector('.gcn-veil').onclick = close;
  wrap.querySelector('.gcn-x').onclick = close;
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  wrap.querySelector('.gcn-stu').onclick = async (e) => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); toast('คัดลอกลิงก์แล้ว: ' + b.textContent); } catch { prompt('คัดลอกลิงก์นี้', b.dataset.copy); }
  };
  const fz = wrap.querySelector('.gcn-fz'); if (fz) fz.onclick = (e) => { const b = e.target.closest('[data-fz]'); if (!b) return; try { localStorage.setItem('gc_fz', b.dataset.fz); } catch {} document.documentElement.style.setProperty('--fz', b.dataset.fz); fz.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
  wrap.querySelector('.gcn-out').onclick = logout;
}

function guide() {
  const [t, li] = GUIDE[HERE], d = el(`<dialog class="gd" aria-label="วิธีใช้"><img src="${IMG('teach')}" alt=""><h3>${esc(t)}</h3><ol>${li.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ol><button type="button">เข้าใจแล้ว</button></dialog>`);
  d.onclose = () => d.remove(); d.onclick = (e) => { if (e.target === d || e.target.closest('button')) d.close(); };
  document.body.append(d); d.showModal();
}
function toast(t) { const d = el(`<div class="gcn-toast" role="status">${esc(t)}</div>`); document.body.append(d); setTimeout(() => d.remove(), 2200); }

/* บัญชี: ใช้แอป Firebase ตัวเดียวกับที่หน้าเว็บเปิดไว้แล้ว (ชื่อ 'quizlive') — ไม่สร้างใหม่ ไม่ต้องล็อกอินซ้ำ */
let auth = null;
async function getAuthOnce() {
  if (auth) return auth;
  const [{ getApps }, A] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js')]);
  for (let i = 0; i < 75; i++) {   // รอหน้าเว็บเปิดการเชื่อมต่อก่อน (สูงสุด ~15 วินาที)
    const app = getApps().find((a) => a.name === 'quizlive');
    if (app) { auth = { a: A.getAuth(app), A }; await auth.a.authStateReady(); return auth; }
    await new Promise((r) => setTimeout(r, 200));
  }
  return null;
}
async function refreshWho() {
  const who = document.querySelector('.gcn-who'), out = document.querySelector('.gcn-out');
  const x = await getAuthOnce().catch(() => null);
  const usr = x?.a.currentUser;
  if (usr && !usr.isAnonymous) { who.innerHTML = `ล็อกอินอยู่: <b>${esc(usr.email || '')}</b>`; out.hidden = false; }
  else { who.textContent = 'ยังไม่ได้เข้าสู่ระบบครู'; out.hidden = true; }
}
async function logout() {
  // สมุดคะแนนมีขั้นตอนของตัวเอง (บันทึกที่ค้างก่อน + ล้างข้อมูลในเครื่อง)
  if (typeof window.gcLogout === 'function') return window.gcLogout();
  if (!confirm('ออกจากระบบครู? (ทุกหน้าของ Ghost Class จะออกพร้อมกัน)')) return;
  const x = await getAuthOnce().catch(() => null);
  try { await x?.A.signOut(x.a); } catch {}
  try { localStorage.removeItem('gc_teacher'); } catch {}
  location.href = u('./');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();

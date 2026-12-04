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

const GROUPS = [
  { t: '📒 งานประจำ', items: [
    { id: 'book', pose: 'score', tc: '#7C5CFF', ic: '📒', name: 'สมุดคะแนน', sub: 'คะแนน · เช็คชื่อ · คะแนนเสริม · Google Sheet', href: new URL('score-book/', SITE).href },
    { id: 'exam', pose: 'exam', tc: '#E0457F', ic: '📝', name: 'สอบนอกตาราง', sub: 'คลังข้อสอบ · เปิดห้องสอบ · คุมสอบ · ข้อสอบกระดาษ', href: u('exam.html') },
    { id: 'scan', pose: 'search', tc: '#3B9BFF', ic: '📷', name: 'สแกนตรวจข้อสอบกระดาษ', sub: 'ใช้กล้องมือถือตรวจกระดาษคำตอบ', href: u('scan.html') },
    { id: 'docscan', pose: 'book', tc: '#22B8A0', ic: '📄', name: 'สแกนเอกสาร', sub: 'จับกรอบกระดาษอัตโนมัติ · บันทึกเป็นรูป / PDF', href: u('docscan.html') },
  ] },
  { t: '🎮 สอนในห้อง', items: [
    { id: 'host', pose: 'game', tc: '#FF5C8A', ic: '🎮', name: 'เกมคำถาม', sub: 'แข่งตอบเรียลไทม์บนจอ', href: u('host.html') },
    { id: 'live', pose: 'abcd', tc: '#1FBF8F', ic: '🖥', name: 'โหมดห้องเรียน', sub: 'ตอบเป็นกลุ่ม · กดแข่ง · ความคิดเห็น', href: u('live.html') },
    { id: 'learn', pose: 'chat', tc: '#A66BFF', ic: '💬', name: 'โหมดจัดการเรียนรู้', sub: 'ถาม–ตอบสด · เมฆคำ · ให้คะแนน', href: u('learn.html') },
    { id: 'wheel', pose: 'wheel', tc: '#FF9F43', ic: '🎡', name: 'วงล้อมหาสนุก', sub: 'สุ่มชื่อด้วยวงล้อ', href: u('wheel.html') },
  ] },
  { t: '🪷 กิจกรรมพิเศษ', items: [
    { id: 'loy', pose: 'krathong', tc: '#F27B2E', ic: '🪷', name: 'ลอยกระทงออนไลน์', sub: 'จอแม่น้ำบนโปรเจกเตอร์', href: u('loy-host.html') },
  ] },
];
const STUDENT = [
  ['🎮 เข้าร่วมเกม', 'play.html'], ['🖥 ห้องเรียนสด', 'buzz.html'], ['💬 ร่วมตอบ', 'lq.html'], ['🎡 ลงชื่อวงล้อ', 'wq.html'],
  ['📝 ทำข้อสอบ', 'take.html'], ['🔎 ดูคะแนนของฉัน', new URL('score-book/student.html', SITE).href], ['🪷 ทำกระทง', 'loy.html'],
];

const css = `
.gcn-btn{display:inline-flex;align-items:center;gap:6px;flex:none;height:40px;padding:0 12px 0 6px;border-radius:14px;border:1px solid rgba(108,77,255,.22);background:#fff;color:#3B2A8F;font:inherit;font-weight:700;font-size:14px;cursor:pointer;box-shadow:0 4px 14px -8px rgba(60,30,160,.45);transition:transform .15s,box-shadow .15s}
.gcn-btn:hover{transform:translateY(-1px);box-shadow:0 8px 18px -8px rgba(60,30,160,.5)}
.gcn-btn img{width:28px;height:28px}
.gcn-btn .gcn-bars{font-size:16px;line-height:1}
.gcn-veil{position:fixed;inset:0;z-index:9998;background:rgba(20,10,50,.35);backdrop-filter:blur(2px);opacity:0;transition:opacity .2s}
.gcn-panel{position:fixed;z-index:9999;top:0;left:0;bottom:0;width:min(380px,92vw);background:#FBFAFF;color:#241a4d;box-shadow:12px 0 40px -12px rgba(30,10,90,.45);display:flex;flex-direction:column;transform:translateX(-102%);transition:transform .25s cubic-bezier(.2,.8,.2,1);font-family:inherit}
.gcn-open .gcn-veil{opacity:1}.gcn-open .gcn-panel{transform:none}
.gcn-head{display:flex;align-items:center;gap:10px;padding:16px 14px 14px;color:#fff;background:radial-gradient(1.2px 1.2px at 20% 30%,#fff 60%,transparent 61%),radial-gradient(1px 1px at 62% 70%,#fff 60%,transparent 61%),radial-gradient(1.4px 1.4px at 80% 24%,#FFE9A8 60%,transparent 61%),linear-gradient(160deg,#1B1840,#2A2560)}
.gcn-head img{width:38px;height:38px;filter:drop-shadow(0 0 8px #FFE7A0aa)}.gcn-head b{font:600 20px Fredoka,Mitr,sans-serif}.gcn-head b i{font-style:normal;color:#FFD45C}
.gcn-x{margin-left:auto;width:36px;height:36px;border-radius:11px;border:0;background:#ffffff1f;color:#fff;font-size:18px;cursor:pointer}
.gcn-body{flex:1;overflow-y:auto;padding:6px 12px 12px;overscroll-behavior:contain}
.gcn-g{margin:12px 0 4px;font-size:12.5px;font-weight:700;color:#7a6fa8;letter-spacing:.2px}
.gcn-a{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:13px;text-decoration:none;color:inherit;transition:background .12s}
.gcn-a:hover{background:#F0ECFF}
.gcn-a .ic{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:#F1EEFF;font-size:18px;flex:none;position:relative}
.gcn-a .ic.gh{background:linear-gradient(155deg,color-mix(in srgb,var(--tc) 16%,#fff),color-mix(in srgb,var(--tc) 34%,#fff));box-shadow:inset 0 -2px 0 color-mix(in srgb,var(--tc) 22%,transparent)}
.gcn-a .ic.gh svg{width:46px;height:46px;transform:translateY(-5px);transition:transform .3s cubic-bezier(.34,1.6,.5,1)}
.gcn-a .ic.gh .gh-shadow{display:none}.gcn-a .ic.gh .gh-fx{display:none}
.gcn-a:hover .ic.gh svg{transform:translateY(-8px) scale(1.08) rotate(-4deg)}
.gcn-a.on .ic.gh{background:#ffffff38;box-shadow:none}
.gcn-a b{display:block;font-size:15px}.gcn-a small{display:block;font-size:12px;color:#7d75a3;line-height:1.35}
.gcn-a.on{background:linear-gradient(135deg,#6C4DFF,#9D7BFF);color:#fff}.gcn-a.on small{color:rgba(255,255,255,.85)}.gcn-a.on .ic{background:rgba(255,255,255,.22)}
.gcn-home{margin-top:6px}
.gcn-stu{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.gcn-stu button{border:1px solid #E4DEFA;background:#fff;border-radius:99px;padding:5px 11px;font:inherit;font-size:12.5px;color:#4b3aa8;cursor:pointer}
.gcn-stu button:hover{background:#F0ECFF}
.gcn-hint{font-size:11.5px;color:#9a93bd;margin:6px 2px 0}
.gcn-foot{border-top:1px solid #ECE8FA;padding:10px 14px calc(12px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:8px}
.gcn-who{flex:1;min-width:0;font-size:12.5px;color:#6d6496;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gcn-who b{color:#241a4d}
.gcn-out{border:0;border-radius:11px;padding:8px 12px;background:#FFE9EF;color:#B4234F;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
.gcn-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10000;background:#241a4d;color:#fff;padding:9px 16px;border-radius:99px;font-size:14px;box-shadow:0 10px 30px -10px rgba(0,0,0,.5)}
@media (max-width:560px){.gcn-btn{height:36px;padding:0 9px 0 4px}.gcn-btn .gcn-t{display:none}.gcn-btn img{width:26px;height:26px}}
@media (prefers-reduced-motion:reduce){.gcn-panel,.gcn-veil{transition:none}}
@media print{.gcn-btn{display:none!important}}
`;

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function build() {
  if (window.__gcNav) return; window.__gcNav = true;
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  const btn = el(`<button type="button" class="gcn-btn" aria-haspopup="dialog" aria-expanded="false" title="เมนูครู — ไปเครื่องมืออื่น"><img src="${u('img/ghost.svg')}" alt=""><span class="gcn-bars" aria-hidden="true">☰</span><span class="gcn-t">เมนู</span></button>`);
  // แทนปุ่มผี “กลับเมนูรวม” เดิมทุกจุดด้วยปุ่มเมนูนี้ (หน้าจอคุมสอบ/จอเกมที่ไม่มีปุ่มกลับ ก็จะไม่มีปุ่มเมนู กันกดออกกลางคัน)
  const buttons = [];
  const place = () => {
    document.querySelectorAll('.home-link').forEach((h) => { const c = btn.cloneNode(true); c.onclick = () => open(); h.replaceWith(c); buttons.push(c); });
  };
  place();
  new MutationObserver(() => { if (document.querySelector('.home-link')) place(); }).observe(document.body, { childList: true, subtree: true });
  const wrap = el(`<div class="gcn" hidden>
    <div class="gcn-veil"></div>
    <aside class="gcn-panel" role="dialog" aria-modal="true" aria-label="เมนูครู">
      <div class="gcn-head"><img src="${u('img/ghost.svg')}" alt=""><b>Ghost <i>Class</i></b><button class="gcn-x" type="button" aria-label="ปิดเมนู">✕</button></div>
      <nav class="gcn-body">
        <a class="gcn-a gcn-home${here === 'hub' ? ' on' : ''}" href="${u('./')}"><span class="ic" data-pose="wave" style="--tc:#8C7BFF">🏠</span><span><b>หน้าหลัก</b><small>เมนูรวม · ธีมทั้งเว็บ</small></span></a>
        ${GROUPS.map((g) => `<div class="gcn-g">${g.t}</div>${g.items.map((i) => `<a class="gcn-a${i.id === here ? ' on' : ''}" href="${i.href}"${i.id === here ? ' aria-current="page"' : ''}><span class="ic" data-pose="${i.pose}" style="--tc:${i.tc}">${i.ic}</span><span><b>${esc(i.name)}</b><small>${esc(i.sub)}</small></span></a>`).join('')}`).join('')}
        <div class="gcn-g">🔗 ลิงก์ให้นักเรียน <small style="font-weight:500">(กดเพื่อคัดลอก)</small></div>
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
  wrap.querySelector('.gcn-out').onclick = logout;
  // ไอคอนผีน้อยถือของประจำเครื่องมือ (ถ้าโหลดไม่ได้ ใช้อีโมจิเดิม)
  import(new URL('ghost.js?v=20261204c', import.meta.url).href).then(({ ghost }) => {
    wrap.querySelectorAll('.ic[data-pose]').forEach((x) => { x.innerHTML = ghost(x.dataset.pose); x.classList.add('gh'); });
  }).catch(() => {});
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

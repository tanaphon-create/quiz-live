/* Ghost Class · การเคลื่อนไหว 3 มิติ (ใช้ร่วมทุกหน้า โหลดแบบ defer) — แค่หน้าตา ไม่แตะการทำงาน
   1) การ์ด/ไทล์เอียงตามเมาส์ + แสงสะท้อน (เฉพาะเครื่องที่มีเมาส์)
   2) ของที่เพิ่งโผล่บนจอ เข้าแบบเด้งทีละชิ้น
   3) แตะปุ่มแล้วมีวงคลื่น
   4) ฟองแก้วลอยพื้นหลัง (หน้าเมนูรวม) */
(function () {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) return;
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const page = location.pathname.split('/').pop() || 'index.html';
  const exam = /^(take|exam)\.html$/.test(page);   // หน้าสอบ: ไม่เอียง ไม่เด้ง ให้นิ่งที่สุด
  const flat = /^(host|play)\.html$/.test(page);   // เกมคำถาม: แบบ 2D — ไม่มีเอียง/เด้ง/คลื่น เหลือแค่ตัววัดความลื่น

  /* ── 1) เอียงตามเมาส์ ── */
  const TILT = '.gtile, .qcard, .mode-card, [data-tilt]';
  let cur = null;
  function on(el) {
    if (!el.classList.contains('u3-tilt')) {
      el.classList.add('u3-tilt');
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      const g = document.createElement('i'); g.className = 'u3-glare'; g.setAttribute('aria-hidden', 'true'); el.appendChild(g);
    }
    el.classList.add('u3-on'); cur = el;
  }
  function off(el) { el.classList.remove('u3-on'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); if (cur === el) cur = null; }
  if (mouse && !exam && !flat) {
    document.addEventListener('pointerover', (e) => { const el = e.target.closest?.(TILT); if (el && el !== cur) { if (cur) off(cur); on(el); } });
    document.addEventListener('pointermove', (e) => {
      if (!cur) return;
      if (!cur.contains(e.target)) { off(cur); return; }
      const r = cur.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const k = Math.min(1, 260 / Math.max(r.width, r.height));   // การ์ดใหญ่เอียงน้อยลง
      cur.style.setProperty('--ry', ((x - 0.5) * 14 * k).toFixed(2) + 'deg');
      cur.style.setProperty('--rx', ((0.5 - y) * 12 * k).toFixed(2) + 'deg');
      cur.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      cur.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur && off(cur));
  }

  /* ── 2) เข้าแบบเด้ง ── */
  const RISE = '.gtile, .card, .qcard, .mode-card, .fest-opt, .sec > h2, .ls-card';   // ปุ่มคำตอบไม่เด้ง (ต้องอ่านได้ทันที)
  const seen = new WeakSet();
  let batch = 0, batchT = null;
  const io = 'IntersectionObserver' in window && new IntersectionObserver((ents) => {
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target; io.unobserve(el);
      el.style.setProperty('--u3d', (Math.min(batch++, 10) * 0.06).toFixed(2) + 's');
      el.classList.add('u3-rise');
      el.addEventListener('animationend', function done(ev) { if (ev.animationName !== 'u3Rise') return; el.classList.remove('u3-rise'); el.removeEventListener('animationend', done); });
      clearTimeout(batchT); batchT = setTimeout(() => { batch = 0; }, 120);
    });
  }, { threshold: 0.08 });
  function scan(root) {
    if (!io || exam || flat) return;
    (root.matches?.(RISE) ? [root] : []).concat([...(root.querySelectorAll?.(RISE) || [])]).forEach((el) => {
      if (seen.has(el)) return; seen.add(el);
      if (el.closest('.u3-orbs, #gcFest, #intro, .fx-layer')) return;
      if (getComputedStyle(el).animationName !== 'none') return;   // มีแอนิเมชันของตัวเองอยู่แล้ว
      io.observe(el);
    });
  }
  const start = () => {
    scan(document.body);   // ของที่วาดใหม่ระหว่างเกมไม่เด้งซ้ำ (จอครูวาดใหม่บ่อย)
    orbs();
  };

  /* ── 3) วงคลื่นตอนแตะปุ่ม ── */
  document.addEventListener('pointerdown', (e) => {
    if (flat) return;
    const b = e.target.closest?.('.btn, .ans, .gtile, .fest-opt, .in-go, .intro-go');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    const w = document.createElement('span'); w.className = 'u3-rip-box'; w.setAttribute('aria-hidden', 'true');
    const s = document.createElement('span'); s.className = 'u3-ripple';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    w.appendChild(s); b.appendChild(w); setTimeout(() => w.remove(), 600);
  }, { passive: true });

  /* ── 4) ฟองแก้วลอย (หน้าเมนูรวมและหน้าตั้งค่าของครู — ไม่ใส่ในหน้าเล่นเกม/ทำข้อสอบ) ── */
  function orbs() {
    if (!/^(index\.html|exam\.html|loy-host\.html|)$/.test(page) || document.querySelector('.u3-orbs')) return;
    const C = ['#FF8FB1', '#8FB3FF', '#FFD86B', '#7FE0B0', '#C9A6FF', '#7CD8FF'];
    const n = innerWidth < 700 ? 6 : 10;
    const box = document.createElement('div'); box.className = 'u3-orbs'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = Array.from({ length: n }, (_, i) => {
      const s = 30 + ((i * 37) % 70);
      return `<i style="--x:${(i * 41 + 5) % 96}%;--y:${(i * 29 + 8) % 90}%;--s:${s}px;--c:${C[i % C.length]};--d:${9 + (i % 4) * 3}s;--w:${-(i * 1.7).toFixed(1)}s;--mx:${(i % 2 ? 1 : -1) * (20 + i * 3)}px;--my:${-30 - (i % 3) * 15}px"></i>`;
    }).join('');
    document.body.prepend(box);
  }

  /* ── 5) วัดความลื่น: ถ้าภาพกระตุกต่อเนื่อง (ต่ำกว่า ~40 เฟรม/วินาที) เปิดโหมดเบาเครื่องเอง ── */
  (function watch() {
    let slow = 0, n = 0, t0 = performance.now();
    const tick = (t) => {
      n++;
      if (t - t0 >= 2000) {
        const fps = (n * 1000) / (t - t0); n = 0; t0 = t;
        if (document.visibilityState === 'visible') slow = fps < 40 ? slow + 1 : 0;
        if (slow >= 2) { document.documentElement.classList.add('gc-lite'); return; }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })();

  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

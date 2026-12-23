// เช็กเวอร์ชันใหม่ของเว็บ: แท็บที่เปิดค้างไว้จะขึ้นแถบให้กดโหลดใหม่ (ไม่รีโหลดเองกลางเกม/กลางสอบ)
(() => {
  const me = document.currentScript, mine = me?.dataset.build; if (!mine) return;
  let shown = false, last = Date.now(), hiddenAt = 0;
  const idle = () => { const s = document.querySelector('.screen.on'); return !!s && /^scr-(login|home|pin)$/.test(s.id) && !document.querySelector('dialog[open]'); };
  async function check() {
    if (shown || !navigator.onLine) return;
    last = Date.now();
    try {
      const r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) return;
      const v = (await r.json()).build; if (!v || v === mine) return;
      // ข้อมูลเวอร์ชันมาก่อนหน้าเว็บได้ (แคชของโฮสต์) → รีโหลดเองได้ครั้งเดียวต่อเวอร์ชัน กันวนซ้ำ
      const K = 'gc_fresh', done = sessionStorage.getItem(K) === v;
      if (!done && hiddenAt && last - hiddenAt > 30 * 60e3 && idle()) { sessionStorage.setItem(K, v); location.reload(); return; }
      bar(v, K);
    } catch { /* ออฟไลน์: ไว้เช็กรอบหน้า */ }
  }
  function bar(v, K) {
    shown = true;
    const b = document.createElement('div'); b.id = 'gcFresh'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>✨ เว็บมีเวอร์ชันใหม่</span><button type="button">โหลดใหม่</button><button type="button" class="x" aria-label="ไว้ทีหลัง">✕</button>';
    const [go, x] = b.querySelectorAll('button');
    go.onclick = () => { try { sessionStorage.setItem(K, v); } catch {} location.reload(); };
    x.onclick = () => { b.remove(); setTimeout(() => (shown = false), 30 * 60e3); };
    if (!document.querySelector('link[href*="fit.css"]')) {   // สมุดคะแนนไม่ได้โหลด fit.css
      const c = document.createElement('style');
      c.textContent = '#gcFresh{position:fixed;left:50%;translate:-50% 0;bottom:calc(14px + env(safe-area-inset-bottom));z-index:2000;display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:9px 12px 9px 18px;border-radius:99px;font:600 15px/1.5 "Noto Sans Thai",sans-serif;background:#2B2350;color:#fff;box-shadow:0 12px 30px rgba(20,12,60,.35)}#gcFresh button{flex:none;border:0;border-radius:99px;padding:8px 16px;font:inherit;background:#FFE08A;color:#3A2A00;cursor:pointer}#gcFresh .x{padding:8px 11px;background:none;color:#fff}@media print{#gcFresh{display:none}}';
      document.head.append(c);
    }
    document.body.append(b);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else if (Date.now() - last > 60e3) check(); });
  setInterval(() => !document.hidden && check(), 10 * 60e3);
  setTimeout(check, 4000);
})();

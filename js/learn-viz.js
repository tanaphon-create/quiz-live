// โหมดจัดการเรียนรู้: แสดงผลคำตอบแบบสวย ๆ (กราฟแท่ง · กำแพงโน้ต · เมฆคำ · คะแนน 1–5)
import { esc } from './ui.js';

export const TYPES = {
  poll: { icon: '📊', name: 'เลือกตอบ' },
  text: { icon: '💬', name: 'ความคิดเห็น' },
  word: { icon: '☁️', name: 'เมฆคำ' },
  scale: { icon: '⭐', name: 'ให้คะแนน 1–5' },
};
export const CHOICE_C = ['#FF5D73', '#3BA3FF', '#F5A524', '#22C58B', '#A66BFF', '#FF8A3D'];
export const FACES = ['😣', '😕', '😐', '🙂', '🤩'];
const NOTE_C = ['#FFF3B0', '#FFD6E7', '#D2F6E4', '#D6E8FF', '#EEDCFF', '#FFE1C7'];
export const SCALE_LBL = ['น้อยมาก', 'น้อย', 'ปานกลาง', 'มาก', 'มากที่สุด'];

/* คำตอบของข้อนี้ → ข้อมูลพร้อมวาด (ซ่อนคำตอบที่ครูซ่อน) */
export function tally(q, ans, hide = {}) {
  const list = Object.entries(ans || {}).filter(([u]) => !hide[u]).map(([u, a]) => ({ u, ...a }));
  if (q.type === 'poll') { const c = q.choices.map(() => 0); list.forEach((a) => { if (c[a.v] != null) c[a.v]++; }); return { n: list.length, c }; }
  if (q.type === 'scale') { const c = [0, 0, 0, 0, 0]; let s = 0; list.forEach((a) => { if (a.v >= 1 && a.v <= 5) { c[a.v - 1]++; s += a.v; } }); return { n: list.length, c, avg: list.length ? s / list.length : 0 }; }
  if (q.type === 'word') {
    const m = new Map();
    list.forEach((a) => String(a.v || '').split('|').map((w) => w.trim().replace(/\s+/g, ' ')).filter(Boolean).forEach((w) => { const k = w.toLowerCase(); const e = m.get(k) || { w, n: 0 }; e.n++; m.set(k, e); }));
    return { n: list.length, words: [...m.values()].sort((a, b) => b.n - a.n) };
  }
  return { n: list.length, notes: list.sort((a, b) => (a.at || 0) - (b.at || 0)) };
}

/* ───────── วาดผลบนจอ ───────── */
export function vizHtml(q, t, { showNames = true, host = false } = {}) {
  if (q.type === 'poll') {
    const max = Math.max(1, ...t.c);
    return `<div class="vz-poll">${q.choices.map((ch, i) => { const pct = t.n ? Math.round((t.c[i] / t.n) * 100) : 0, right = q.correct === i && q.reveal;
      return `<div class="vp-row ${right ? 'right' : q.reveal && q.correct != null ? 'dim' : ''}" style="--c:${CHOICE_C[i % 6]};--i:${i}">
        <div class="vp-lab"><b>${String.fromCharCode(65 + i)}</b><span>${esc(ch)}</span>${right ? '<em>✓ คำตอบที่ถูก</em>' : ''}</div>
        <div class="vp-bar"><i style="width:${(t.c[i] / max) * 100}%"></i><span class="vp-n">${t.c[i]} <small>(${pct}%)</small></span></div></div>`; }).join('')}</div>`;
  }
  if (q.type === 'scale') {
    const max = Math.max(1, ...t.c), face = t.n ? FACES[Math.min(4, Math.max(0, Math.round(t.avg) - 1))] : '🤔';
    return `<div class="vz-scale"><div class="vs-avg"><div class="vs-face">${face}</div><div><b>${t.n ? t.avg.toFixed(1) : '–'}</b><small>คะแนนเฉลี่ย จาก 5</small>
        <div class="vs-stars">${[1, 2, 3, 4, 5].map((k) => `<i style="--f:${Math.max(0, Math.min(1, t.avg - k + 1)) * 100}%">★</i>`).join('')}</div></div></div>
      <div class="vs-bars">${t.c.map((n, i) => `<div class="vs-col" style="--i:${i}"><span>${n}</span><i style="height:${(n / max) * 100}%"></i><b>${FACES[i]}</b><small>${i + 1} · ${SCALE_LBL[i]}</small></div>`).join('')}</div></div>`;
  }
  if (q.type === 'word') {
    if (!t.words.length) return '<div class="vz-empty">☁️ รอคำตอบ…</div>';
    return `<div class="vz-cloud" data-cloud>${t.words.slice(0, 70).map((w, i) => `<span data-n="${w.n}" style="--c:${CHOICE_C[i % 6]}">${esc(w.w)}</span>`).join('')}</div>`;
  }
  if (!t.notes.length) return '<div class="vz-empty">💬 รอความคิดเห็น…</div>';
  return `<div class="vz-wall ${t.notes.length <= 9 ? 'few' : ''}">${t.notes.map((a, i) => { const rot = ((a.u.charCodeAt(a.u.length - 1) + i) % 7) - 3;
    return `<div class="vn" style="--bg:${NOTE_C[(a.u.charCodeAt(0) + i) % 6]};--rot:${rot}deg;--i:${Math.min(i, 30)}">${host ? `<button class="vn-x" data-hide="${esc(a.u)}" title="ซ่อนคำตอบนี้">✕</button>` : ''}<p>${esc(a.v)}</p>${showNames && a.name ? `<small>— ${esc(a.name)}</small>` : ''}</div>`; }).join('')}</div>`;
}

/* เมฆคำ: วางคำใหญ่ตรงกลาง แล้ววนก้นหอยหาที่ว่าง (ไม่ทับกัน) */
export function layoutCloud(box) {
  const el = box?.querySelector('[data-cloud]'); if (!el) return;
  const W = el.clientWidth, H = el.clientHeight, spans = [...el.children];
  if (!W || !H || !spans.length) return;
  const max = Math.max(...spans.map((s) => +s.dataset.n)), min = Math.min(...spans.map((s) => +s.dataset.n));
  const big = Math.min(W / 7, H / 3.2, 120), small = Math.max(16, big / 4.2);
  const placed = [];
  spans.forEach((s, i) => {
    let f = max === min ? (spans.length < 4 ? big * 0.8 : big * 0.55) : small + (big - small) * Math.sqrt((+s.dataset.n - min) / (max - min));
    const fresh = !s.dataset.at;   // คำใหม่ยังไม่มีตำแหน่ง: วางตรงกลางแล้วค่อยเฟดเข้า
    s.style.display = '';   // คำที่เคยซ่อนไว้ต้องแสดงก่อน ไม่งั้นวัดความกว้างได้ 0
    s.style.transition = 'none'; const was = s.style.fontSize; s.style.fontSize = f + 'px';
    if (s.offsetWidth > W - 24) { f = Math.max(11, (f * (W - 24)) / s.offsetWidth); s.style.fontSize = f + 'px'; }   // คำยาวกว่าจอ: ย่อให้พอดี
    const w = s.offsetWidth + 10, h = s.offsetHeight + 2;   // วัดขนาดจริงโดยไม่ติด transition
    if (!fresh) s.style.fontSize = was;
    if (fresh) { s.style.left = W / 2 - w / 2 + 'px'; s.style.top = H / 2 - h / 2 + 'px'; s.style.opacity = '0'; }
    void s.offsetWidth; s.style.transition = ''; s.style.fontSize = f + 'px';
    for (let k = 0; k < 2400; k++) {
      const a = k * 0.32, r = 3.2 * Math.sqrt(k) * Math.min(1.6, W / H);
      const x = W / 2 + r * Math.cos(a) * (W / H) * 0.62 - w / 2, y = H / 2 + r * Math.sin(a) - h / 2;
      if (x < 2 || y < 2 || x + w > W - 2 || y + h > H - 2) continue;
      if (placed.some((p) => x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y)) continue;
      placed.push({ x, y, w, h }); s.dataset.at = 1; s.style.display = ''; s.style.left = x + 5 + 'px'; s.style.top = y + 'px'; s.style.opacity = '1'; s.style.setProperty('--d', i * 40 + 'ms'); return;
    }
    s.style.display = 'none';   // ไม่มีที่ว่าง (คำที่ซ้ำน้อยมาก)
  });
}

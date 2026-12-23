// ส่งคะแนนของชุดข้อสอบกระดาษเข้าสมุดคะแนน (ใช้ร่วมกัน: หน้าสอบ · หน้าสแกนทั้งสองแบบ) — ส่งเมื่อครูกดเท่านั้น
import { esc } from './ui.js';
import { kindOf, CATS } from './exam-kind.js?v=20261223a';
const css = `.tb-dlg{width:min(520px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;border:0;border-radius:24px;padding:22px;color:#241A4D;background:#fff;font:400 16px/1.65 'IBM Plex Sans Thai Looped',sans-serif}.tb-dlg::backdrop{background:rgba(20,12,50,.55)}
.tb-dlg h3{margin:0 0 2px;font:600 22px/1.45 'Prompt','Mitr',sans-serif}.tb-dlg p{margin:0 0 12px}.tb-dlg label{display:block;margin:0 0 12px;font-weight:600}.tb-dlg :is(input,select){display:block;width:100%;min-height:48px;margin-top:4px;padding:8px 14px;border:2px solid #D8D1F0;border-radius:14px;background:#fff;color:inherit;font:500 16px/1.5 inherit;font-family:inherit}
.tb-dlg ul{list-style:none;margin:0 0 14px;padding:0;border-top:1px solid #E6E1F5}.tb-dlg li{display:flex;gap:10px;justify-content:space-between;padding:9px 2px;border-bottom:1px solid #E6E1F5}.tb-dlg li em{font-style:normal;font-weight:600;text-align:right}.tb-dlg li.ok em{color:#0B7A43}.tb-dlg li.bad em{color:#B4232F}
.tb-warn{padding:10px 14px;border-radius:14px;background:#FFF1D6;color:#6B4300}.tb-row{display:flex;gap:10px}.tb-row button{flex:1;min-height:52px;border:0;border-radius:99px;font:600 17px/1.4 'Prompt','Mitr',sans-serif;cursor:pointer;background:#ECE8F8;color:#33276B}.tb-row .go{flex:1.6;background:#0F8A55;color:#fff}.tb-row button:disabled{opacity:.6;cursor:default}`;
const pts = (p) => (+p?.pts === 0.5 ? 0.5 : 1), clsId = (p, s) => p.rosterCls?.[s] ?? p.classId ?? '';
let dlg = null;
/* p = ชุดข้อสอบ (ผลใน results), bookApi = ตัวเรียกสมุดคะแนน, onSent(info) = บันทึกว่าเคยส่งแล้ว */
export function sendToBook({ pid, p, results, bookApi, onSent }) {
  if (!dlg) { document.head.append(Object.assign(document.createElement('style'), { textContent: css })); dlg = document.createElement('dialog'); dlg.className = 'tb-dlg'; document.body.append(dlg); dlg.addEventListener('cancel', (e) => { if (dlg.dataset.busy) e.preventDefault(); }); }
  const res = Object.values(results || p.results || {}).filter((r) => r?.sid), miss = (p.key || []).filter((k) => k < 0).length, max = (p.n - miss) * pts(p), kind = kindOf(p);
  const groups = {}; for (const r of res) { const c = p.roster?.[r.sid] != null && clsId(p, r.sid); if (c) (groups[c] ||= []).push(r); }
  const ids = Object.keys(groups), size = {}; for (const s of Object.keys(p.roster || {})) size[clsId(p, s)] = (size[clsId(p, s)] || 0) + 1;
  const nameOf = (c) => p.classes?.[c] || p.className || 'ห้อง', off = res.length - ids.reduce((t, c) => t + groups[c].length, 0), done = {};
  const row = (c) => `<li data-c="${esc(c)}" class="${done[c]?.ok ? 'ok' : done[c] ? 'bad' : ''}"><span>${esc(nameOf(c))}</span><em>${done[c]?.t || `ตรวจแล้ว ${groups[c].length}/${size[c] || groups[c].length} คน`}</em></li>`;
  dlg.innerHTML = `<h3>ส่งคะแนนเข้าสมุดคะแนน</h3><p>${esc([p.subjCode, p.subject].filter(Boolean).join(' ') || 'ไม่ระบุวิชา')} · เต็ม ${max} คะแนน</p>
    ${ids.length ? `<label>ชื่อช่องคะแนน<input id="tbName" maxlength="80" value="${esc('สอบ ' + p.title)}"></label>
    <label>ประเภท<select id="tbCat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}"${k === kind ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <ul>${ids.map(row).join('')}</ul>
    ${miss ? `<p class="tb-warn">ยังไม่ได้ใส่เฉลย ${miss} ข้อ คะแนนเต็มจะเป็น ${max} ไปก่อน ใส่เฉลยครบแล้วส่งซ้ำได้</p>` : ''}${off ? `<p class="tb-warn">มี ${off} คนไม่อยู่ในรายชื่อห้อง จะไม่ถูกส่ง</p>` : ''}
    <p>ถ้าเคยส่งชุดนี้แล้ว ช่องเดิมจะอัปเดต ไม่สร้างช่องซ้ำ</p>` : '<p class="tb-warn">ยังไม่มีคนที่ตรวจแล้วในชุดนี้</p>'}
    <div class="tb-row"><button type="button" id="tbX">ปิด</button>${ids.length ? '<button type="button" class="go" id="tbGo">ส่งคะแนน</button>' : ''}</div>`;
  const $ = (s) => dlg.querySelector(s); $('#tbX').onclick = () => dlg.close();
  if (ids.length) $('#tbGo').onclick = async () => {
    const name = $('#tbName').value.trim() || 'สอบ ' + p.title, cat = $('#tbCat').value, todo = ids.filter((c) => !done[c]?.ok), go = $('#tbGo'); let auth = false;
    dlg.dataset.busy = 1; for (const b of dlg.querySelectorAll('button,input,select')) b.disabled = true; go.textContent = 'กำลังส่ง…';
    for (const c of todo) {
      const li = dlg.querySelector(`li[data-c="${CSS.escape(c)}"]`), body = { action: 'setexam', classId: c, ext: 'paper-' + pid, name, max, cat, entries: groups[c].map((r) => ({ code: r.sid, score: r.score })) };
      li.lastElementChild.textContent = 'กำลังส่ง…';
      // สมุดคะแนนตอบช้าหรือหลุดได้เมื่อส่งหลายห้องติดกัน → ลองซ้ำเองสูงสุด 3 ครั้ง
      for (let k = 0; !auth; k++) {
        try { const j = await bookApi(body), m = (j.missing || []).filter(Boolean); done[c] = { ok: true, t: `✓ ส่งแล้ว ${j.set.length} คน${m.length ? ` (ไม่พบเลข ${m.join(', ')})` : ''}` }; break; }
        catch (e) { console.warn('setexam', e); if (e?.error === 'auth') auth = true; if (auth || k >= 2) { done[c] = { t: auth ? 'ต้องล็อกอินใหม่' : 'ส่งไม่สำเร็จ' }; break; } li.lastElementChild.textContent = `ลองใหม่ครั้งที่ ${k + 2}…`; await new Promise((r) => setTimeout(r, 2000 * (k + 1))); }
      }
      li.outerHTML = row(c);
      if (auth) break;
    }
    delete dlg.dataset.busy; const bad = ids.filter((c) => !done[c]?.ok), n = ids.filter((c) => done[c]?.ok).reduce((t, c) => t + groups[c].length, 0);
    for (const b of dlg.querySelectorAll('button')) b.disabled = false;
    if (bad.length) { go.textContent = `ส่งอีกครั้ง (${bad.length} ห้อง)`; $('#tbName').disabled = $('#tbCat').disabled = false; } else { go.remove(); $('#tbX').textContent = 'เสร็จแล้ว'; onSent?.({ at: Date.now(), n }); }
  };
  if (!dlg.open) dlg.showModal();
}

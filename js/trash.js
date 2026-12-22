// ถังขยะ: ของที่กดลบย้ายมาเก็บที่ quiz/banks/{uid}/trash ก่อน กู้คืนได้เอง (ไม่ลบทิ้งอัตโนมัติ)
import { esc, toast } from './ui.js';

const NAME = { quizzes: 'ชุดคำถามเกม', examSets: 'ชุดข้อสอบ', papers: 'ข้อสอบกระดาษ' };
// ย้ายลงถังขยะและลบของเดิมในคำสั่งเดียว (สำเร็จทั้งคู่ หรือไม่เกิดอะไรเลย)
export async function toTrash(DB, uid, kind, id, title, data) {
  await DB.update(`quiz/banks/${uid}`, {
    [`trash/${kind}-${id}`]: { kind, id, title: String(title || 'ไม่มีชื่อ').slice(0, 150), at: Date.now(), data: JSON.stringify(data) },
    [`${kind}/${id}`]: null,
  });
}
export async function openTrash(DB, uid, kinds, onRestore) {
  const base = `quiz/banks/${uid}`;
  let all; try { all = (await DB.get(`${base}/trash`)) || {}; } catch (e) { console.error(e); return toast('เปิดถังขยะไม่ได้ — ตรวจอินเทอร์เน็ต'); }
  const dlg = document.createElement('dialog'); dlg.className = 'trash-dlg';
  const draw = () => {
    const list = Object.entries(all).filter(([, t]) => kinds.includes(t.kind)).sort((a, b) => b[1].at - a[1].at);
    dlg.innerHTML = `<h3>🗑 ถังขยะ</h3><p>${list.length ? 'กด “กู้คืน” เพื่อเอากลับไปที่เดิม' : 'ไม่มีอะไรในถังขยะ'}</p><ul>${list.map(([k, t]) => `<li><span><b>${esc(t.title)}</b><small>${NAME[t.kind] || ''} · ลบเมื่อ ${new Date(t.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</small></span><button type="button" class="btn green sm" data-back="${esc(k)}">↩ กู้คืน</button><button type="button" class="btn light sm" data-kill="${esc(k)}">ลบถาวร</button></li>`).join('')}</ul><div class="row end"><button type="button" class="btn" data-x>ปิด</button></div>`;
  };
  dlg.onclick = async (e) => {
    const b = e.target.closest('button'); if (e.target === dlg || b?.dataset.x != null) return dlg.close();
    const k = b?.dataset.back || b?.dataset.kill; if (!k) return;
    const t = all[k]; b.disabled = true;
    try {
      if (b.dataset.kill) {
        if (!confirm(`ลบ “${t.title}” ถาวร?\nกู้คืนไม่ได้อีก`)) { b.disabled = false; return; }
        await DB.remove(`${base}/trash/${k}`);
      } else {
        if (await DB.get(`${base}/${t.kind}/${t.id}`)) { b.disabled = false; return toast('มีชุดนี้อยู่แล้ว'); }
        await DB.update(base, { [`${t.kind}/${t.id}`]: JSON.parse(t.data), [`trash/${k}`]: null });
        toast('กู้คืนแล้ว ✓'); await onRestore?.(t);
      }
      delete all[k]; draw();
    } catch (err) { console.error(err); b.disabled = false; toast('ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  };
  dlg.onclose = () => dlg.remove();
  draw(); document.body.append(dlg); dlg.showModal();
}

// คิวบันทึกในเครื่อง: เก็บลงเครื่องก่อน → ส่ง → สำเร็จจึงลบออก (เน็ตหลุดหรือปิดหน้าก็ไม่หาย) · ใช้คิวเดียวกับหน้าตรวจกากบาท
const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
export function writeQueue({ db, me, onState = () => {} }) {
  const KEY = () => `xscan.pending.${me()}`; let busy = false;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY()) || '{}'); } catch { return {}; } };
  const save = (q) => { try { localStorage.setItem(KEY(), JSON.stringify(q)); } catch (e) { console.warn('queue', e); } };
  const count = () => (me() ? Object.keys(read()).length : 0), drop = (k, at) => { const q = read(); if (q[k]?.at === at) { delete q[k]; save(q); } };
  async function set(path, v) {
    const at = Date.now(), q = read(); q[path] = { p: path, v, k: 'set', at }; save(q);
    try { await wait(db().set(path, v), 9000); drop(path, at); onState(count()); return true; } catch (e) { console.warn('queued', path, e); onState(count()); return false; }
  }
  async function flush() {
    if (busy || !me() || !db()) return; const q = read(), ks = Object.keys(q).sort((a, b) => q[a].at - q[b].at); if (!ks.length) return onState(0);
    busy = true; try { for (const k of ks) { const it = q[k], p = it.p || k; await wait(it.k === 'update' ? db().update(p, it.v) : db().set(p, it.v), 9000); drop(k, it.at); } } catch { /* ยังไม่มีเน็ต รอรอบหน้า */ } finally { busy = false; onState(count()); }
  }
  // ผลที่ยังส่งไม่ถึง ให้เห็นเป็น "ตรวจแล้ว" ด้วย
  const local = (pre) => { const q = read(), o = {}; for (const k in q) { const p = q[k].p || k; if (p.startsWith(pre) && q[k].k === 'set' && q[k].v) o[p.slice(pre.length)] = { ...q[k].v, pending: true }; } return o; };
  addEventListener('online', flush); setInterval(() => { if (navigator.onLine !== false && count()) flush(); }, 20000);
  addEventListener('beforeunload', (e) => { if (count()) { e.preventDefault(); e.returnValue = ''; } });
  return { set, flush, count, local };
}

// อ่านกระดาษกากบาทในเธรดแยก — หน้าจอไม่ค้างระหว่างประมวลผลรูปใหญ่บนมือถือ
import { readXSheet } from './xmark.js?v=20261221h';
self.onmessage = (e) => {
  try { self.postMessage(readXSheet(e.data.img, e.data.n, e.data.manual || null, e.data.opt || {})); }
  catch (err) { self.postMessage({ ok: false, why: 'error', msg: String(err && err.message || err) }); }
};

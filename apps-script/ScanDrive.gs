/**
 * Ghost Class · บันทึกภาพกระดาษคำตอบที่ตรวจแล้วลง Google Drive ของครู
 *
 * วิธีติดตั้ง (ทำครั้งเดียว — ดูขั้นตอนละเอียดใน apps-script/README.md)
 *   1) เปิด https://script.google.com ด้วยบัญชี tanaphon@wangchan.ac.th → โปรเจกต์ใหม่ → วางโค้ดนี้แทนของเดิม → บันทึก
 *   2) Deploy > New deployment > ประเภท Web app
 *        Execute as: Me   ·   Who has access: Anyone
 *   3) อนุญาตสิทธิ์ (Drive) → คัดลอก Web app URL ไปวางในหน้า "สแกนตรวจข้อสอบ" → ปุ่ม ☁️ Drive
 *
 * ความปลอดภัย: ทุกคำขอต้องแนบ Firebase ID token ของครู (ตรวจกับ Google ทุกครั้ง จำผล 30 นาที)
 * ไฟล์ชื่อซ้ำในโฟลเดอร์เดียวกัน (สแกนแผ่นเดิมซ้ำ) → ไฟล์เก่าถูกย้ายไป "ถังขยะ" ของ Drive (กู้คืนได้ภายใน 30 วัน)
 */
const TEACHER_EMAILS = ['tanaphon@wangchan.ac.th'];
const FIREBASE_API_KEY = 'AIzaSyAtzOh4utxj9-ry2PNWH7YrqMb_UjuaNOs'; // โปรเจกต์ quizlive-wcw (ใช้ตรวจ token เท่านั้น)

function authOk_(p) {
  const tok = String(p.idToken || '');
  if (tok.length < 100) return false;
  const cache = CacheService.getScriptCache();
  const key = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tok));
  const hit = cache.get(key);
  if (hit) return hit === '1';
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({idToken: tok}), muteHttpExceptions: true
  });
  let ok = false;
  if (r.getResponseCode() === 200) {
    const u = (JSON.parse(r.getContentText()).users || [])[0];
    ok = !!u && u.emailVerified === true && TEACHER_EMAILS.indexOf(String(u.email || '').toLowerCase()) >= 0;
  }
  cache.put(key, ok ? '1' : '0', ok ? 1800 : 60);
  return ok;
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet() { return out_({ok: true, app: 'ghost-class-scan-drive'}); }

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (x) { return out_({ok: false, error: 'ข้อมูลไม่ถูกต้อง'}); }
  if (!authOk_(p)) return out_({ok: false, error: 'ไม่มีสิทธิ์ — ล็อกอินด้วยบัญชีครูแล้วลองใหม่'});
  if (p.action === 'ping') return out_({ok: true, email: Session.getEffectiveUser().getEmail()});
  if (p.action !== 'scanImage') return out_({ok: false, error: 'ไม่รู้จักคำสั่ง'});

  const folderName = String(p.folder || '').replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150) || 'ตรวจข้อสอบ';
  const name = String(p.name || '');
  if (!/^[0-9A-Za-z_-]{1,20}\.(jpg|png)$/.test(name)) return out_({ok: false, error: 'ชื่อไฟล์ไม่ถูกต้อง'});
  const mime = /\.png$/.test(name) ? 'image/png' : 'image/jpeg';

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const root = DriveApp.getRootFolder(), it = root.getFoldersByName(folderName);
    const folder = it.hasNext() ? it.next() : root.createFolder(folderName);
    let replaced = 0;
    const old = folder.getFilesByName(name);
    while (old.hasNext()) { old.next().setTrashed(true); replaced++; }
    const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(String(p.data || '')), mime, name));
    return out_({ok: true, id: f.getId(), url: f.getUrl(), folderUrl: folder.getUrl(), folder: folderName, replaced: replaced});
  } catch (x) {
    return out_({ok: false, error: String(x && x.message || x)});
  } finally {
    lock.releaseLock();
  }
}

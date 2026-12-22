// ชั้นเชื่อมต่อข้อมูลแบบ realtime — ใช้ API เดียวกันทั้ง Firebase และโหมดทดลอง (local)
import { FIREBASE, TEACHER_EMAILS } from './config.js';

const FB_V = '10.12.2';
export const TS = { '.sv': 'timestamp' }; // เวลาเซิร์ฟเวอร์ (Firebase เข้าใจ object นี้โดยตรง)

export const isTeacher = (u) => !!u && !u.isAnonymous && u.emailVerified !== false && TEACHER_EMAILS.includes((u.email || '').toLowerCase());

// host = true → ไม่ล็อกอินแบบไม่ระบุตัวตนให้อัตโนมัติ (ครูต้องล็อกอินด้วย Google)
export async function connect({ host = false } = {}) {
  const forceLocal = new URLSearchParams(location.search).has('local');
  if (!forceLocal && FIREBASE && FIREBASE.databaseURL) return firebaseDB(host);
  return localDB();
}

// เน็ตสะดุดชั่วครู่ → ลองใหม่เอง 2 ครั้งก่อนแจ้งว่าเชื่อมต่อไม่ได้
async function retry(fn, n = 2) {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) { if (i >= n) throw e; console.warn('retry', e); await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
  }
}
// หลุดเกิน 5 วินาที → แถบแดงด้านบน หายเองเมื่อต่อกลับได้ (Firebase ส่งข้อมูลที่ค้างให้เอง)
let netT = 0, wasOn = false;
function netBar(on) {
  clearTimeout(netT);
  if (on) { wasOn = true; document.getElementById('gcNet')?.remove(); return; }
  if (!wasOn) return;
  netT = setTimeout(() => {
    if (document.hidden) return netBar(false);
    if (document.getElementById('gcNet')) return;
    const b = document.createElement('div'); b.id = 'gcNet'; b.setAttribute('role', 'status'); b.textContent = '📡 อินเทอร์เน็ตหลุด — กำลังต่อใหม่…'; document.body.append(b);
  }, 5000);
}

async function firebaseDB(host) {
  const base = `https://www.gstatic.com/firebasejs/${FB_V}/`;
  const [{ initializeApp }, A, D] = await retry(() => Promise.all([
    import(base + 'firebase-app.js'),
    import(base + 'firebase-auth.js'),
    import(base + 'firebase-database.js'),
  ]));
  const app = initializeApp(FIREBASE, 'quizlive');
  const auth = A.getAuth(app);
  await auth.authStateReady();
  // จำไว้ว่าเครื่องนี้ล็อกอินครูอยู่ (ทุกหน้าใช้ร่วมกัน) — หน้าอื่นจะไม่โชว์ปุ่มล็อกอินระหว่างรอ
  A.onAuthStateChanged(auth, (u) => { try { isTeacher(u) ? localStorage.setItem('gc_teacher', '1') : localStorage.removeItem('gc_teacher'); } catch {} });
  if (!host && !auth.currentUser) await retry(() => A.signInAnonymously(auth));
  const db = D.getDatabase(app);
  const r = (p) => D.ref(db, p);
  let offset = 0;
  D.onValue(r('.info/serverTimeOffset'), (s) => (offset = s.val() || 0));
  D.onValue(r('.info/connected'), (s) => netBar(!!s.val()));
  return {
    mode: 'firebase',
    get uid() { return auth.currentUser?.uid; },
    user: () => auth.currentUser,
    onUser: (cb) => A.onAuthStateChanged(auth, cb),
    signIn: async () => {
      const prov = new A.GoogleAuthProvider();
      // บัญชีครูที่ล็อกอิน Google อยู่แล้วเข้าได้เลย — ให้เลือกบัญชีเฉพาะตอนใช้บัญชีผิดอยู่
      const wrong = auth.currentUser && !auth.currentUser.isAnonymous && !isTeacher(auth.currentUser);
      prov.setCustomParameters({ login_hint: TEACHER_EMAILS[0], ...(wrong ? { prompt: 'select_account' } : {}) });
      await A.signInWithPopup(auth, prov);
    },
    signOut: () => A.signOut(auth),
    now: () => Date.now() + offset,
    get: async (p) => (await D.get(r(p))).val(),
    set: (p, v) => D.set(r(p), v),
    update: (p, o) => D.update(r(p), o),
    remove: (p) => D.remove(r(p)),
    on: (p, cb) => D.onValue(r(p), (s) => cb(s.val())),
    onDisconnect: (p, v) => D.onDisconnect(r(p)).set(v),
    connected: (cb) => D.onValue(r('.info/connected'), (s) => cb(!!s.val())),
  };
}

function localDB() {
  const KEY = 'quizlive:db';
  let uid = sessionStorage.getItem('quizlive:uid');
  if (!uid) {
    uid = 'u' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem('quizlive:uid', uid);
  }
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('quizlive') : null;
  const load = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  };
  let tree = load();
  const listeners = new Set();
  const split = (p) => p.split('/').filter(Boolean);
  const getAt = (t, p) => {
    let n = t;
    for (const k of split(p)) {
      if (n == null || typeof n !== 'object') return null;
      n = n[k];
    }
    return n === undefined ? null : n;
  };
  const resolve = (v) => {
    if (v && typeof v === 'object') {
      if (v['.sv'] === 'timestamp') return Date.now();
      const o = Array.isArray(v) ? [] : {};
      for (const k in v) o[k] = resolve(v[k]);
      return o;
    }
    return v;
  };
  const setAt = (p, v) => {
    const ks = split(p);
    const chain = [tree];
    let n = tree;
    for (let i = 0; i < ks.length - 1; i++) {
      if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') {
        if (v == null) return;
        n[ks[i]] = {};
      }
      n = n[ks[i]];
      chain.push(n);
    }
    const last = ks[ks.length - 1];
    if (v == null) {
      delete n[last];
      for (let i = chain.length - 1; i > 0; i--) {
        if (Object.keys(chain[i]).length) break;
        delete chain[i - 1][ks[i - 1]];
      }
    } else n[last] = v;
  };
  const fire = () => {
    for (const l of listeners) {
      const s = JSON.stringify(getAt(tree, l.path));
      if (s !== l.last) {
        l.last = s;
        try { l.cb(JSON.parse(s)); } catch (e) { console.error(e); }
      }
    }
  };
  const commit = async (fn) => {
    tree = load();
    fn();
    localStorage.setItem(KEY, JSON.stringify(tree));
    bc && bc.postMessage(1);
    fire();
  };
  const refresh = () => { tree = load(); fire(); };
  if (bc) bc.onmessage = refresh;
  window.addEventListener('storage', (e) => e.key === KEY && refresh());

  return {
    mode: 'local',
    uid,
    // โหมดทดลองในเครื่อง: ถือว่าเป็นครูอัตโนมัติ (ไม่มีข้อมูลจริงให้ป้องกัน)
    user: () => ({ uid, email: TEACHER_EMAILS[0], isAnonymous: false }),
    onUser: (cb) => { queueMicrotask(() => cb({ uid, email: TEACHER_EMAILS[0], isAnonymous: false })); return () => {}; },
    signIn: async () => {},
    signOut: async () => {},
    now: () => Date.now(),
    get: async (p) => { tree = load(); return JSON.parse(JSON.stringify(getAt(tree, p))); },
    set: (p, v) => commit(() => setAt(p, resolve(v))),
    update: (p, o) => commit(() => { for (const k in o) setAt(p + '/' + k, resolve(o[k])); }),
    remove: (p) => commit(() => setAt(p, null)),
    on: (p, cb) => {
      const l = { path: p, cb, last: undefined };
      listeners.add(l);
      queueMicrotask(() => {
        l.last = JSON.stringify(getAt(tree, p));
        cb(JSON.parse(l.last));
      });
      return () => listeners.delete(l);
    },
    onDisconnect: (p, v) => {
      window.addEventListener('pagehide', () => {
        tree = load(); setAt(p, v);
        localStorage.setItem(KEY, JSON.stringify(tree));
        bc && bc.postMessage(1);
      });
    },
    connected: (cb) => cb(true),
  };
}

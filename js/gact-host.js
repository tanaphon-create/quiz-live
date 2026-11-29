// ตอบคำถามกลุ่ม (จอครู): กลุ่มละ 1 เครื่อง · เปิดคำถาม → กลุ่มเลือก A B C D → ครูกดเฉลย → กลุ่มที่ถูกได้คะแนน
// ข้อมูลห้อง quiz/gact/{pin}: meta · groups · devs/{gid}=uid ของเครื่องกลุ่ม · cur (ข้อปัจจุบัน) · ans/{qn}/{gid} · log/{qn}
import { connect, TS, isTeacher } from './db.js';
import { SCOREBOOK_API } from './config.js';
import { sfx, setMuted, isMuted, unlock } from './sound.js';
import { $, $$, esc, show, toast, confetti, VCOLORS, MASCOTS, mascotOf } from './ui.js';
import { renderAvatar } from './avatar.js?v=20261129a';

const L = ['A', 'B', 'C', 'D'];
const LC = { A: '#FF5D73', B: '#3BA3FF', C: '#F5A524', D: '#22C58B' };
const qs = new URLSearchParams(location.search);
let DB = null, authed = '', books = null, src = 'custom', bank = {};
let pin = '', R = '', meta = {}, groups = {}, devs = {}, cur = {}, ans = {}, unsubs = [], ansUnsub = null, pick = null;
const av = (g) => renderAvatar(mascotOf(g), { bg: false });

/* ───────── ล็อกอิน (ใช้ร่วมกับทุกระบบ) ───────── */
const ready = connect({ host: true }).then((d) => { DB = d; d.onUser(onUser); return d; })
  .catch((e) => { console.error(e); document.documentElement.classList.remove('gc-wait'); $('#loginMsg').textContent = 'เชื่อมต่อไม่ได้ — ตรวจอินเทอร์เน็ตแล้วรีเฟรช'; });
async function onUser(u) {
  if (u && isTeacher(u)) {
    if (authed === u.uid) return;
    authed = u.uid; document.documentElement.classList.remove('gc-wait');
    const last = sessionStorage.getItem('gc_gact_pin');
    if (last) { const m = await DB.get(`quiz/gact/${last}/meta`).catch(() => null); if (m && m.state !== 'end' && m.hostUid === DB.uid) { pin = last; return enterLive(); } }
    show('setup'); loadSources();
    return;
  }
  authed = ''; show('login'); document.documentElement.classList.remove('gc-wait');
  const wrongAcc = u && !u.isAnonymous;
  $('#loginMsg').innerHTML = wrongAcc ? `⛔ อีเมล <b>${esc(u.email)}</b> ไม่มีสิทธิ์` : '';
  $('#loginBtn').hidden = !!wrongAcc; $('#switchBtn').hidden = !wrongAcc;
}
$('#loginBtn').onclick = async () => { if (!(await ready)) return; try { await DB.signIn(); } catch (e) { $('#loginMsg').textContent = e.code === 'auth/popup-closed-by-user' ? '' : 'ล็อกอินไม่สำเร็จ ลองใหม่อีกครั้ง'; } };
$('#switchBtn').onclick = () => DB.signOut();

async function bookApi(body) {
  const tok = DB.mode === 'firebase' ? await DB.user().getIdToken() : 'local-test';
  const r = await fetch(SCOREBOOK_API, { method: 'POST', body: JSON.stringify({ ...body, idToken: tok }) });
  let j; try { j = await r.json(); } catch { throw { error: 'bad_response' }; }
  if (!j.ok) throw j;
  return j;
}

/* ───────── ตั้งค่า ───────── */
$('#srcSeg').onclick = (e) => {
  const b = e.target.closest('[data-src]'); if (!b) return;
  src = b.dataset.src; $$('#srcSeg button').forEach((x) => x.classList.toggle('on', x === b));
  $('#srcBook').hidden = src !== 'book'; $('#srcCustom').hidden = src !== 'custom';
  if (src === 'book' && !books) loadBooks();
};
async function loadSources() {
  // ชุดคำถาม: จากเกมคำถาม + คลังข้อสอบ (ใช้ได้เฉพาะข้อแบบตัวเลือก)
  const [qz, ex] = await Promise.all([DB.get(`quiz/banks/${DB.uid}/quizzes`).catch(() => null), DB.get(`quiz/banks/${DB.uid}/examSets`).catch(() => null)]);
  bank = {};
  const add = (kind, s) => {
    const q = (s?.questions || []).filter((x) => String(x?.text || '').trim() && (x.choices || []).filter((c) => String(c ?? '').trim()).length >= 2);
    if (q.length) bank[kind + ':' + s.id] = { title: s.title || 'ชุดคำถาม', kind, subject: s.subject || '', questions: q };
  };
  Object.values(qz || {}).forEach((s) => add('game', s)); Object.values(ex || {}).forEach((s) => add('exam', s));
  const opt = (k) => `<option value="${esc(k)}">${esc(bank[k].title)} (${bank[k].questions.length} ข้อ)</option>`;
  const g = Object.keys(bank).filter((k) => k.startsWith('game:')), x = Object.keys(bank).filter((k) => k.startsWith('exam:'));
  $('#selQuiz').innerHTML = '<option value="">— ไม่ใช้ชุดคำถาม: ครูถามเอง กลุ่มตอบ A B C D —</option>'
    + (g.length ? `<optgroup label="🎮 ชุดคำถามเกม">${g.map(opt).join('')}</optgroup>` : '')
    + (x.length ? `<optgroup label="📝 คลังข้อสอบ">${x.map(opt).join('')}</optgroup>` : '');
}
async function loadBooks() {
  $('#bookHint').textContent = 'กำลังโหลดสมุดคะแนน…';
  try { books = (await bookApi({ action: 'classes' })).classes || []; }
  catch (e) { books = []; $('#bookHint').textContent = 'โหลดสมุดคะแนนไม่ได้ — ใช้ “กำหนดจำนวนกลุ่มเอง” แทนได้'; return; }
  $('#selClass').innerHTML = books.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('') || '<option value="">— ไม่มีห้อง —</option>';
  fillSets();
}
function fillSets() {
  const c = books?.find((x) => x.id === $('#selClass').value), sets = c?.sets || [];
  $('#selSet').innerHTML = sets.map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${s.groups.length} กลุ่ม)</option>`).join('') || '<option value="">— ห้องนี้ยังไม่มีชุดกลุ่ม —</option>';
  $('#bookHint').textContent = !c ? '' : sets.length ? 'ใช้ชื่อกลุ่มและรายชื่อสมาชิกจากสมุดคะแนน · ตัวแทนกลุ่มสแกนเข้าเครื่องเดียว' : 'ห้องนี้ยังไม่มีชุดกลุ่ม — จัดกลุ่มในสมุดคะแนนก่อน หรือใช้แบบกำหนดเอง';
}
$('#selClass').onchange = fillSets;

$('#openBtn').onclick = async () => {
  unlock(); if (!(await ready)) return;
  let gl = [], title = $('#gaTitle').value.trim(), sub = '';
  if (src === 'book') {
    const c = books?.find((x) => x.id === $('#selClass').value), set = c?.sets.find((s) => s.id === $('#selSet').value);
    if (!c || !set) return toast('เลือกห้องและชุดกลุ่มก่อน (หรือใช้แบบกำหนดเอง)');
    const nameOf = new Map(c.students.map((s) => [s.code, s.name]));
    gl = set.groups.map((g) => ({ name: g.name, members: g.members.map((code) => nameOf.get(code) || code) }));
    title ||= c.name; sub = `${c.name} · ${set.name}`;
  } else {
    const n = Math.max(2, Math.min(12, +$('#nGroups').value || 6));
    gl = Array.from({ length: n }, (_, i) => ({ name: 'กลุ่ม ' + (i + 1), members: [] }));
    title ||= 'ตอบคำถามกลุ่ม'; sub = `${n} กลุ่ม`;
  }
  const qk = $('#selQuiz').value, qset = qk ? bank[qk] : null;
  const paper = qset ? qset.questions.map((q) => ({ text: String(q.text), choices: (q.choices || []).slice(0, 4).map((c) => String(c ?? '')), correct: +q.correct || 0 })) : null;
  if (qset) sub += ` · ${qset.title}`;
  $('#openBtn').disabled = true;
  try {
    do { pin = String(100000 + Math.floor(Math.random() * 900000)); } while (await DB.get(`quiz/gact/${pin}/meta`));
    const gobj = {};
    gl.forEach((g, i) => (gobj['g' + (i + 1)] = { no: i + 1, name: g.name, color: VCOLORS[i % VCOLORS.length], score: 0, members: g.members, avatar: MASCOTS[i % MASCOTS.length] }));
    await DB.set(`quiz/gact/${pin}`, {
      meta: { hostUid: DB.uid, title, sub, pts: Math.max(1, Math.min(10, +$('#gaPts').value || 1)), state: 'live', nq: paper ? paper.length : 0, createdAt: TS },
      groups: gobj, cur: { qn: 0, open: false, revealed: false },
      ...(paper ? { paper } : {}),
    });
    enterLive();
  } catch (err) { console.error(err); toast('เปิดกิจกรรมไม่สำเร็จ ลองใหม่อีกครั้ง'); }
  $('#openBtn').disabled = false;
};

/* ───────── จอหน้าห้อง ───────── */
let paper = null;
async function enterLive() {
  R = `quiz/gact/${pin}`; sessionStorage.setItem('gc_gact_pin', pin);
  paper = (await DB.get(`${R}/paper`)) || null;
  $('#lvPin').textContent = pin; show('live');
  const on = (p, cb) => unsubs.push(DB.on(`${R}/${p}`, cb));
  on('meta', (v) => { meta = v || {}; $('#lvTitle').textContent = meta.title || ''; $('#lvSub').textContent = meta.sub || ''; });
  on('groups', (v) => { groups = v || {}; drawGroups(); });
  on('devs', (v) => {
    const before = Object.keys(devs).length; devs = v || {};
    if (Object.keys(devs).length > before) sfx.pop();
    $('#lvDev').textContent = `${Object.keys(devs).length}/${Object.keys(groups).length || '–'}`; drawGroups();
  });
  on('cur', (v) => {
    const prevQ = cur.qn; cur = v || {};
    if (cur.qn !== prevQ) { ansUnsub && ansUnsub(); ans = {}; ansUnsub = DB.on(`${R}/ans/${cur.qn}`, (a) => { const n0 = Object.keys(ans).length; ans = a || {}; if (Object.keys(ans).length > n0) sfx.tap(); draw(); }); pick = paper?.[cur.qn - 1] ? L[paper[cur.qn - 1].correct] : null; }
    draw();
  });
}
const gList = () => Object.entries(groups).sort((a, b) => a[1].no - b[1].no);
const qOf = (n) => paper?.[n - 1] || null;

function draw() { drawQ(); drawCtrl(); drawGroups(); }
function drawQ() {
  const box = $('#gaQ'), q = qOf(cur.qn);
  if (!cur.qn) {
    box.innerHTML = `<div class="ga-wait"><div class="ga-big">🅰️🅱️</div><h2>พร้อมเริ่มกิจกรรม</h2>
      <p>ให้ <b>ตัวแทนกลุ่มละ 1 คน</b> สแกน QR (กดปุ่ม 📱 PIN ด้านบน) แล้วเลือกกลุ่มของตัวเอง<br>กลุ่มที่มีเครื่องเข้าแล้ว เครื่องอื่นจะเข้าซ้ำไม่ได้</p>
      ${paper ? `<p class="muted">ชุดคำถาม ${paper.length} ข้อ — กด “เริ่มข้อ 1” เมื่อทุกกลุ่มพร้อม</p>` : '<p class="muted">ครูถามเอง (ปากเปล่า/สไลด์/กระดาน) แล้วกด “เปิดรับคำตอบ”</p>'}</div>`;
    return;
  }
  const counts = Object.fromEntries(L.map((k) => [k, 0])); Object.values(ans).forEach((a) => { if (counts[a.c] != null) counts[a.c]++; });
  const total = Object.values(ans).length || 1;
  const nch = q ? q.choices.filter((c) => String(c).trim()).length : 4;
  box.innerHTML = `<div class="ga-qhead"><span class="ga-qn">ข้อ ${cur.qn}${paper ? ` / ${paper.length}` : ''}</span>
      <span class="ga-state ${cur.revealed ? 'rev' : cur.open ? 'open' : 'closed'}">${cur.revealed ? '✅ เฉลยแล้ว' : cur.open ? '🟢 กำลังรับคำตอบ' : '⏸ ปิดรับคำตอบแล้ว'}</span></div>
    ${q ? `<h2 class="ga-text">${esc(q.text)}</h2>` : `<h2 class="ga-text muted-q">${cur.revealed ? 'เฉลยข้อนี้' : 'ครูอ่านคำถาม — กลุ่มเลือกคำตอบ A B C D'}</h2>`}
    <div class="ga-choices">${L.slice(0, Math.max(2, nch)).map((k) => {
      const right = cur.revealed && cur.correct === k;
      return `<div class="ga-ch ${right ? 'right' : cur.revealed ? 'dim' : ''}" style="--lc:${LC[k]}"><b>${k}</b><span>${q ? esc(q.choices[L.indexOf(k)]) : ''}</span>
        ${cur.revealed ? `<em class="ga-cnt">${counts[k]} กลุ่ม</em><i class="ga-bar" style="width:${(counts[k] / total) * 100}%"></i>` : ''}</div>`;
    }).join('')}</div>`;
}
function drawCtrl() {
  const box = $('#gaCtrl'), n = Object.keys(ans).length, G = Object.keys(groups).length, hasNext = !paper || cur.qn < paper.length;
  if (!cur.qn) { box.innerHTML = `<button class="btn gold big" id="gaStart">${paper ? '▶ เริ่มข้อ 1' : '▶ เปิดรับคำตอบข้อ 1'}</button>`; $('#gaStart').onclick = () => nextQ(); return; }
  if (cur.open) {
    box.innerHTML = `<div class="ga-prog"><b>${n}</b> / ${G} กลุ่มตอบแล้ว<div class="ga-pbar"><i style="width:${G ? (n / G) * 100 : 0}%"></i></div></div>
      <button class="btn big" id="gaClose">⏹ ปิดรับคำตอบ</button>`;
    $('#gaClose').onclick = () => DB.update(`${R}/cur`, { open: false });
    return;
  }
  if (!cur.revealed) {
    box.innerHTML = `<div class="ga-prog"><b>${n}</b> / ${G} กลุ่มตอบ</div>
      <p class="ga-lab">เลือกคำตอบที่ถูก${pick && paper ? ' (ตั้งไว้ตามชุดคำถาม)' : ''}</p>
      <div class="ga-pick">${L.map((k) => `<button class="${pick === k ? 'on' : ''}" style="--lc:${LC[k]}" data-pick="${k}">${k}</button>`).join('')}</div>
      <button class="btn gold big" id="gaReveal" ${pick ? '' : 'disabled'}>✅ เฉลย${pick ? ` ${pick}` : ''}</button>
      <button class="btn light sm" id="gaReopen">↺ เปิดรับคำตอบต่อ</button>`;
    box.querySelector('.ga-pick').onclick = (e) => { const b = e.target.closest('[data-pick]'); if (b) { pick = b.dataset.pick; sfx.tap(); drawCtrl(); } };
    $('#gaReveal').onclick = reveal;
    $('#gaReopen').onclick = () => DB.update(`${R}/cur`, { open: true });
    return;
  }
  const right = Object.values(ans).filter((a) => a.c === cur.correct).length;
  box.innerHTML = `<div class="ga-prog">✅ ถูก <b>${right}</b> กลุ่ม · ได้ +${meta.pts || 1}</div>
    ${hasNext ? `<button class="btn gold big" id="gaNext">ข้อต่อไป ›</button>` : '<p class="ga-lab">🎉 ครบทุกข้อแล้ว</p>'}
    <button class="btn light sm" id="gaEndQ">🏁 สรุปคะแนน / จบกิจกรรม</button>`;
  $('#gaNext') && ($('#gaNext').onclick = () => nextQ());
  $('#gaEndQ').onclick = () => $('#lvEnd').click();
}
function drawGroups() {
  const box = $('#gaGroups'); if (!box) return;
  const showAns = cur.revealed, max = Math.max(1, ...Object.values(groups).map((g) => g.score || 0));
  box.innerHTML = gList().map(([gid, g]) => {
    const a = ans[gid], dev = !!devs[gid];
    const st = !cur.qn ? '' : showAns ? (a ? `<span class="ga-ans ${a.c === cur.correct ? 'ok' : 'bad'}" style="--lc:${LC[a.c]}">${a.c} ${a.c === cur.correct ? '✅' : '❌'}</span>` : '<span class="ga-ans none">ไม่ได้ตอบ</span>')
      : a ? '<span class="ga-ans sent">✔ ตอบแล้ว</span>' : cur.open ? '<span class="ga-ans wait">…</span>' : '<span class="ga-ans none">ไม่ได้ตอบ</span>';
    return `<div class="ga-g ${dev ? '' : 'nodev'} ${showAns && a?.c === cur.correct ? 'win' : ''}" style="--gc:${g.color}">
      <i class="ga-av">${av(g)}</i>
      <div class="ga-gi"><b>${esc(g.name)}</b><small>${dev ? '📱 เข้าแล้ว' : '⚪ ยังไม่มีเครื่อง'}${dev ? ` <button class="ga-rel" data-rel="${gid}" title="ให้เครื่องใหม่เข้ากลุ่มนี้แทน">ปลดเครื่อง</button>` : ''}</small>
        <div class="ga-sbar"><i style="width:${((g.score || 0) / max) * 100}%"></i></div></div>
      <div class="ga-gr"><em>${g.score || 0}</em>${st}</div></div>`;
  }).join('');
}
$('#gaGroups').onclick = async (e) => {
  const b = e.target.closest('[data-rel]'); if (!b) return;
  const g = groups[b.dataset.rel];
  if (!confirm(`ปลดเครื่องของ “${g?.name}”?\nใช้เมื่อเครื่องเดิมแบตหมด/หลุด — ให้ตัวแทนกลุ่มสแกนเข้าใหม่ด้วยเครื่องอื่นได้`)) return;
  await DB.remove(`${R}/devs/${b.dataset.rel}`); toast('ปลดเครื่องแล้ว — สแกนเข้าใหม่ได้');
};

async function nextQ() {
  unlock();
  const qn = (cur.qn || 0) + 1;
  if (paper && qn > paper.length) return;
  pick = paper?.[qn - 1] ? L[paper[qn - 1].correct] : null;
  const q = paper?.[qn - 1];
  await DB.set(`${R}/cur`, { qn, open: true, revealed: false, at: TS, ...(q ? { text: q.text, choices: q.choices } : {}) });
  sfx.whoosh();
}
async function reveal() {
  if (!pick || cur.revealed) return;
  const pts = meta.pts || 1, up = { 'cur/open': false, 'cur/revealed': true, 'cur/correct': pick };
  const winners = Object.entries(ans).filter(([, a]) => a.c === pick).map(([gid]) => gid);
  winners.forEach((gid) => { up[`groups/${gid}/score`] = (groups[gid]?.score || 0) + pts; });
  up[`log/${cur.qn}`] = { correct: pick, ans: Object.fromEntries(Object.entries(ans).map(([g, a]) => [g, a.c])) };
  await DB.update(R, up);
  sfx.reveal(); if (winners.length) setTimeout(() => confetti(90, 2500), 900);
}

/* ───────── QR · เสียง · จบกิจกรรม ───────── */
const joinUrl = () => { const u = new URL('gq.html', location.href); u.search = ''; u.searchParams.set('pin', pin); if (DB?.mode === 'local' && qs.has('local')) u.searchParams.set('local', '1'); return u.href; };
$('#pinPill').onclick = () => {
  $('#qrBigImg').innerHTML = '';
  const size = Math.floor(Math.min(innerWidth * 0.55, innerHeight * 0.78));
  if (window.QRCode) new QRCode($('#qrBigImg'), { text: joinUrl(), width: size, height: size, colorDark: '#2B2350', colorLight: '#ffffff' });
  const u = new URL('gq.html', location.href); $('#qrBigUrl').textContent = u.host + u.pathname;
  $('#qrBigPin').textContent = pin.replace(/(\d{3})(\d{3})/, '$1 $2');
  $('#qrBig').hidden = false;
};
$('#qrClose').onclick = () => ($('#qrBig').hidden = true);
$('#qrBig').onclick = (e) => e.target === $('#qrBig') && ($('#qrBig').hidden = true);
addEventListener('keydown', (e) => e.key === 'Escape' && ($('#qrBig').hidden = true));
$('#lvMute').onclick = () => { setMuted(!isMuted()); $('#lvMute').textContent = isMuted() ? '🔇' : '🔊'; };
$('#lvEnd').onclick = () => {
  const rank = gList().map(([, g]) => g).sort((a, b) => (b.score || 0) - (a.score || 0));
  $('#endBody').innerHTML = `<h2>🏁 สรุปคะแนนกิจกรรม</h2><p class="muted">${esc(meta.title || '')} · ${cur.qn || 0} ข้อ</p>
    <ol class="ga-rank">${rank.map((g, i) => `<li style="--gc:${g.color}"><span>${['🥇', '🥈', '🥉'][i] || i + 1}</span><i class="ga-av">${av(g)}</i><b>${esc(g.name)}</b><em>${g.score || 0}</em></li>`).join('')}</ol>
    <div class="row end"><button class="btn light" id="endBack">กลับไปเล่นต่อ</button><button class="btn red" id="endGo">จบกิจกรรม</button></div>`;
  $('#endDlg').showModal();
  $('#endBack').onclick = () => $('#endDlg').close();
  $('#endGo').onclick = async () => {
    await DB.update(`${R}`, { 'meta/state': 'end', 'cur/open': false });
    unsubs.forEach((u) => u && u()); unsubs = []; ansUnsub && ansUnsub();
    sessionStorage.removeItem('gc_gact_pin');
    $('#endDlg').close(); R = ''; pin = ''; cur = {}; ans = {}; devs = {}; show('setup'); loadSources(); toast('จบกิจกรรมแล้ว');
  };
};

// สอบนอกตาราง — ภาพรวม: ห้องสอบแยกตามรายวิชา + สถานะการสอบของแต่ละห้องเรียน (จากรายชื่อในสมุดคะแนน)
import { esc } from './ui.js';

export const NOSUBJ = 'ไม่ระบุวิชา';
export const subjOf = (s) => String(s?.subject || '').trim() || NOSUBJ;
const fmtDate = (t) => (t ? new Date(t).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '');

/* โหลดข้อมูลทุกห้องสอบ (meta + นักเรียน + ผล) ครั้งเดียว ใช้ร่วมทั้งหน้ารายการห้องและภาพรวม */
export async function loadRooms(DB, exams) {
  const pins = Object.keys(exams);
  const rows = await Promise.all(pins.map(async (p) => {
    const [meta, st, res] = await Promise.all([
      DB.get(`quiz/exams/${p}/meta`).catch(() => null),
      DB.get(`quiz/exams/${p}/students`).catch(() => null),
      DB.get(`quiz/exams/${p}/results`).catch(() => null)]);
    return [p, { pin: p, meta, rec: exams[p], students: st || {}, results: res || {} }];
  }));
  return Object.fromEntries(rows.filter(([, r]) => r.meta));
}
/* สถานะบันทึกลงสมุดคะแนนของชุดสอบ (ห้องหลัก + ห้องสอบแก้ตัว)
   'ok' = บันทึกแล้วและไม่มีผลใหม่หลังบันทึก · 'stale' = มีรอบสอบแก้ตัวใหม่หลังบันทึก · 'todo' = ยังไม่บันทึก · 'skip' = ครูกดไม่ต้องบันทึก · '' = ยังไม่ถึงเวลา */
export function bookState(root, rooms) {
  const fam = Object.values(rooms).filter((r) => r.pin === root.pin || r.meta.retakeOf === root.pin);
  const subs = fam.reduce((n, r) => n + Object.keys(r.results || {}).length, 0);
  if (!subs || fam.some((r) => r.meta.state === 'open')) return '';
  const bk = root.rec?.booked;
  if (bk?.skip) return 'skip';
  if (!bk?.at) return 'todo';
  return fam.some((r) => (r.meta.createdAt || 0) > bk.at && Object.keys(r.results || {}).length) ? 'stale' : 'ok';
}
/* แถบเตือนบนหน้า: ชุดสอบที่ปิดแล้วแต่ยังไม่ได้บันทึกลงสมุดคะแนน */
export function todoBanner(rooms) {
  const todo = Object.values(rooms || {}).filter((r) => (!r.meta.retakeOf || !rooms[r.meta.retakeOf]) && ['todo', 'stale'].includes(bookState(r, rooms)))
    .sort((a, b) => (b.meta.createdAt || 0) - (a.meta.createdAt || 0));
  if (!todo.length) return '';
  return `<div class="rm-todo"><div class="rm-todo-h"><b>📒 รอบันทึกลงสมุดคะแนน <span class="rm-n">${todo.length}</span></b><small>ห้องทดลองกด “ไม่ต้องบันทึก” ได้ที่แท็บห้องสอบ</small></div>
    <ul class="rm-todo-list">${todo.map((r) => `<li><div><b title="${esc(r.meta.title)}">${esc(r.meta.title)}</b><small>PIN ${r.pin} · ${fmtDate(r.meta.createdAt)}</small></div><button class="btn gold sm" data-book="${r.pin}">บันทึก ›</button></li>`).join('')}</ul></div>`;
}
/* สรุปตัวเลขของห้องสอบ 1 ห้อง */
export function roomStats(r) {
  const st = Object.entries(r.students), n = st.length;
  let sub = 0, doing = 0, locked = 0, pass = 0, fail = 0, wait = 0;
  for (const [u, s] of st) {
    if (s.status === 'doing') doing++;
    if (s.status === 'locked') locked++;
    if (s.status === 'submitted') { sub++; const x = r.results[u]; if (!x) wait++; else if (x.score >= x.pass) pass++; else fail++; }
  }
  return { n, sub, doing, locked, pass, fail, wait };
}
/* ชุดข้อสอบของห้อง (ห้องสอบแก้ตัวใช้ชุดเดียวกับห้องหลัก) */
const setKey = (r, rooms) => {
  const root = r.meta.retakeOf ? rooms[r.meta.retakeOf] : r;
  return (root?.rec?.setId || r.rec?.setId) || 't:' + (root?.meta?.title || r.meta.title);
};
const roomSubject = (r, rooms, sets) => {
  const root = r.meta.retakeOf ? rooms[r.meta.retakeOf] || r : r;
  return String(root.meta.subject || root.rec?.subject || sets[root.rec?.setId]?.subject || '').trim() || NOSUBJ;
};

/* ───────── หน้า "ห้องสอบ": แยกตามวิชา → ชุดข้อสอบ → ห้อง (มีสอบแก้ตัวอยู่ใต้ห้องหลัก) ───────── */
export function roomsHtml(rooms, sets, ui) {
  const list = Object.values(rooms);
  if (!list.length) return '<p class="bk-empty">ยังไม่มีห้องสอบออนไลน์ เปิดได้ที่แท็บ “สอบออนไลน์”</p>';
  const subjects = [...new Set(list.map((r) => roomSubject(r, rooms, sets)))].sort((a, b) => (a === NOSUBJ) - (b === NOSUBJ) || a.localeCompare(b, 'th'));
  const f = ui.subject && subjects.includes(ui.subject) ? ui.subject : 'all';
  const st = ui.status || 'all';
  const okStatus = (r) => st === 'all' || (st === 'open' ? r.meta.state === 'open' : r.meta.state !== 'open');
  const live = list.filter((r) => r.meta.state === 'open');
  const card = (r, sub) => {
    const m = r.meta, s = roomStats(r), done = s.n ? Math.round((s.sub / s.n) * 100) : 0;
    const state = m.state === 'open' ? ['live', 'กำลังสอบ'] : m.revealed ? ['shown', 'ประกาศผลแล้ว'] : ['closed', 'ปิดแล้ว'];
    return `<article class="rm-card ${state[0]}${sub ? ' sub' : ''}">
      <input type="checkbox" class="ex-pick" data-pick="${r.pin}" aria-label="เลือกห้อง ${r.pin}">
      <div class="rm-main">
        <div class="rm-top"><span class="rm-state"><i></i>${state[1]}</span>${m.round ? `<span class="rm-round">รอบ ${m.round} · สอบแก้ตัว/ซ่อม</span>` : ''}<span class="rm-pin">PIN ${r.pin}</span><small class="rm-date">${fmtDate(m.createdAt)}</small></div>
        <div class="rm-stats">
          <span title="เข้าห้องสอบ"><b>${s.n}</b> คน</span>
          <span title="ส่งแล้ว">ส่ง <b>${s.sub}</b></span>
          ${s.pass + s.fail ? `<span class="ok">ผ่าน <b>${s.pass}</b></span><span class="bad">ไม่ผ่าน <b>${s.fail}</b></span>` : ''}
          ${s.doing ? `<span class="doing">กำลังทำ <b>${s.doing}</b></span>` : ''}
          ${s.locked ? `<span class="bad">ตัดสิทธิ์ <b>${s.locked}</b></span>` : ''}
          ${s.wait ? `<span class="wait">รอตรวจ <b>${s.wait}</b></span>` : ''}
          <span class="rm-bar" title="ส่งแล้ว ${done}%"><i style="width:${done}%"></i></span>
        </div>
        ${sub ? '' : bookBadge(r)}
      </div>
      <div class="ex-row-act">
        <button class="btn ${m.state === 'open' ? 'gold' : 'light'} sm" data-pin="${r.pin}">${m.state === 'open' ? '👀 จอคุมสอบ' : '📊 ดูผล'}</button>
        ${m.state === 'open' ? `<button class="btn light sm" data-close="${r.pin}">ปิดห้อง</button>` : ''}
        <button class="btn light sm ex-danger rm-del" data-del="${r.pin}" title="ลบห้องสอบ" aria-label="ลบห้องสอบ ${r.pin}">🗑</button>
      </div></article>`;
  };
  function bookBadge(r) {
    const k = bookState(r, rooms), bk = r.rec?.booked;
    if (k === 'ok') return `<div class="rm-book ok"><span>📒 บันทึกลงสมุดแล้ว${bk.cls ? ` · ${esc(bk.cls)}` : ''}${bk.n ? ` · ${bk.n} คน` : ''}</span><small>${fmtDate(bk.at)}</small></div>`;
    if (k === 'stale') return `<div class="rm-book warn"><span>⚠️ มีผลสอบแก้ตัวใหม่ ต้องบันทึกอีกครั้ง</span><button class="btn gold sm" data-book="${r.pin}">📒 บันทึกอีกครั้ง</button></div>`;
    if (k === 'todo') return `<div class="rm-book warn"><span>⚠️ ยังไม่ได้บันทึกลงสมุด</span><button class="btn gold sm" data-book="${r.pin}">📒 บันทึก</button><button class="linkish" data-skipbook="${r.pin}" title="ห้องทดลอง/ไม่ต้องใช้คะแนน">ไม่ต้องบันทึก</button></div>`;
    if (k === 'skip') return `<div class="rm-book skip"><span>➖ ไม่บันทึกลงสมุด</span><button class="linkish" data-unskip="${r.pin}">ยกเลิก</button></div>`;
    return '';
  }
  // จัดกลุ่ม
  const roots = list.filter((r) => !r.meta.retakeOf || !rooms[r.meta.retakeOf]);
  const kids = (r) => list.filter((k) => k.meta.retakeOf === r.pin).sort((a, b) => (a.meta.round || 0) - (b.meta.round || 0));
  const fam = (r) => [r, ...kids(r)];
  const groups = subjects.filter((s) => f === 'all' || s === f).map((subj) => {
    const bySet = {};
    roots.filter((r) => roomSubject(r, rooms, sets) === subj && fam(r).some(okStatus)).forEach((r) => { (bySet[setKey(r, rooms)] ||= []).push(r); });
    const setsHtml = Object.entries(bySet).map(([k, rs]) => {
      rs.sort((a, b) => (b.meta.createdAt || 0) - (a.meta.createdAt || 0));
      const title = sets[k]?.title || rs[0].meta.title;
      return `<section class="rm-set"><h4><span>📄 ${esc(title)}</span><small>${rs.length} ห้อง</small></h4>${rs.map((r) => fam(r).filter(okStatus).map((x, i) => card(x, i > 0)).join('')).join('')}</section>`;
    }).join('');
    return setsHtml ? `<section class="rm-subj"><h3>📘 ${esc(subj)}</h3>${setsHtml}</section>` : '';
  }).join('');
  return `
    ${todoBanner(rooms)}
    ${live.length ? `<div class="rm-live">🟢 กำลังสอบอยู่ <b>${live.length}</b> ห้อง: ${live.map((r) => `<button class="chip-btn" data-pin="${r.pin}">${esc(r.meta.title)}${r.meta.round ? ` (รอบ ${r.meta.round})` : ''} · ${r.pin}</button>`).join('')}</div>` : ''}
    <div class="ex-toolbar">
      <div class="tb-row"><span class="tb-lb">วิชา</span><div class="seg-chips" role="group" aria-label="กรองตามวิชา"><button data-fsubj="all" class="${f === 'all' ? 'on' : ''}">ทุกวิชา</button>${subjects.map((s) => `<button data-fsubj="${esc(s)}" class="${f === s ? 'on' : ''}">${esc(s)}</button>`).join('')}</div></div>
      <div class="tb-row"><span class="tb-lb">สถานะ</span><div class="seg-chips seg" role="group" aria-label="กรองตามสถานะ">${[['all', 'ทั้งหมด'], ['open', 'เปิดอยู่'], ['closed', 'ปิดแล้ว']].map(([k, t]) => `<button data-fstat="${k}" class="${st === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <span class="sp"></span><button class="btn light sm" id="pickAll">☑ เลือกห้องที่ปิดแล้ว</button><button class="btn sm ex-danger" id="delPicked" disabled>🗑 ลบที่เลือก</button></div>
    </div>
    ${groups || '<p class="bk-empty">ไม่มีห้องสอบตามตัวกรองนี้</p>'}`;
}

/* ───────── ภาพรวมห้องเรียน: ห้องเรียน × ชุดข้อสอบของวิชาที่เลือก ───────── */
export function buildOverview(rooms, sets, classes) {
  const cls = {}; // sid → class
  for (const c of classes || []) for (const s of c.students || []) { const k = String(s.code || '').replace(/\D/g, ''); if (k && !cls[k]) cls[k] = c; }
  const data = {}; // subject → { sets: {key: {title, pass, n}}, by: {setKey: {sid: {state, score, name}}} }
  const rank = { pass: 4, fail: 3, wait: 2, locked: 1, doing: 1 };
  for (const r of Object.values(rooms)) {
    const subj = roomSubject(r, rooms, sets), k = setKey(r, rooms);
    const D = (data[subj] ||= { sets: {}, by: {} });
    const root = r.meta.retakeOf ? rooms[r.meta.retakeOf] || r : r;
    D.sets[k] ||= { key: k, title: sets[k]?.title || root.meta.title, created: root.meta.createdAt || 0 };
    const B = (D.by[k] ||= {});
    for (const [u, s] of Object.entries(r.students)) {
      const sid = String(s.sid || ''); if (!sid) continue;
      const x = r.results[u];
      const state = s.status === 'submitted' ? (x ? (x.score >= x.pass ? 'pass' : 'fail') : 'wait') : s.status === 'locked' ? 'locked' : 'doing';
      const old = B[sid];
      if (!old || rank[state] > rank[old.state] || (state === old.state && (x?.score || 0) > (old.score || 0)))
        B[sid] = { state, score: x?.score, total: x?.total, name: s.name, room: r.pin };
    }
  }
  return { data, cls };
}
export function overviewHtml(ov, classes, ui) {
  const subjects = Object.keys(ov.data).sort((a, b) => (a === NOSUBJ) - (b === NOSUBJ) || a.localeCompare(b, 'th'));
  if (!subjects.length) return '<p class="bk-empty">ยังไม่มีผลการสอบ — เปิดห้องสอบแล้วให้นักเรียนสอบก่อน ภาพรวมจะขึ้นที่นี่</p>';
  const subj = subjects.includes(ui.subject) ? ui.subject : subjects[0];
  const D = ov.data[subj], setList = Object.values(D.sets).sort((a, b) => a.created - b.created);
  // ห้องเรียนที่เกี่ยวกับวิชานี้ = มีนักเรียนอย่างน้อย 1 คนเคยสอบชุดใดชุดหนึ่ง
  const took = new Set(setList.flatMap((s) => Object.keys(D.by[s.key] || {})));
  const rows = (classes || []).filter((c) => ui.allClasses || c.students?.some((s) => took.has(String(s.code || '').replace(/\D/g, ''))));
  const strays = [...took].filter((sid) => !ov.cls[sid]);
  const cell = (c, s) => {
    const B = D.by[s.key] || {}, st = (c.students || []).map((x) => ({ sid: String(x.code || '').replace(/\D/g, ''), name: x.name })).filter((x) => x.sid);
    const cnt = { pass: 0, fail: 0, wait: 0, locked: 0, doing: 0, none: 0 };
    st.forEach((x) => { cnt[B[x.sid]?.state || 'none']++; });
    const n = st.length || 1, pct = (k) => ((cnt[k] / n) * 100).toFixed(1);
    const done = cnt.pass + cnt.fail + cnt.wait;
    const tone = cnt.none === 0 && cnt.fail === 0 && cnt.wait === 0 ? 'all-ok' : cnt.none === st.length ? 'empty' : '';
    return `<button class="ov-cell ${tone}" data-cell="${esc(c.id)}|${esc(s.key)}" title="ดูรายชื่อ">
      <div class="ov-num"><b>${done}</b>/${st.length} <small>สอบแล้ว</small></div>
      <div class="ov-bar"><i class="p" style="width:${pct('pass')}%"></i><i class="f" style="width:${pct('fail')}%"></i><i class="w" style="width:${pct('wait')}%"></i><i class="l" style="width:${(((cnt.locked + cnt.doing) / n) * 100).toFixed(1)}%"></i></div>
      <div class="ov-tags">${cnt.pass ? `<span class="p">✅ ${cnt.pass}</span>` : ''}${cnt.fail ? `<span class="f">❌ ${cnt.fail}</span>` : ''}${cnt.wait ? `<span class="w">⏳ ${cnt.wait}</span>` : ''}${cnt.locked + cnt.doing ? `<span class="l">✍️ ${cnt.locked + cnt.doing}</span>` : ''}${cnt.none ? `<span class="n">⛔ ยังไม่สอบ ${cnt.none}</span>` : ''}</div>
    </button>`;
  };
  return `
    <div class="ex-toolbar">
      <div class="tb-row"><span class="tb-lb">วิชา</span><div class="seg-chips" role="group" aria-label="เลือกวิชา">${subjects.map((s) => `<button data-osubj="${esc(s)}" class="${s === subj ? 'on' : ''}">${esc(s)}</button>`).join('')}</div></div>
      <div class="tb-row"><label class="ov-all tb-chk"><input type="checkbox" id="ovAll" ${ui.allClasses ? 'checked' : ''}><span>แสดงทุกห้องเรียนในสมุดคะแนน</span></label></div>
    </div>
    <div class="ov-legend"><span class="p">✅ ผ่าน</span><span class="f">❌ ไม่ผ่าน</span><span class="w">⏳ ส่งแล้ว รอตรวจ</span><span class="l">✍️ กำลังทำ/ถูกตัดสิทธิ์</span><span class="n">⛔ ยังไม่สอบ</span></div>
    ${rows.length ? `<div class="ov-wrap"><table class="ov-tbl"><thead><tr><th>ห้องเรียน</th>${setList.map((s) => `<th>📄 ${esc(s.title)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((c) => `<tr><th><b>${esc(c.name)}</b><small>${(c.students || []).length} คน</small></th>${setList.map((s) => `<td>${cell(c, s)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      : `<p class="bk-empty">${classes ? 'ยังไม่มีนักเรียนจากห้องเรียนในสมุดคะแนนเข้าสอบวิชานี้' : 'โหลดรายชื่อห้องเรียนจากสมุดคะแนนไม่ได้ — ตรวจอินเทอร์เน็ตแล้วลองใหม่'}</p>`}
    ${strays.length ? `<p class="hint">มีผู้เข้าสอบ ${strays.length} คนที่เลขประจำตัวไม่อยู่ในสมุดคะแนน (ไม่ได้นับในตาราง)</p>` : ''}
    <div id="ovDetail"></div>`;
}
export function cellDetailHtml(ov, classes, subj, cid, key) {
  const D = ov.data[subj], c = (classes || []).find((x) => String(x.id) === cid), s = D?.sets[key];
  if (!c || !s) return '';
  const B = D.by[key] || {};
  const st = (c.students || []).map((x) => ({ sid: String(x.code || '').replace(/\D/g, ''), name: x.name })).filter((x) => x.sid);
  const grp = { none: [], fail: [], wait: [], doing: [], pass: [] };
  st.forEach((x) => { const r = B[x.sid]; const k = !r ? 'none' : r.state === 'locked' ? 'doing' : r.state; grp[k].push({ ...x, r }); });
  const T = { none: '⛔ ยังไม่สอบ', fail: '❌ ไม่ผ่าน (สอบแก้ตัวได้)', wait: '⏳ ส่งแล้ว รอตรวจ', doing: '✍️ กำลังทำ / ถูกตัดสิทธิ์', pass: '✅ ผ่าน' };
  const PICK = { none: 'makeup', fail: 'retake' }, can = grp.none.length + grp.fail.length;
  return `<div class="card ov-detail"><div class="bk-head"><div><h3>${esc(c.name)} · 📄 ${esc(s.title)}</h3><p class="muted">${st.length} คนในห้อง</p></div><button class="btn light sm" data-ovclose>ปิด ✕</button></div>
    <div class="ov-groups">${Object.entries(grp).filter(([, v]) => v.length).map(([k, v]) => `<section class="ov-g ${k}"><h4>${PICK[k] ? `<label class="ov-all"><input type="checkbox" data-ovall checked> ` : ''}${T[k]} <small>${v.length} คน</small>${PICK[k] ? '</label>' : ''}</h4>
      <ul>${v.map((x) => `<li>${PICK[k] ? `<input type="checkbox" data-ovpick="${PICK[k]}" value="${esc(x.sid)}" checked aria-label="เลือก ${esc(x.name)}">` : ''}<span>${esc(x.sid)}</span><b>${esc(x.name)}</b>${x.r?.score != null ? `<em>${x.r.score}/${x.r.total}</em>` : ''}</li>`).join('')}</ul></section>`).join('')}</div>
    ${can ? `<div class="ov-go"><div><b>🔁 เปิดห้องสอบรอบใหม่ให้คนที่ยังไม่สอบ / ยังไม่ผ่าน</b><small>ยังไม่สอบ = สอบซ่อม (ได้คะแนนจริง) · ไม่ผ่าน = สอบแก้ตัว (ได้ไม่เกินเกณฑ์) · PIN ใหม่ เข้าได้เฉพาะคนที่ติ๊ก · ข้อเดิม สุ่มลำดับใหม่</small></div>
      <label class="ov-dur">เวลา <input class="input" type="number" id="ovDur" min="1" max="300" value=""> นาที</label>
      <button class="btn gold" id="ovGo" data-set="${esc(key)}">🔁 เปิดห้องสอบให้ ${can} คนที่เลือก</button></div>` : '<p class="ov-done">🎉 ทุกคนในห้องนี้สอบผ่านชุดนี้แล้ว</p>'}</div>`;
}

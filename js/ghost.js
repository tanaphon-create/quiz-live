// มาสคอต Ghost Class: ผีน้อยน่ารักมีเขี้ยว + ท่าทางต่าง ๆ (SVG ล้วน ไม่ต้องโหลดรูป)
// แขนเป็นส่วนหนึ่งของตัว: แขนข้างลำตัววาด "หลัง" ตัว (โคนแขนกลืนกับลำตัว) ส่วนแขนที่ถือของวาด "หน้า" ตัว แล้วมือจับขอบของจริง ๆ
const INK = '#4A3A86';   // เส้นขอบของที่ถือ/ชุด
const EYE = '#2A2050';   // ตา ปาก
const EDGE = '#A797E3';  // เส้นขอบตัวผี (บาง นุ่ม)
let uid = 0;
// คำนำหน้า id ไม่ซ้ำต่อการโหลดไฟล์ (หน้าเดียวอาจโหลดไฟล์นี้ 2 ครั้ง → id gradient ห้ามชนกัน)
const PFX = 'g' + Math.random().toString(36).slice(2, 7);

/* ── ท่าทาง ──
   arms: [ซ้าย, ขวา] แต่ละข้าง = { to:[x,y], front?:bool, cls?:'gh-wave'|'gh-up-l'|'gh-up-r' } (โคนแขนคำนวณจากไหล่ให้อัตโนมัติ)
   eyes / mouth / prop / acc (ของบนหัว/หน้า) / fx */
const DOWN_L = { to: [30, 126] }, DOWN_R = { to: [170, 126] };
const POSES = {
  hello:   { arms: [DOWN_L, { to: [178, 74], cls: 'gh-wave' }], eyes: 'open', mouth: 'smile' },
  wave:    { arms: [DOWN_L, { to: [178, 68], cls: 'gh-wave' }], eyes: 'open', mouth: 'open' },
  cheer:   { arms: [{ to: [22, 66], cls: 'gh-up-l' }, { to: [178, 66], cls: 'gh-up-r' }], eyes: 'happy', mouth: 'open', fx: 'sparkle' },
  book:    { arms: [{ to: [66, 140], front: true }, { to: [134, 140], front: true }], eyes: 'open', mouth: 'smile', prop: 'book' },
  game:    { arms: [{ to: [66, 142], front: true }, { to: [134, 142], front: true }], eyes: 'star', mouth: 'open', prop: 'pad' },
  board:   { arms: [DOWN_L, { to: [166, 76] }], eyes: 'open', mouth: 'smile', prop: 'board' },
  bell:    { arms: [DOWN_L, { to: [150, 150], front: true }], eyes: 'happy', mouth: 'open', prop: 'buzzer' },
  target:  { arms: [DOWN_L, { to: [164, 74] }], eyes: 'open', mouth: 'smile', prop: 'flag' },
  search:  { arms: [DOWN_L, { to: [150, 132], front: true }], eyes: 'open', mouth: 'o', prop: 'glass' },
  sleepy:  { arms: [DOWN_L, DOWN_R], eyes: 'sleep', mouth: 'small', fx: 'zzz' },
  love:    { arms: [{ to: [78, 132], front: true }, { to: [122, 132], front: true }], eyes: 'heart', mouth: 'smile', prop: 'heart', fx: 'hearts' },
  peek:    { arms: [{ to: [74, 146], front: true }, { to: [126, 146], front: true }], eyes: 'open', mouth: 'small' },
  // ไอคอนเครื่องมือ (หน้าหลัก/เมนู): แต่ละเครื่องมือถือของประจำตัว
  exam:    { arms: [{ to: [66, 154], front: true }, { to: [138, 152], front: true }], eyes: 'open', mouth: 'smile', prop: 'paper', fx: 'sparkle' },
  abcd:    { arms: [DOWN_L, { to: [166, 76] }], eyes: 'happy', mouth: 'open', prop: 'cardA' },
  chat:    { arms: [DOWN_L, { to: [178, 74], cls: 'gh-wave' }], eyes: 'open', mouth: 'open', fx: 'bubble' },
  wheel:   { arms: [DOWN_L, { to: [146, 144], front: true }], eyes: 'star', mouth: 'open', prop: 'wheel' },
  score:   { arms: [{ to: [64, 150], front: true }, { to: [136, 150], front: true }], eyes: 'happy', mouth: 'smile', prop: 'notebook', fx: 'sparkle' },
  // ใหม่: ใช้กับธีมทั้งเว็บ
  summer:  { arms: [DOWN_L, { to: [160, 92] }], eyes: 'open', mouth: 'open', acc: 'shades', prop: 'icecream', fx: 'sun' },
  umbrella:{ arms: [DOWN_L, { to: [142, 102], front: true }], eyes: 'happy', mouth: 'smile', prop: 'umbrella', fx: 'drops' },
  night:   { arms: [{ to: [42, 80] }, DOWN_R], eyes: 'sleep', mouth: 'small', acc: 'cap', prop: 'starstick', fx: 'night' },
  santa:   { arms: [DOWN_L, { to: [150, 150], front: true }], eyes: 'happy', mouth: 'open', acc: 'santa', prop: 'gift', fx: 'snow' },
  thai:    { arms: [{ to: [76, 156], front: true }, { to: [124, 156], front: true }], eyes: 'happy', mouth: 'smile', acc: 'sabai', prop: 'malai', fx: 'petals' },
  thaiM:   { arms: [DOWN_L, { to: [178, 74], cls: 'gh-wave' }], eyes: 'open', mouth: 'open', acc: 'pakaoma', fx: 'petals' },
  soldier: { arms: [{ to: [38, 92] }, { to: [146, 72], front: true }], eyes: 'open', mouth: 'smile', acc: 'helmet', prop: 'warflag', fx: 'peace' },
};

/* แขนทรงแคปซูลนุ่ม ๆ: ขอบบาง + เนื้อไล่สี (ปลายมน = มือ) */
function arm(side, a, layer, g) {
  if (!a || !!a.front !== (layer === 'front')) return '';
  const s = side === 'l' ? -1 : 1;
  const sx = 100 + s * (a.front ? 56 : 46), sy = a.front ? 114 : 110;     // ไหล่ (แขนหน้าเริ่มจากขอบตัว แล้วโค้งเข้ามาจับของ)
  const [tx, ty] = a.to;
  const w = a.front ? 23 : 28;
  const mx = (sx + tx) / 2 + s * (a.front ? 8 : 0), my = (sy + ty) / 2 + (a.front ? 5 : 0);
  const d = `M${sx} ${sy} Q${mx} ${my} ${tx} ${ty}`;
  const cls = a.cls ? ` class="${a.cls}" style="transform-origin:${sx}px ${sy}px"` : '';
  return `<g${cls} fill="none" stroke-linecap="round"><path d="${d}" stroke="${EDGE}" stroke-width="${w}"/><path d="${d}" stroke="${a.front ? '#FBF9FF' : '#F1ECFF'}" stroke-width="${w - 5}"/></g>`;
}
function eyes(kind) {
  const L = 77, R = 123, Y = 97;
  // ตากลมโตแวววาว: ม่วงเข้มไล่สี + ประกายใหญ่ 1 เล็ก 1
  const open = (x) => `<ellipse cx="${x}" cy="${Y}" rx="11" ry="14" fill="${EYE}"/><ellipse cx="${x}" cy="${Y + 6}" rx="7.5" ry="6.5" fill="#7A5CF0" opacity=".75"/><circle cx="${x + 3.6}" cy="${Y - 5.5}" r="4.9" fill="#fff"/><circle cx="${x - 4}" cy="${Y + 5.5}" r="2.3" fill="#fff" opacity=".95"/>`;
  switch (kind) {
    case 'happy': return [L, R].map((x) => `<path d="M${x - 10} ${Y + 3} Q${x} ${Y - 10} ${x + 10} ${Y + 3}" stroke="${EYE}" stroke-width="5.2" fill="none" stroke-linecap="round"/>`).join('');
    case 'sleep': return [L, R].map((x) => `<path d="M${x - 9} ${Y} Q${x} ${Y + 8} ${x + 9} ${Y}" stroke="${EYE}" stroke-width="5.2" fill="none" stroke-linecap="round"/>`).join('');
    case 'heart': return [L, R].map((x) => `<path transform="translate(${x} ${Y}) scale(1.35)" d="${HEART}" fill="#FF4D7A" stroke="${EYE}" stroke-width="1.5"/>`).join('');
    case 'star': return [L, R].map((x) => `<polygon points="${starPts(x, Y, 11)}" fill="#FFC23D" stroke="${EYE}" stroke-width="2.5" stroke-linejoin="round"/>`).join('');
    default: return `<g class="gh-blink" style="transform-origin:100px ${Y}px">${open(L)}${open(R)}</g>`;
  }
}
const HEART = 'M0 6 C-8 0 -10 -6 -5 -9 C-2 -11 0 -9 0 -6 C0 -9 2 -11 5 -9 C10 -6 8 0 0 6 Z';
function starPts(cx, cy, r) {
  const p = [];
  for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.48 : r, a = (Math.PI / 5) * i - Math.PI / 2; p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`); }
  return p.join(' ');
}
function mouth(kind) {
  // เขี้ยวจิ๋วซี่เดียว = เอกลักษณ์ของ Ghost Class
  const fang = (x, y) => `<path d="M${x} ${y} h6.4 l-2.4 5.6 q-.8 1.4 -1.6 0 Z" fill="#fff"/>`;
  switch (kind) {
    case 'open': return `<path d="M89 109 Q100 113 111 109 Q112 127 100 127 Q88 127 89 109 Z" fill="${EYE}" stroke="${EYE}" stroke-width="2.5" stroke-linejoin="round"/><path d="M92.5 122 Q100 115.5 107.5 122 Q105 127 100 127 Q95 127 92.5 122 Z" fill="#FF7FA3"/>${fang(102, 110.6)}`;
    case 'o': return `<ellipse cx="100" cy="116" rx="5" ry="6" fill="${EYE}"/>`;
    case 'small': return `<path d="M94.5 112 Q100 116.5 105.5 112" stroke="${EYE}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
    default: return `<path d="M90 110.5 Q95 117.5 100 112 Q105 117.5 110 110.5" stroke="${EYE}" stroke-width="3.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M103.5 115 l2.3 5.4 q.7 1 1.3 -.2 l1.6 -6.4 Z" fill="#fff" stroke="${EYE}" stroke-width="1.1" stroke-linejoin="round"/>`;
  }
}
/* ของบนหัว/หน้า */
function acc(kind) {
  switch (kind) {
    case 'shades': return `<g><path d="M68 84 H132" stroke="${INK}" stroke-width="4"/>
      <rect x="66" y="80" width="30" height="22" rx="10" fill="#2A2350" stroke="${INK}" stroke-width="3"/><rect x="104" y="80" width="30" height="22" rx="10" fill="#2A2350" stroke="${INK}" stroke-width="3"/>
      <path d="M72 86 L80 86 M110 86 L118 86" stroke="#9FD8FF" stroke-width="3" stroke-linecap="round"/></g>`;
    case 'cap': return `<g><path d="M58 64 C62 30 104 14 136 30 C156 40 168 62 170 82 L160 84 C154 64 140 50 124 48 C104 46 82 52 62 70 Z" fill="#8B6CFF" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M86 40 L98 60 M110 32 L118 52 M134 36 L138 54" stroke="#C9B8FF" stroke-width="5" stroke-linecap="round"/>
      <path d="M54 66 C80 54 116 52 142 62" stroke="#FFFFFF" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M54 66 C80 54 116 52 142 62" stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".5"/>
      <circle cx="166" cy="88" r="10" fill="#FFE27A" stroke="${INK}" stroke-width="3.5"/></g>`;
    case 'helmet': return `<g><path d="M44 70 C42 14 158 14 156 70 Z" fill="#7A8B4A" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M62 38 C80 26 120 26 138 38" stroke="#9AAB66" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="34" y="64" width="132" height="13" rx="6.5" fill="#5E6E36" stroke="${INK}" stroke-width="4"/>
      <circle cx="100" cy="45" r="11" fill="#F6F1DE" stroke="${INK}" stroke-width="2.5"/><polygon points="${starPts(100, 46, 7.5)}" fill="#C2410C"/></g>`;
    case 'santa': return `<g><path d="M54 60 C58 22 96 6 128 18 C150 26 166 48 170 76 C160 62 150 52 138 48 L146 60 Z" fill="#FF6F8E" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M78 30 C96 18 120 16 136 26" stroke="#FFB3C6" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="46" y="52" width="108" height="18" rx="9" fill="#fff" stroke="${INK}" stroke-width="4"/>
      <circle cx="171" cy="80" r="11" fill="#fff" stroke="${INK}" stroke-width="4"/></g>`;
    case 'sabai': {
      // สไบเฉียงสีชมพูบานเย็น ขอบทอง ลายดอกทองตรงกลาง (เฉียงจากไหล่ซ้ายลงสะโพกขวา ใต้ปาก)
      const pts = [.14, .3, .46, .62, .78].map((t) => [49 + 102 * t, 127 + 26 * t]);
      return `<g><path d="M49 116 Q100 126 151 142 L151 162 Q100 146 49 138 Z" fill="#E8457A" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M50 120 Q100 130 150 146 M50 134 Q100 142 150 158" stroke="#F7C948" stroke-width="2.2" fill="none"/>
        ${pts.map(([x, y]) => `<path d="M${x} ${y - 4.5} L${x + 4} ${y} L${x} ${y + 4.5} L${x - 4} ${y} Z" fill="#F7C948"/><circle cx="${x}" cy="${y}" r="1.4" fill="#B8124F"/>`).join('')}
        <path d="M150 142 Q160 150 156 166 Q152 174 146 170 Q150 160 145 150 Z" fill="#E8457A" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M148 156 Q152 162 149 168" stroke="#F7C948" stroke-width="1.8" fill="none"/>
        <g transform="translate(142 56) rotate(18)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-8" rx="5.6" ry="9" transform="rotate(${a})" fill="#fff" stroke="${INK}" stroke-width="2.4"/>`).join('')}
          ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-4.5" rx="2.6" ry="4.5" transform="rotate(${a})" fill="#FFD54A"/>`).join('')}<circle r="2.6" fill="#F5A623"/></g>
        <g transform="translate(160 72)"><circle r="5" fill="#FF8FB1" stroke="${INK}" stroke-width="2"/><circle r="1.8" fill="#fff"/></g></g>`;
    }
    case 'pakaoma': {
      // ผ้าขาวม้าลายตาราง (แดง-เขียว-ขาว) พาดเฉียงจากไหล่ขวา + ผ้าโพกหัวผูกปม
      const id = PFX + 'pk' + (++uid);
      return `<g><defs><pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">
          <rect width="12" height="12" fill="#D7263D"/><rect width="6" height="6" fill="#1E8C5A"/><rect x="6" y="6" width="6" height="6" fill="#F2A541"/>
          <path d="M0 6 H12 M6 0 V12" stroke="#fff" stroke-width="1.2" opacity=".85"/></pattern></defs>
        <path d="M151 116 Q100 126 49 142 L49 162 Q100 146 151 138 Z" fill="url(#${id})" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M52 146 L44 170 L52 168 L56 176 L60 150 Z" fill="url(#${id})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M56 58 Q100 38 144 58 L146 70 Q100 52 54 70 Z" fill="url(#${id})" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M146 62 Q160 52 166 60 Q158 66 150 66 Z M146 66 Q156 76 150 84 Q146 76 144 70 Z" fill="url(#${id})" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="146" cy="65" r="5" fill="#D7263D" stroke="${INK}" stroke-width="2.5"/></g>`;
    }
    default: return '';
  }
}
/* ของที่ถือ (วาดก่อนแขนหน้า มือจึงจับทับขอบของ) */
function prop(kind) {
  switch (kind) {
    case 'book': return `<g transform="translate(100 146)"><path d="M-42 -16 L0 -8 L42 -16 L42 18 L0 26 L-42 18 Z" fill="#8B6CFF" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M-36 -11 L-3 -4 L-3 20 L-36 14 Z M36 -11 L3 -4 L3 20 L36 14 Z" fill="#fff"/><path d="M-29 -1 L-10 2 M-29 6 L-10 9 M29 -1 L10 2 M29 6 L10 9" stroke="#C9BDFF" stroke-width="2.5" stroke-linecap="round"/></g>`;
    case 'pad': return `<g transform="translate(100 150)"><rect x="-44" y="-15" width="88" height="36" rx="18" fill="#FF5C8A" stroke="${INK}" stroke-width="4"/><path d="M-26 3 h12 M-20 -3 v12" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="-1" r="4.5" fill="#FFE27A"/><circle cx="26" cy="7" r="4.5" fill="#7CE0B8"/></g>`;
    case 'board': return `<g><path d="M166 84 L166 46" stroke="#B07A4A" stroke-width="5" stroke-linecap="round"/><g transform="translate(166 26) rotate(6)"><rect x="-30" y="-22" width="60" height="42" rx="9" fill="#fff" stroke="${INK}" stroke-width="4"/><polygon points="${starPts(0, -1, 11)}" fill="#FFC23D"/></g></g>`;
    case 'buzzer': return `<g transform="translate(152 170)"><ellipse cx="0" cy="10" rx="32" ry="10" fill="#C9BDFF" stroke="${INK}" stroke-width="4"/><path d="M-24 8 Q-24 -16 0 -16 Q24 -16 24 8 Z" fill="#FF5C8A" stroke="${INK}" stroke-width="4"/><ellipse cx="-9" cy="-7" rx="6" ry="3" fill="#fff" opacity=".6"/></g>`;
    case 'paper': return `<g transform="translate(100 154) rotate(-6)"><rect x="-34" y="-30" width="68" height="56" rx="7" fill="#fff" stroke="${INK}" stroke-width="4"/>
      <path d="M-24 -16 h26 M-24 -4 h34 M-24 8 h22" stroke="#C9BDFF" stroke-width="4" stroke-linecap="round"/>
      <path d="M10 2 l6 7 l12 -16" stroke="#2EC4A0" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="22" y="-12" font-family="'Noto Sans Thai', sans-serif" font-weight="700" font-size="15" fill="#FF5C8A" text-anchor="middle">A+</text></g>
      <g transform="translate(150 124) rotate(38)"><rect x="-5" y="-30" width="10" height="44" rx="3" fill="#FFC83D" stroke="${INK}" stroke-width="3"/><path d="M-5 14 L0 24 L5 14 Z" fill="#F6D7B0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><rect x="-5" y="-34" width="10" height="7" rx="2" fill="#FF8FB1" stroke="${INK}" stroke-width="3"/></g>`;
    case 'notebook': return `<g transform="translate(100 153)"><rect x="-40" y="-22" width="80" height="46" rx="8" fill="#7C5CFF" stroke="${INK}" stroke-width="4"/>
      <rect x="-32" y="-15" width="64" height="32" rx="4" fill="#fff"/>${[-20, -8, 4, 16, 28].map((x, i) => `<rect x="${x - 4}" y="${8 - [10, 16, 12, 22, 18][i]}" width="8" height="${[10, 16, 12, 22, 18][i]}" rx="2" fill="${['#FF8FB1', '#FFC83D', '#6FD8C0', '#7C5CFF', '#FF8FB1'][i]}"/>`).join('')}
      ${[-30, -18, -6, 6, 18, 30].map((x) => `<circle cx="${x}" cy="-22" r="3.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`).join('')}</g>`;
    case 'cardA': return `<g><path d="M166 84 L166 50" stroke="#B07A4A" stroke-width="5" stroke-linecap="round"/><g transform="translate(166 28) rotate(8)"><rect x="-26" y="-26" width="52" height="50" rx="12" fill="#7C5CFF" stroke="${INK}" stroke-width="4"/>
      <text x="0" y="13" font-family="'Noto Sans Thai', sans-serif" font-weight="700" font-size="36" fill="#fff" text-anchor="middle">A</text></g></g>`;
    case 'wheel': return `<g transform="translate(160 136)"><circle r="30" fill="#fff" stroke="${INK}" stroke-width="4"/>
      ${['#FF8FB1', '#FFC83D', '#6FD8C0', '#7C5CFF', '#FF9640', '#4FB3FF'].map((c, i) => { const a1 = (i * 60 - 90) * Math.PI / 180, a2 = ((i + 1) * 60 - 90) * Math.PI / 180; return `<path d="M0 0 L${(26 * Math.cos(a1)).toFixed(1)} ${(26 * Math.sin(a1)).toFixed(1)} A26 26 0 0 1 ${(26 * Math.cos(a2)).toFixed(1)} ${(26 * Math.sin(a2)).toFixed(1)} Z" fill="${c}"/>`; }).join('')}
      <circle r="7" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M0 -38 L-7 -28 L7 -28 Z" fill="#FF5C8A" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`;
    case 'flag': return `<g><path d="M166 98 L166 16" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M168 18 L198 28 L168 40 Z" fill="#FF9640" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/></g>`;
    case 'glass': return `<g><path d="M150 134 L162 112" stroke="#B07A4A" stroke-width="7" stroke-linecap="round"/><circle cx="170" cy="96" r="19" fill="#DDF0FF" fill-opacity=".85" stroke="${INK}" stroke-width="5"/><ellipse cx="163" cy="89" rx="6" ry="4" fill="#fff"/></g>`;
    case 'heart': return `<path transform="translate(100 140) scale(3.6)" d="${HEART}" fill="#FF6B95" stroke="${INK}" stroke-width="1.1"/>`;
    case 'icecream': return `<g transform="translate(162 74) rotate(10)"><path d="M-10 6 L0 34 L10 6 Z" fill="#E8A65A" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-6 12 L4 18 M-4 20 L5 26" stroke="#C4803A" stroke-width="2"/>
      <circle cx="-5" cy="-2" r="10" fill="#FF9CC0" stroke="${INK}" stroke-width="3"/><circle cx="6" cy="-4" r="10" fill="#9FE3C4" stroke="${INK}" stroke-width="3"/><circle cx="0" cy="-14" r="9" fill="#FFE27A" stroke="${INK}" stroke-width="3"/><circle cx="-3" cy="-17" r="2" fill="#fff"/></g>`;
    case 'umbrella': return `<g><path d="M146 124 L128 22" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/><path d="M146 124 q3 11 -7 11" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <g transform="translate(126 18) rotate(-12)"><path d="M-70 14 Q0 -64 70 14 Q58 6 46 14 Q34 6 23 14 Q12 6 0 14 Q-12 6 -23 14 Q-34 6 -46 14 Q-58 6 -70 14 Z" fill="#4FB3FF" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M0 -26 Q-14 -4 -23 14 M0 -26 Q14 -4 23 14" stroke="#2C7FD0" stroke-width="3" fill="none"/><path d="M-46 14 Q-30 -20 0 -26 Q30 -20 46 14" stroke="#9FD8FF" stroke-width="3" fill="none" opacity=".7"/><circle cx="0" cy="-27" r="4" fill="${INK}"/></g></g>`;
    case 'warflag': return `<g><path d="M38 120 L38 10" stroke="#8C6B3E" stroke-width="5" stroke-linecap="round"/><circle cx="38" cy="9" r="4.5" fill="#D9B44A" stroke="${INK}" stroke-width="2"/>
      <path d="M36 14 Q22 8 8 15 L8 44 Q22 37 36 43 Z" fill="#6B7F3A" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><polygon points="${starPts(22, 28, 8)}" fill="#F6F1DE"/></g>`;
    case 'malai': {
      const ring = [...Array(16)].map((_, i) => { const a = Math.PI * 2 * i / 16; return `<circle cx="${(100 + 26 * Math.cos(a)).toFixed(1)}" cy="${(153 + 9 * Math.sin(a)).toFixed(1)}" r="5" fill="#fff" stroke="#C9C2E6" stroke-width="1.4"/>`; }).join('');
      const tassel = [0, 1, 2, 3].map((i) => `<circle cx="100" cy="${170 + i * 5.5}" r="${3.6 - i * .3}" fill="${i % 2 ? '#FFD54A' : '#fff'}" stroke="#C9C2E6" stroke-width="1"/>`).join('');
      return `<g>${ring}<g transform="translate(100 162)"><circle r="7.5" fill="#E8243F" stroke="#9A0F2A" stroke-width="2"/><path d="M-4 -1 Q0 -6 4 -1 Q0 3 -4 -1 Z M-5 2 Q0 7 5 2" stroke="#9A0F2A" stroke-width="1.6" fill="none"/>
        <path d="M-9 -2 Q-14 -6 -12 2 Z M9 -2 Q14 -6 12 2 Z" fill="#3FA34D"/></g>${tassel}<path d="M96 190 L100 197 L104 190" stroke="#E8243F" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    }
    case 'gift': return `<g transform="translate(150 152)"><rect x="-24" y="-20" width="48" height="38" rx="8" fill="#7FE0B0" stroke="${INK}" stroke-width="4"/><rect x="-5" y="-20" width="10" height="38" fill="#FFF3B0"/><rect x="-24" y="-5" width="48" height="9" fill="#FFF3B0"/><circle cx="-14" cy="-12" r="2.4" fill="#fff" opacity=".8"/>
      <path d="M0 -21 C-14 -36 -26 -24 -12 -20 Z M0 -21 C14 -36 26 -24 12 -20 Z" fill="#FF8FB1" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`;
    case 'starstick': return `<g><path d="M42 82 L32 30" stroke="#B07A4A" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="24" r="17" fill="#FFE27A" opacity=".35"/><polygon points="${starPts(30, 24, 13)}" fill="#FFD23D" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`;
    default: return '';
  }
}
function fx(kind) {
  switch (kind) {
    case 'sparkle': return `<g class="gh-fx"><polygon points="${starPts(26, 34, 9)}" fill="#FFC23D"/><polygon points="${starPts(176, 30, 7)}" fill="#FF8FB1"/><polygon points="${starPts(184, 116, 6)}" fill="#8B6CFF"/></g>`;
    case 'bubble': return `<g class="gh-fx"><path d="M128 18 h52 a12 12 0 0 1 12 12 v22 a12 12 0 0 1 -12 12 h-30 l-12 12 v-12 h-10 a12 12 0 0 1 -12 -12 v-22 a12 12 0 0 1 12 -12 Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="142" cy="41" r="5" fill="#FF8FB1"/><circle cx="158" cy="41" r="5" fill="#FFC83D"/><circle cx="174" cy="41" r="5" fill="#6FD8C0"/></g>`;
    case 'zzz': return `<g class="gh-fx" fill="${INK}" font-family="sans-serif" font-weight="800"><text x="140" y="44" font-size="22">z</text><text x="156" y="28" font-size="15">z</text></g>`;
    case 'hearts': return `<g class="gh-fx"><path transform="translate(34 44) scale(1.4)" d="${HEART}" fill="#FF5C8A"/><path transform="translate(168 40)" d="${HEART}" fill="#FF8FB1"/></g>`;
    case 'sun': return `<g class="gh-fx"><circle cx="28" cy="30" r="13" fill="#FFC23D"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M28 30 m0 -18 v-7" stroke="#FFC23D" stroke-width="4" stroke-linecap="round" transform="rotate(${a} 28 30)"/>`).join('')}</g>`;
    case 'drops': return `<g class="gh-fx" fill="#6CB8FF">${[[30, 60], [20, 110], [44, 150], [186, 150], [178, 186]].map(([x, y]) => `<path d="M${x} ${y} q-5 8 0 11 q5 -3 0 -11 Z"/>`).join('')}</g>`;
    case 'peace': return `<g class="gh-fx"><g transform="translate(174 32) scale(1.25)" stroke="${INK}" stroke-width="2" stroke-linejoin="round">
      <path d="M9 3 L21 -1 L19 9 Z" fill="#fff"/><ellipse cx="0" cy="4" rx="12" ry="7" fill="#fff"/><circle cx="-11" cy="-2" r="5.5" fill="#fff"/>
      <path d="M-3 3 C-2 -11 9 -17 17 -15 C13 -8 9 -2 5 4 Z" fill="#fff"/><path d="M-16 -2 L-21 0 L-16 1.5 Z" fill="#FFB23D" stroke-width="1.2"/>
      <circle cx="-12" cy="-3" r="1.2" fill="${INK}" stroke="none"/>
      <path d="M-20 1 Q-24 6 -21 11" fill="none" stroke="#3FAE5C" stroke-width="2"/><ellipse cx="-24" cy="5" rx="2.6" ry="1.4" fill="#5CC46F" stroke="none" transform="rotate(-40 -24 5)"/><ellipse cx="-18" cy="8" rx="2.6" ry="1.4" fill="#5CC46F" stroke="none" transform="rotate(30 -18 8)"/></g></g>`;
    case 'petals': return `<g class="gh-fx">${[[26, 46, '#FF8FB1', 20], [182, 34, '#FFD54A', -30], [20, 128, '#fff', 40], [186, 120, '#FF8FB1', -10], [36, 178, '#FFD54A', 60]].map(([x, y, c, r]) => `<ellipse cx="${x}" cy="${y}" rx="4.5" ry="7.5" transform="rotate(${r} ${x} ${y})" fill="${c}" stroke="${INK}" stroke-width="1.5"/>`).join('')}</g>`;
    case 'snow': return `<g class="gh-fx" fill="#9FD0FF">${[[28, 40, 5], [184, 30, 4], [20, 120, 4], [188, 112, 5], [40, 170, 3]].map(([x, y, r]) => `<g transform="translate(${x} ${y})" stroke="#9FD0FF" stroke-width="2" stroke-linecap="round"><path d="M0 ${-r * 1.6} V${r * 1.6} M${-r * 1.4} ${-r * .8} L${r * 1.4} ${r * .8} M${-r * 1.4} ${r * .8} L${r * 1.4} ${-r * .8}"/></g>`).join('')}</g>`;
    case 'night': return `<g class="gh-fx"><path transform="translate(176 34)" d="M4 -12 A13 13 0 1 0 12 7 A9 9 0 1 1 4 -12 Z" fill="#FFE27A"/><polygon points="${starPts(150, 18, 5)}" fill="#C9B8FF"/><polygon points="${starPts(190, 76, 4)}" fill="#C9B8FF"/></g>`;
    default: return '';
  }
}

/** ผีน้อย Ghost Class — pose: hello|wave|cheer|book|game|board|bell|target|search|sleepy|love|peek|summer|umbrella|night|soldier|santa|thai|thaiM */
const BODY = 'M100 29 C139 29 158 60 158 100 C158 119 160 133 165 147 C169 160 158 170 147 165 C140 162 135 161 129 167 C121 175 110 174 104 168 C101 165 99 165 96 168 C90 174 79 175 71 167 C65 161 60 162 53 165 C42 170 31 160 35 147 C40 133 42 119 42 100 C42 60 61 29 100 29 Z';
// เส้นขอบของที่ถือ/ชุด: ทำให้บางลง เข้ากับตัวผีที่ขอบนุ่ม
const thin = (t) => t.replace(new RegExp(`stroke="${INK}" stroke-width="([\\d.]+)"`, 'g'), (m, w) => `stroke="${INK}" stroke-width="${+(w * 0.62).toFixed(2)}"`);
export function ghost(pose = 'hello', { cls = '' } = {}) {
  const p = POSES[pose] || POSES.hello; const id = PFX + 'b' + (++uid);
  const [l, r] = p.arms;
  // ปอยผมม้วนบนหัว (ซ่อนเมื่อใส่หมวก)
  const curl = p.acc && p.acc !== 'sabai' && p.acc !== 'shades' ? '' : `<path d="M91 34 C91 20 101 11 112 13 C122 15 123 27 114 27.5 C109 27.5 108 23 111 21.5 C106 22 106 28 110 34 Z" fill="#FDFBFF" stroke="${EDGE}" stroke-width="2.6" stroke-linejoin="round"/>`;
  return `<svg class="ghost gh-${pose} ${cls}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="ผีน้อย Ghost Class">
    <defs><radialGradient id="${id}" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".52" stop-color="#FAF7FF"/><stop offset=".8" stop-color="#E6DDFF"/><stop offset="1" stop-color="#C9BAFB"/></radialGradient>
      <radialGradient id="${id}c"><stop offset="0" stop-color="#FF7FA6" stop-opacity=".75"/><stop offset="1" stop-color="#FF9CBB" stop-opacity="0"/></radialGradient></defs>
    <ellipse class="gh-shadow" cx="100" cy="190" rx="46" ry="6.5" fill="#3A2E5C" opacity=".14"/>
    <g class="gh-body">${arm('l', l, 'back')}${arm('r', r, 'back')}${curl}<path d="${BODY}" fill="url(#${id})" stroke="${EDGE}" stroke-width="2.8" stroke-linejoin="round"/>${curl ? '<path d="M92.7 34 L93.2 29 L94.6 26 L105.8 26 L106.6 30 L108.4 34 Z" fill="#FEFDFF"/>' : ''}
      <path d="M58 74 C62 54 74 43 88 40" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="55.5" cy="88" r="3.4" fill="#fff"/>
      <path d="M150 92 C152 116 153 134 158 149" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
      <ellipse cx="60" cy="115" rx="12" ry="8" fill="url(#${id}c)"/><ellipse cx="140" cy="115" rx="12" ry="8" fill="url(#${id}c)"/>
      ${eyes(p.eyes)}${mouth(p.mouth)}${thin(acc(p.acc) + prop(p.prop))}${arm('l', l, 'front')}${arm('r', r, 'front')}</g>${thin(fx(p.fx))}
  </svg>`;
}
export const GHOST_POSES = Object.keys(POSES);

// ตัวละครการ์ตูน 2D แบนน่ารัก (สีเรียบ เส้นขอบนุ่ม ตาเม็ดถั่ว) ที่นักเรียนแต่งตัวได้ — วาดด้วย SVG เบาเครื่อง ไม่มีฟิลเตอร์แสงเงา
const INK = '#3A2E5C';

export const OPTS = {
  set: { label: '🎉 ชุดเทศกาล', items: ['school_m', 'school_f', 'scout', 'thai_m', 'thai_f', 'nangram', 'ruanton', 'farmer', 'songkran', 'loy', 'yipeng', 'xmas', 'xmas2', 'newyear', 'cny_f', 'cny_m', 'vampire', 'witch', 'valentine', 'grad', 'sport'] },
  shape: { label: 'ตัวละคร', items: ['round', 'cat', 'bear', 'bunny', 'panda', 'chick', 'penguin', 'fox', 'mouse', 'dino', 'sheep', 'ghost'] },
  body: { label: 'สีตัว', items: ['#FFB4C2', '#FFC89B', '#FFE38A', '#B8F0C8', '#A8E1FF', '#B9B8FF', '#E0B8FF', '#FFFFFF', '#D9C3A5', '#9EE6DF', '#FFD6E7', '#C9F2A6'] },
  outfit: { label: 'ชุด', items: ['none', 'school_m', 'school_f', 'scout', 'thai_m', 'thai_f', 'thai_rt', 'mohom', 'songkran', 'santa', 'sweater', 'cny', 'tang', 'cape', 'witch', 'grad', 'sport', 'love', 'hoodie', 'overall'] },
  hat: { label: 'หมวก', items: ['none', 'bow', 'flower', 'thai_bun', 'chada', 'flowercrown', 'ngob', 'beret', 'crown', 'tiara', 'party', 'santa', 'reindeer', 'mandarin', 'pumpkin', 'witch', 'wizard', 'gradcap', 'beanie', 'cap', 'catears', 'frog', 'strawberry', 'headphones', 'halo'] },
  acc: { label: 'ของถือ', items: ['none', 'lei', 'krathong', 'khom', 'bowl', 'watergun', 'umbrella', 'gift', 'bells', 'candycane', 'sparkler', 'balloon', 'angpao', 'oranges', 'fan', 'lantern', 'pail', 'broom', 'rose', 'heart', 'diploma', 'pompom', 'medal', 'flag', 'boba', 'wand', 'glasses', 'scarf'] },
  deco: { label: 'ตกแต่ง', items: ['none', 'powder', 'sparkle', 'hearts', 'petals', 'snow', 'confetti', 'bubbles', 'notes'] },
  eyes: { label: 'ตา', items: ['dot', 'sparkle', 'happy', 'wink', 'heart', 'star', 'sleepy'] },
  iris: { label: 'สีตา', items: ['#7A4B2A', '#3E7BD6', '#2E9E6B', '#8A5BD6', '#D9468A', '#2B3550'] },
  mouth: { label: 'ปาก', items: ['smile', 'cat', 'open', 'grin', 'tongue', 'o', 'kiss'] },
  pat: { label: 'ลาย', items: ['none', 'spots', 'hearts', 'stars', 'freckles', 'belly'] },
};
// ชุดสำเร็จรูป (แตะครั้งเดียวได้ทั้ง ชุด หมวก ของถือ ของตกแต่ง)
const S = (label, outfit, hat, acc, deco = 'none') => ({ label, outfit, hat, acc, deco });
export const SETS = {
  school_m: S('นักเรียนชาย', 'school_m', 'none', 'none'),
  school_f: S('นักเรียนหญิง', 'school_f', 'bow', 'none'),
  scout: S('ลูกเสือ', 'scout', 'beret', 'flag'),
  thai_m: S('ชุดไทยชาย', 'thai_m', 'none', 'none'),
  thai_f: S('ชุดไทยหญิง', 'thai_f', 'thai_bun', 'none', 'sparkle'),
  nangram: S('นางรำ', 'thai_f', 'chada', 'none', 'petals'),
  'ruanton': S('ไทยเรือนต้น', 'thai_rt', 'flower', 'umbrella'),
  farmer: S('ม่อฮ่อม', 'mohom', 'ngob', 'none'),
  songkran: S('สงกรานต์', 'songkran', 'flowercrown', 'watergun', 'powder'),
  loy: S('ลอยกระทง', 'thai_f', 'flower', 'krathong', 'sparkle'),
  yipeng: S('ยี่เป็ง', 'thai_rt', 'thai_bun', 'khom', 'sparkle'),
  xmas: S('ซานต้า', 'santa', 'santa', 'gift', 'snow'),
  xmas2: S('เสื้อหนาวคริสต์มาส', 'sweater', 'reindeer', 'bells', 'snow'),
  newyear: S('ปีใหม่', 'hoodie', 'party', 'sparkler', 'confetti'),
  cny_f: S('ตรุษจีน (กี่เพ้า)', 'cny', 'flower', 'fan'),
  cny_m: S('ตรุษจีน (ตังจวง)', 'tang', 'mandarin', 'oranges'),
  vampire: S('แวมไพร์', 'cape', 'none', 'pail'),
  witch: S('แม่มดน้อย', 'witch', 'witch', 'broom', 'sparkle'),
  valentine: S('วาเลนไทน์', 'love', 'bow', 'rose', 'hearts'),
  grad: S('รับปริญญา', 'grad', 'gradcap', 'diploma', 'confetti'),
  sport: S('กีฬาสี', 'sport', 'cap', 'pompom'),
};
export const isSet = (a, k) => { const t = SETS[k]; return !!t && ['outfit', 'hat', 'acc', 'deco'].every((f) => (a[f] || 'none') === t[f]); };

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function randomAvatar() {
  const base = {
    shape: pick(OPTS.shape.items), body: pick(OPTS.body.items),
    eyes: pick(['dot', 'dot', 'sparkle', 'sparkle', 'happy', 'wink', 'heart', 'star']), iris: pick(OPTS.iris.items),
    mouth: pick(['smile', 'smile', 'cat', 'open', 'grin', 'tongue']), pat: Math.random() < 0.7 ? 'none' : pick(OPTS.pat.items),
  };
  if (Math.random() < 0.4) { const t = SETS[pick(OPTS.set.items)]; return { ...base, outfit: t.outfit, hat: t.hat, acc: t.acc, deco: t.deco }; }
  return { ...base, outfit: Math.random() < 0.4 ? 'none' : pick(OPTS.outfit.items), hat: Math.random() < 0.35 ? 'none' : pick(OPTS.hat.items), acc: Math.random() < 0.5 ? 'none' : pick(OPTS.acc.items), deco: Math.random() < 0.6 ? 'none' : pick(OPTS.deco.items) };
}

function shade(hex, amt) {
  const n = parseInt((hex || '#cccccc').slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + ((1 << 24) | (f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
}
function star(cx, cy, r, fill, stroke = 'none', sw = 0) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.48 : r, a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1));
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
const heart = (x, y, s, fill, stroke = 'none', sw = 0) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 6 C-8 0 -10 -6 -5 -9 C-2 -11 0 -9 0 -6 C0 -9 2 -11 5 -9 C10 -6 8 0 0 6 Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw / s}" stroke-linejoin="round"/>`;

const TOP = { round: 62, bear: 62, bunny: 62, cat: 62, chick: 62, dino: 62, bean: 52, ghost: 58, panda: 62, penguin: 62, fox: 62, mouse: 62, pig: 62, unicorn: 62, axolotl: 62, sheep: 62 };
const GRAD = { peach: ['#FFDDE8', '#FFEBC4'], sky: ['#CFEBFF', '#E6DDFF'], mint: ['#D2F6E4', '#FFF4C2'], candy: ['#FFD3E6', '#D3E0FF'], sunset: ['#FFC6B3', '#E3C4FF'], night: ['#2A2766', '#6A3FA0'] };
// สีพื้นหลังสำหรับ CSS (ตัวอย่างในตู้เสื้อผ้า)
export const bgCSS = (v) => { const g = String(v || '').startsWith('gr:') && GRAD[v.slice(3)]; return g ? `linear-gradient(135deg, ${g[0]}, ${g[1]})` : v; };
let UID = 0;

function body(shape, c, pat, id, fit) {
  const dk = shade(c, -0.28), lt = shade(c, 0.5), inner = shade(c, 0.55);
  const o = `stroke="${shade(c, -0.32)}" stroke-width="3" stroke-linejoin="round"`;
  const fillB = c;
  let back = '', deco = '', front = '', limb = c, feetC = c;
  // รูปทรงตัว (ใช้ทั้งวาดและตัดขอบลาย)
  const sil = shape === 'bean' ? `<rect x="46" y="52" width="108" height="128" rx="54"/>`
    : shape === 'ghost' ? `<path d="M40 120 C40 80 66 58 100 58 C134 58 160 80 160 120 L160 182 Q150 170 140 182 Q130 194 120 182 Q110 170 100 182 Q90 194 80 182 Q70 170 60 182 Q50 194 40 182 Z"/>`
    : `<ellipse cx="100" cy="122" rx="62" ry="60"/>`;
  const whisk = `<path d="M40 118 L22 112 M40 126 L22 128 M160 118 L178 112 M160 126 L178 128" stroke="${dk}" stroke-width="3" stroke-linecap="round"/>`;
  switch (shape) {
    case 'bear':
      back = `<circle cx="56" cy="72" r="18" fill="${c}" ${o}/><circle cx="144" cy="72" r="18" fill="${c}" ${o}/><circle cx="56" cy="72" r="9" fill="${inner}"/><circle cx="144" cy="72" r="9" fill="${inner}"/>`;
      front = `<ellipse cx="100" cy="128" rx="17" ry="12" fill="${lt}" opacity=".9"/>`; break;
    case 'bunny':
      back = `<ellipse cx="76" cy="38" rx="13" ry="32" fill="${c}" ${o} transform="rotate(-12 76 38)"/><ellipse cx="124" cy="38" rx="13" ry="32" fill="${c}" ${o} transform="rotate(12 124 38)"/><ellipse cx="76" cy="42" rx="6" ry="21" fill="#FFB3C7" transform="rotate(-12 76 42)"/><ellipse cx="124" cy="42" rx="6" ry="21" fill="#FFB3C7" transform="rotate(12 124 42)"/>`; break;
    case 'cat':
      back = `<path d="M48 92 L50 40 L90 66 Z M152 92 L150 40 L110 66 Z" fill="${c}" ${o}/><path d="M57 78 L58 54 L77 66 Z M143 78 L142 54 L123 66 Z" fill="#FFB3C7"/>`;
      front = whisk; break;
    case 'chick':
      back = `<path d="M100 66 Q92 40 80 44 M100 66 Q100 34 108 38 M100 66 Q112 44 122 50" stroke="${dk}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      front = `<path d="M40 128 Q26 116 30 102 Q42 112 46 122 Z M160 128 Q174 116 170 102 Q158 112 154 122 Z" fill="${c}" ${o}/>`; break;
    case 'dino':
      back = `<path d="M70 72 L80 44 L92 66 L102 38 L112 64 L124 44 L132 72 Z" fill="${shade(c, -0.12)}" ${o}/>`;
      deco = `<circle cx="80" cy="160" r="5" fill="${dk}" opacity=".25"/><circle cx="118" cy="166" r="4" fill="${dk}" opacity=".25"/><circle cx="134" cy="150" r="3" fill="${dk}" opacity=".25"/>`; break;
    case 'panda': {
      const pd = '#4B4362';
      limb = pd; feetC = pd;
      back = `<circle cx="56" cy="70" r="18" fill="${pd}" stroke="${pd}" stroke-width="4"/><circle cx="144" cy="70" r="18" fill="${pd}" stroke="${pd}" stroke-width="4"/>`;
      deco = `<ellipse cx="75" cy="113" rx="17" ry="21" fill="${pd}" opacity=".32" transform="rotate(-22 75 113)"/><ellipse cx="125" cy="113" rx="17" ry="21" fill="${pd}" opacity=".32" transform="rotate(22 125 113)"/>`;
      front = `<ellipse cx="100" cy="126" rx="6" ry="4.5" fill="${pd}"/>`; break;
    }
    case 'penguin':
      feetC = '#FFB347';
      deco = `<ellipse cx="100" cy="136" rx="46" ry="48" fill="#FFFFFF" opacity=".95"/>`;
      front = `<path d="M93 124 L107 124 L100 132 Z" fill="#FFB347" stroke="#E08A1E" stroke-width="2" stroke-linejoin="round"/>`; break;
    case 'fox':
      back = `<path d="M150 164 Q198 152 186 102 Q172 128 144 142 Z" fill="${c}" ${o}/><path d="M186 102 Q194 122 180 136 Q174 118 186 102 Z" fill="#FFFFFF"/>` +
        `<path d="M44 96 L46 30 L92 64 Z M156 96 L154 30 L108 64 Z" fill="${c}" ${o}/><path d="M54 80 L55 46 L80 64 Z M146 80 L145 46 L120 64 Z" fill="#FFF0DC"/>`;
      deco = `<path d="M38 124 Q66 116 100 140 Q134 116 162 124 Q158 186 100 186 Q42 186 38 124 Z" fill="#FFFFFF" opacity=".92"/>`;
      front = `<ellipse cx="100" cy="127" rx="5" ry="4" fill="${INK}"/>`; break;
    case 'mouse':
      back = `<path d="M152 172 Q188 178 184 150 Q180 132 164 142" stroke="${dk}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
        `<circle cx="50" cy="70" r="25" fill="${c}" ${o}/><circle cx="150" cy="70" r="25" fill="${c}" ${o}/><circle cx="50" cy="70" r="15" fill="#FFB3C7"/><circle cx="150" cy="70" r="15" fill="#FFB3C7"/>`;
      front = whisk + `<ellipse cx="100" cy="126" rx="5" ry="4" fill="#FF7A9C"/>`; break;
    case 'pig':
      back = `<path d="M168 156 q14 -2 10 -13 q-5 -8 -11 -1" stroke="${dk}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
        `<path d="M52 62 L84 70 L60 98 Z M148 62 L116 70 L140 98 Z" fill="${shade(c, -0.08)}" ${o}/>`;
      front = `<ellipse cx="100" cy="121" rx="15" ry="10" fill="${shade(c, -0.1)}" stroke="${dk}" stroke-width="3"/><ellipse cx="95" cy="121" rx="2.6" ry="3.6" fill="${dk}"/><ellipse cx="105" cy="121" rx="2.6" ry="3.6" fill="${dk}"/>`; break;
    case 'unicorn':
      back = `<path d="M60 92 L62 54 L88 70 Z M140 92 L138 54 L112 70 Z" fill="${c}" ${o}/>` +
        `<circle cx="150" cy="86" r="15" fill="#FF9DB5"/><circle cx="160" cy="108" r="14" fill="#FFD34D"/><circle cx="162" cy="132" r="13" fill="#7BD88F"/><circle cx="156" cy="154" r="12" fill="#7CC4FF"/><circle cx="140" cy="70" r="13" fill="#C9A6FF"/>`;
      front = `<path d="M91 68 L100 20 L109 68 Z" fill="#FFE38A" stroke="#E0A800" stroke-width="3" stroke-linejoin="round"/><path d="M94 56 L106 52 M96 44 L104 41 M98 32 L102 31" stroke="#E0A800" stroke-width="2.5" stroke-linecap="round"/>`; break;
    case 'axolotl': {
      const g = '#FF8FB1', gl = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${y2 + 6} ${x2} ${y2}" stroke="${g}" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="6" fill="#FFB8CD"/>`;
      back = gl(50, 98, 20, 76) + gl(46, 112, 14, 108) + gl(50, 126, 20, 142) + gl(150, 98, 180, 76) + gl(154, 112, 186, 108) + gl(150, 126, 180, 142);
      deco = `<ellipse cx="100" cy="164" rx="36" ry="24" fill="${lt}" opacity=".8"/>`; break;
    }
    case 'sheep': {
      const w = '#FFFFFF', ws = 'stroke="#DCD5EE" stroke-width="3"';
      back = `<ellipse cx="40" cy="106" rx="18" ry="9" fill="${shade(c, -0.18)}" ${o} transform="rotate(20 40 106)"/><ellipse cx="160" cy="106" rx="18" ry="9" fill="${shade(c, -0.18)}" ${o} transform="rotate(-20 160 106)"/>` +
        [[54, 84], [70, 64], [92, 56], [114, 56], [134, 64], [148, 84]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20" fill="${w}" ${ws}/>`).join('');
      front = [[78, 72], [100, 66], [122, 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14" fill="${w}" ${ws}/>`).join(''); break;
    }
  }
  const of = outfit(fit);
  if (of?.sleeve) limb = of.sleeve;
  if (of?.feet) feetC = of.feet;
  const lo = `stroke="${shade(limb, -0.32)}" stroke-width="3"`, fo = `stroke="${shade(feetC, -0.32)}" stroke-width="3"`;
  let arms = `<ellipse cx="44" cy="142" rx="11" ry="15" fill="${limb}" ${lo} transform="rotate(25 44 142)"/><ellipse cx="156" cy="142" rx="11" ry="15" fill="${limb}" ${lo} transform="rotate(-25 156 142)"/>`;
  // ปลายแขนเสื้อ (ข้อมือ/กำไล) + มือโผล่จากแขนเสื้อ
  if (of?.cuff) arms += `<ellipse cx="39.6" cy="151" rx="10.5" ry="3.6" fill="${of.cuff}" stroke="${shade(of.cuff, -0.3)}" stroke-width="1.6" transform="rotate(25 39.6 151)"/><ellipse cx="160.4" cy="151" rx="10.5" ry="3.6" fill="${of.cuff}" stroke="${shade(of.cuff, -0.3)}" stroke-width="1.6" transform="rotate(-25 160.4 151)"/>`;
  if (of?.sleeve) arms += `<circle cx="37.5" cy="156.5" r="6.5" fill="${c}" ${o}/><circle cx="162.5" cy="156.5" r="6.5" fill="${c}" ${o}/>`;
  const feet = `<ellipse cx="78" cy="181" rx="17" ry="10" fill="${feetC}" ${fo}/><ellipse cx="122" cy="181" rx="17" ry="10" fill="${feetC}" ${fo}/>`;
  const main = sil.replace(/\/>$/, ` fill="${fillB}" ${o}/>`);
  const edge = sil.replace(/\/>$/, ` fill="none" ${o}/>`);
  const clip = deco + pattern(pat, c, dk, lt) + (of ? of.clip : '');
  const T0 = TOP[shape];
  // ประกายแบน 2 ชิ้น (แบบสติกเกอร์) แทนแสงเงา 3 มิติ
  const parts = (of?.back || '') + back + (shape !== 'ghost' ? feet + arms : '') + main + (clip ? `<g clip-path="url(#k${id})">${clip}</g>` + edge : '') + (of?.low || '') + (of?.over || '') + front +
    `<ellipse cx="70" cy="${T0 + 22}" rx="12" ry="6.5" fill="#fff" opacity=".55" transform="rotate(-30 70 ${T0 + 22})"/><circle cx="86" cy="${T0 + 12}" r="3.2" fill="#fff" opacity=".55"/>`;
  const defs = `<defs><clipPath id="k${id}">${sil}</clipPath></defs>`;
  return defs + parts;
}

// ชุด: clip = ส่วนบนตัว (ตัดตามรูปทรงตัว) · low = กระโปรง/กางเกงที่ยื่นลงมานอกตัว · over = ปก/สร้อย/ผ้าผูกคอ
//      back = ผ้าคลุมด้านหลัง · sleeve = สีแขนเสื้อ (มีมือโผล่) · cuff = ปลายแขน/กำไล · feet = สีรองเท้า/ถุงเท้า
const NECK_V = 'M10 200 V150 Q56 140 80 147 L100 165 L120 147 Q144 140 190 150 V200 Z';
const NECK_R = 'M10 200 V150 Q56 141 100 153 Q144 141 190 150 V200 Z';
const flower5 = (x, y, r, c, mid = '#FFE38A') => [0, 72, 144, 216, 288].map((d) => `<circle cx="${(x + r * Math.cos(d * Math.PI / 180)).toFixed(1)}" cy="${(y + r * Math.sin(d * Math.PI / 180)).toFixed(1)}" r="${r * 0.85}" fill="${c}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${r * 0.7}" fill="${mid}"/>`;
const P = (d, f, st = INK, w = 2.4) => `<path d="${d}" fill="${f}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const SKIRT = 'M58 163 Q100 169 142 163 L155 185 Q100 192 45 185 Z';            // กระโปรงทรงเอ ปลายเห็นเท้า
const LONG = 'M60 163 Q100 169 140 163 L150 190 Q100 196 50 190 Z';            // ผ้ายาว (ซิ่น/ครุย/กี่เพ้า)
const SHORTS = 'M58 164 Q100 170 142 164 L148 184 Q126 188 104 184 L100 176 L96 184 Q74 188 52 184 Z';
const belt = (c, b) => `<path d="M57 162 Q100 170 143 162 L143 168 Q100 176 57 168 Z" fill="${c}" stroke="${shade(c, -0.35)}" stroke-width="1.8"/>` + (b ? `<ellipse cx="100" cy="169" rx="9" ry="6" fill="${b}" stroke="${shade(b, -0.35)}" stroke-width="1.8"/><ellipse cx="100" cy="169" rx="4" ry="2.6" fill="${shade(b, 0.35)}"/>` : '');
const knot = (x, y, c = '#F2B705') => `<path d="M${x - 6} ${y} H${x + 6}" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="2.4" fill="${c}"/>`;
function outfit(t) {
  switch (t) {
    // ── นักเรียนชาย: เสื้อเชิ้ตขาว ปักชื่อที่อก กางเกงขาสั้นสีกรมท่า ──
    case 'school_m': return { sleeve: '#FFFFFF',
      clip: P(NECK_V, '#FFFFFF', '#B9B2D6') + `<path d="M100 165 V200" stroke="#D5CFEA" stroke-width="2"/>` + [172, 181].map((y) => `<circle cx="104" cy="${y}" r="1.8" fill="#D5CFEA"/>`).join('') +
        `<rect x="62" y="166" width="20" height="14" rx="3" fill="#fff" stroke="#B9B2D6" stroke-width="1.8"/><path d="M118 160 h16 M118 165 h12" stroke="#3E6CD6" stroke-width="2" stroke-linecap="round"/>`,
      over: P('M78 147 L100 165 L84 171 Z', '#FFFFFF', '#B9B2D6', 2) + P('M122 147 L100 165 L116 171 Z', '#FFFFFF', '#B9B2D6', 2),
      low: P(SHORTS, '#2F4A8A', '#1E3266') + `<path d="M57 166 Q100 172 143 166" stroke="#1E3266" stroke-width="3" fill="none"/>`, feet: '#3A3048' };
    // ── นักเรียนหญิง: เสื้อคอบัว โบว์กรมท่า กระโปรงจีบ ──
    case 'school_f': return { sleeve: '#FFFFFF',
      clip: P(NECK_R, '#FFFFFF', '#B9B2D6'),
      over: P('M70 146 Q74 164 98 158 L100 153 Q84 152 70 146 Z', '#FFFFFF', '#B9B2D6', 2) + P('M130 146 Q126 164 102 158 L100 153 Q116 152 130 146 Z', '#FFFFFF', '#B9B2D6', 2) +
        `<path d="M100 160 L88 153 L88 167 Z M100 160 L112 153 L112 167 Z" fill="#2F4A8A" stroke="#1E3266" stroke-width="1.6" stroke-linejoin="round"/><path d="M98 162 L94 176 M102 162 L106 176" stroke="#2F4A8A" stroke-width="3.5" stroke-linecap="round"/><circle cx="100" cy="160" r="3.2" fill="#22386E"/>`,
      low: P(SKIRT, '#2F4A8A', '#1E3266') + [66, 78, 90, 100, 110, 122, 134].map((x) => `<path d="M${x + (x - 100) * 0.05} 167 L${x + (x - 100) * 0.3} 188" stroke="#1E3266" stroke-width="1.6"/>`).join(''), feet: '#3A3048' };
    // ── ลูกเสือ: เสื้อกากี กระเป๋าอก ผ้าผูกคอ + ห่วงสวม ──
    case 'scout': return { sleeve: '#C9A66B',
      clip: P(NECK_V, '#C9A66B', '#8E7140') + [[66, 162], [116, 162]].map(([x, y]) => `<rect x="${x}" y="${y}" width="18" height="15" rx="2" fill="#BC9A5E" stroke="#8E7140" stroke-width="1.6"/><path d="M${x} ${y + 5} H${x + 18}" stroke="#8E7140" stroke-width="1.6"/><circle cx="${x + 9}" cy="${y + 3}" r="1.6" fill="#6B522B"/>`).join(''),
      over: P('M64 146 Q100 162 136 146 L104 182 L100 176 L96 182 Z', '#F2B705', '#C2410C', 2.4) + `<ellipse cx="100" cy="162" rx="6" ry="4.5" fill="#8A5A2B" stroke="#5A3A1A" stroke-width="1.6"/>`,
      low: P(SHORTS, '#B38E52', '#8E7140'), feet: '#5A3A1A' };
    // ── ชุดไทยชาย (ราชปะแตน): เสื้อขาวคอตั้ง กระดุมทอง 5 เม็ด + โจงกระเบน + ถุงเท้าขาว ──
    case 'thai_m': return { sleeve: '#FFFFFF',
      clip: P(NECK_R, '#FFFFFF', '#C9C3E0') + `<path d="M100 155 V200" stroke="#C9C3E0" stroke-width="2"/>` + [159, 166, 173, 180].map((y) => `<circle cx="100" cy="${y}" r="2.6" fill="#F2B705" stroke="#B88300" stroke-width="1.1"/>`).join('') +
        `<path d="M64 162 h12 M124 162 h12" stroke="#C9C3E0" stroke-width="2" stroke-linecap="round"/>`,
      over: `<path d="M77 146 Q100 157 123 146 L123 152 Q100 163 77 152 Z" fill="#FFFFFF" stroke="#C9C3E0" stroke-width="2"/><circle cx="100" cy="155" r="2.6" fill="#F2B705" stroke="#B88300" stroke-width="1.1"/>`,
      low: P('M56 164 Q100 172 144 164 L152 182 Q138 190 124 184 Q112 190 100 184 Q88 190 76 184 Q62 190 48 182 Z', '#6A3FA0', '#45246F') +
        `<path d="M100 170 V184 M80 172 Q76 178 78 184 M120 172 Q124 178 122 184" stroke="#45246F" stroke-width="1.8" fill="none"/><path d="M60 168 Q100 176 140 168" stroke="#F2B705" stroke-width="2" fill="none"/>`, feet: '#FFFFFF' };
    // ── ชุดไทยหญิง (แบบชุดไทยจักรี): สไบปักทองพาดเฉียง ผ้าซิ่นจีบหน้านาง เข็มขัดทอง กำไล สร้อย ──
    case 'thai_f': return { sleeve: null, cuff: '#F2B705',
      clip: P(NECK_R, '#F6D57A', '#C99A1E') + `<path d="M28 148 Q60 138 84 152 Q118 174 190 176 V196 Q116 196 74 170 Q56 158 28 164 Z" fill="#E9B83C" stroke="#A9780B" stroke-width="2" stroke-linejoin="round"/>` +
        `<path d="M30 152 Q62 144 82 157 Q118 180 190 182" stroke="#FFF1B8" stroke-width="2" fill="none" stroke-dasharray="1 4" stroke-linecap="round"/>` +
        [[56, 152], [76, 160], [96, 170], [118, 178], [142, 184], [166, 186]].map(([x, y]) => `<path d="M${x} ${y - 4} L${x + 4} ${y} L${x} ${y + 4} L${x - 4} ${y} Z" fill="#E8457A"/><circle cx="${x}" cy="${y}" r="1.2" fill="#fff"/>`).join(''),
      low: P(LONG, '#B23A7A', '#7A1F52') + `<path d="M52 186 Q100 193 148 186" stroke="#F2B705" stroke-width="4" fill="none"/>` + [72, 128].map((x) => `<path d="M${x} 172 l4 4 l-4 4 l-4 -4 Z" fill="#F2B705"/>`).join('') +
        `<path d="M92 170 L88 192 M100 170 V194 M108 170 L112 192" stroke="#7A1F52" stroke-width="1.8"/>` + belt('#F2B705', '#F2B705'),
      over: `<path d="M80 150 Q100 166 120 150" stroke="#F2B705" stroke-width="2.6" fill="none"/><path d="M100 158 l4 5 l-4 5 l-4 -5 Z" fill="#E8344E" stroke="#B88300" stroke-width="1.2"/>`, feet: null };
    // ── ไทยเรือนต้น: เสื้อคอกลม แขนสามส่วน กระดุมหน้า + ผ้าซิ่นลายขวาง ──
    case 'thai_rt': return { sleeve: '#FFD3E0', cuff: '#FFD3E0',
      clip: P(NECK_R, '#FFD3E0', '#E58FAE') + `<path d="M100 154 V200" stroke="#E58FAE" stroke-width="2"/>` + [159, 166, 173, 180].map((y) => `<circle cx="100" cy="${y}" r="2.3" fill="#fff" stroke="#E58FAE" stroke-width="1"/>`).join(''),
      low: `<clipPath id="skrt"><path d="${LONG}"/></clipPath>` + P(LONG, '#2E8B6E', '#1E5E4A') +
        `<g clip-path="url(#skrt)">${[170, 177, 184, 191].map((y, i) => `<rect x="40" y="${y}" width="120" height="3.5" fill="${['#F2B705', '#E8457A', '#F2B705', '#E8457A'][i]}"/>`).join('')}</g>` + P(LONG, 'none', '#1E5E4A'), feet: null };
    // ── ม่อฮ่อม: เสื้อสีคราม + ผ้าขาวม้าคาดเอว + กางเกงสะดอ ──
    case 'mohom': return { sleeve: '#2D3E7A',
      clip: P(NECK_V, '#2D3E7A', '#1C2752') + `<path d="M100 165 V200" stroke="#4D62A8" stroke-width="2" stroke-dasharray="3 3"/>`,
      low: P(SHORTS, '#2D3E7A', '#1C2752') + `<path d="M56 160 Q100 168 144 160 L144 172 Q100 180 56 172 Z" fill="#E2445C" stroke="#9E1F35" stroke-width="1.8"/>` +
        `<path d="M70 162 V176 M86 164 V178 M114 164 V178 M130 162 V176" stroke="#fff" stroke-width="2.2" opacity=".85"/><path d="M57 166 Q100 174 143 166" stroke="#3E6CD6" stroke-width="2" fill="none"/>` +
        P('M140 166 L156 184 L146 188 Z', '#E2445C', '#9E1F35', 1.8) + P('M140 166 L160 172 L158 182 Z', '#E2445C', '#9E1F35', 1.8) };
    // ── สงกรานต์: เสื้อลายดอกชบา สีฟ้าสด ──
    case 'songkran': return { sleeve: '#29B6F6', cuff: '#7FD3FA',
      clip: P(NECK_V, '#29B6F6', '#0E86BF') + [[56, 172, '#FF5D73'], [140, 166, '#FFD34D'], [120, 190, '#FF8FB1'], [76, 192, '#FFFFFF'], [162, 188, '#FF5D73']].map(([x, y, c]) =>
        `<path d="M${x - 9} ${y + 3} q-5 -8 3 -10" fill="#3FA35A"/>` + flower5(x, y, 5.5, c, '#FFF3B0') + `<circle cx="${x}" cy="${y}" r="1.4" fill="#E0688F"/>`).join(''),
      over: P('M78 147 L100 165 L84 170 Z', '#7FD3FA', '#0E86BF', 2) + P('M122 147 L100 165 L116 170 Z', '#7FD3FA', '#0E86BF', 2) };
    // ── ซานต้า: เสื้อแดงขลิบขนขาว เข็มขัดดำหัวทอง รองเท้าบูต ──
    case 'santa': return { sleeve: '#E8344E', cuff: '#FFFFFF',
      clip: P(NECK_R, '#E8344E', '#B01E36') + `<rect x="94" y="150" width="12" height="50" fill="#FFFFFF"/>`,
      low: P('M56 162 Q100 170 144 162 L152 182 Q100 190 48 182 Z', '#E8344E', '#B01E36') + `<path d="M50 180 Q100 188 150 180 L152 186 Q100 195 48 186 Z" fill="#FFFFFF" stroke="#E6E0F2" stroke-width="1.6"/><rect x="94" y="168" width="12" height="16" fill="#fff"/>` +
        `<path d="M57 161 Q100 169 143 161 L143 169 Q100 177 57 169 Z" fill="#2A2238"/><rect x="91" y="161" width="18" height="12" rx="2" fill="none" stroke="#F2B705" stroke-width="3"/>`,
      over: `<path d="M50 146 Q100 164 150 146" stroke="#FFFFFF" stroke-width="8" fill="none" stroke-linecap="round"/>`, feet: '#2A2238' };
    // ── เสื้อไหมพรมคริสต์มาส: ลายซิกแซก เกล็ดหิมะ ──
    case 'sweater': return { sleeve: '#2E8B57', cuff: '#E8344E',
      clip: P(NECK_R, '#2E8B57', '#1D6B40') + `<path d="M10 166 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6" stroke="#E8344E" stroke-width="4" fill="none"/>` +
        [[72, 180], [100, 184], [128, 180]].map(([x, y]) => `<g stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M${x - 6} ${y} H${x + 6} M${x} ${y - 6} V${y + 6} M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x + 4} ${y - 4} L${x - 4} ${y + 4}"/></g>`).join(''),
      over: `<path d="M62 147 Q100 162 138 147" stroke="#E8344E" stroke-width="6" fill="none" stroke-linecap="round"/>` };
    // ── กี่เพ้า: คอจีน กระดุมปมจีนเฉียง ลายดอกโบตั๋นทอง ผ่าข้าง ──
    case 'cny': return { sleeve: '#D7263D', cuff: '#F2B705',
      clip: P(NECK_R, '#D7263D', '#9E1428') + `<path d="M100 153 Q116 160 126 178" stroke="#F2B705" stroke-width="2.6" fill="none"/>` + knot(110, 158) + knot(119, 166) + knot(125, 175) +
        flower5(68, 172, 6, '#F2B705', '#FF8A3D') + `<path d="M60 180 q6 -2 10 2" stroke="#F2B705" stroke-width="2" fill="none"/>`,
      low: P(LONG, '#D7263D', '#9E1428') + `<path d="M140 168 L146 190" stroke="#9E1428" stroke-width="2"/><path d="M52 188 Q100 195 148 188" stroke="#F2B705" stroke-width="3" fill="none"/>` + flower5(86, 182, 4.5, '#F2B705', '#FF8A3D'),
      over: `<path d="M78 147 Q100 157 122 147 L122 153 Q100 163 78 153 Z" fill="#D7263D" stroke="#F2B705" stroke-width="2"/>`, feet: '#2A2238' };
    // ── เสื้อตังจวง (ชาย): กระดุมปมจีน 5 คู่ ลายวงกลมมงคล ──
    case 'tang': return { sleeve: '#C8102E', cuff: '#F2B705',
      clip: P(NECK_R, '#C8102E', '#8A0B20') + `<path d="M100 154 V200" stroke="#8A0B20" stroke-width="2"/>` + [158, 165, 172, 179].map((y) => knot(100, y)).join('') +
        [[70, 172], [130, 172]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#F2B705" stroke-width="2"/><path d="M${x - 3} ${y} H${x + 3} M${x} ${y - 3} V${y + 3}" stroke="#F2B705" stroke-width="2"/>`).join(''),
      over: `<path d="M78 147 Q100 157 122 147 L122 153 Q100 163 78 153 Z" fill="#C8102E" stroke="#F2B705" stroke-width="2"/>`,
      low: P(SHORTS, '#2A2238', '#120E1A'), feet: '#2A2238' };
    // ── แวมไพร์: ผ้าคลุมดำซับแดง คอปกตั้ง เสื้อขาว เข็มกลัดแดง ──
    case 'cape': return { sleeve: '#2A1E3F',
      back: `<path d="M56 138 L16 196 Q100 186 184 196 L144 138 Z" fill="#2A1E3F" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M60 146 L30 192 Q100 184 170 192 L140 146 Z" fill="#B3123A"/>`,
      clip: P(NECK_V, '#FFFFFF', '#C9C3E0') + `<path d="M10 150 L70 146 L96 200 H10 Z M190 150 L130 146 L104 200 H190 Z" fill="#2A1E3F"/>`,
      over: P('M64 150 L42 126 L86 146 Z', '#2A1E3F', INK, 2.2) + P('M136 150 L158 126 L114 146 Z', '#2A1E3F', INK, 2.2) + `<path d="M66 147 L50 131 L80 145 Z M134 147 L150 131 L120 145 Z" fill="#B3123A"/><circle cx="100" cy="160" r="5" fill="#E8344E" stroke="#F2B705" stroke-width="2"/>` };
    // ── แม่มดน้อย: ชุดม่วง เข็มขัดส้มหัวทอง กระโปรงชายแหลม ลายดาว ──
    case 'witch': return { sleeve: '#6B4FB8', cuff: '#FF8A3D',
      clip: P(NECK_R, '#6B4FB8', '#45308A') + star(76, 170, 4, '#FFD34D') + star(128, 176, 3.5, '#FFD34D'),
      low: P('M58 163 Q100 169 142 163 L156 188 L144 182 L136 192 L124 184 L112 194 L100 185 L88 194 L76 184 L64 192 L56 182 L44 188 Z', '#6B4FB8', '#45308A') + star(80, 182, 3.5, '#FFD34D') + star(122, 180, 3, '#FFD34D') + belt('#FF8A3D', '#F2B705'),
      over: `<path d="M74 148 Q100 160 126 148" stroke="#FF8A3D" stroke-width="5" fill="none" stroke-linecap="round"/>`, feet: '#2A1E3F' };
    // ── ครุยรับปริญญา: เสื้อคลุมดำ แถบกำมะหยี่สีทองที่สาบหน้า แขนกว้าง ──
    case 'grad': return { sleeve: '#2B2540', cuff: '#F2B705',
      clip: P(NECK_V, '#2B2540', '#15111F') + `<path d="M80 147 L100 165 L120 147 Z" fill="#FFFFFF"/><path d="M80 147 L92 200 M120 147 L108 200" stroke="#F2B705" stroke-width="7"/><path d="M80 147 L92 200 M120 147 L108 200" stroke="#E8344E" stroke-width="2"/>`,
      low: P(LONG, '#2B2540', '#15111F') + `<path d="M92 166 L90 192 M108 166 L110 192" stroke="#F2B705" stroke-width="7"/><path d="M92 166 L90 192 M108 166 L110 192" stroke="#E8344E" stroke-width="2"/>`, feet: '#15111F' };
    // ── กีฬาสี: เสื้อกีฬามีเบอร์ กางเกงขาสั้นแถบข้าง ──
    case 'sport': return { sleeve: '#FFC83D', cuff: '#3E6CD6',
      clip: P(NECK_V, '#FFC83D', '#D99A00') + `<path d="M48 150 V200 M152 150 V200" stroke="#3E6CD6" stroke-width="7"/><text x="100" y="186" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="17" fill="#3E6CD6">10</text>`,
      over: `<path d="M78 147 L100 165 L122 147" stroke="#3E6CD6" stroke-width="4" fill="none" stroke-linejoin="round"/>`,
      low: P(SHORTS, '#3E6CD6', '#24489E') + `<path d="M56 168 L52 184 M144 168 L148 184" stroke="#fff" stroke-width="3"/>`, feet: '#FFFFFF' };
    // ── เสื้อหัวใจ (วาเลนไทน์/ปีใหม่) ──
    case 'love': return { sleeve: '#FF8FB1', cuff: '#FFFFFF',
      clip: P(NECK_R, '#FF8FB1', '#D9467A') + heart(100, 176, 1.6, '#FF3D6E', '#fff', 2.5) + heart(66, 170, 0.6, '#fff') + heart(136, 182, 0.6, '#fff') + `<path d="M10 194 H190" stroke="#fff" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>`,
      over: `<path d="M64 147 Q100 162 136 147" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round"/>` };
    // ── ฮู้ด: เชือกรูด กระเป๋าจิงโจ้ ฮู้ดพับรอบคอ ──
    case 'hoodie': return { sleeve: '#B9A5FF', cuff: '#9A84F0',
      clip: P(NECK_R, '#B9A5FF', '#7F68DB') + `<path d="M88 156 L86 176 M112 156 L114 176" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="86" cy="178" r="3" fill="#fff"/><circle cx="114" cy="178" r="3" fill="#fff"/>` +
        `<path d="M72 184 Q72 176 82 176 H118 Q128 176 128 184 V200 H72 Z" fill="#A893FA" stroke="#7F68DB" stroke-width="2"/>`,
      over: `<path d="M56 144 Q100 170 144 144" stroke="#9A84F0" stroke-width="9" fill="none" stroke-linecap="round"/>` };
    // ── เอี๊ยม + เสื้อยืดลายขวาง ──
    case 'overall': return { sleeve: '#FFFFFF', cuff: '#FF8FB1',
      clip: P(NECK_R, '#FFFFFF', '#E0C8D4') + [158, 166].map((y) => `<path d="M10 ${y} H190" stroke="#FF8FB1" stroke-width="3.5"/>`).join('') +
        `<path d="M64 168 H136 V200 H64 Z" fill="#5B8DEF" stroke="#3B6AD0" stroke-width="2"/><rect x="84" y="172" width="32" height="14" rx="4" fill="#7BA4F5" stroke="#3B6AD0" stroke-width="1.8"/><path d="M68 168 L62 146 M132 168 L138 146" stroke="#5B8DEF" stroke-width="8" stroke-linecap="round"/><circle cx="68" cy="168" r="3.2" fill="#FFD34D"/><circle cx="132" cy="168" r="3.2" fill="#FFD34D"/>`,
      low: P(SHORTS, '#5B8DEF', '#3B6AD0') };
    // ── รุ่นเก่า (ยังวาดได้ ไม่อยู่ในรายการ) ──
    case 'school': return outfit('school_m');
    case 'pakama': return outfit('mohom');
    default: return null;
  }
}

// ของตกแต่งรอบตัว / บนหน้า
function decoration(t) {
  const sp = (x, y, r, c) => `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z" fill="${c}"/>`;
  switch (t) {
    case 'powder': return [[64, 128], [70, 136], [136, 128], [130, 136], [100, 92]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${i === 4 ? 7 : 4.5}" ry="${i === 4 ? 4 : 3}" fill="#fff" opacity=".9"/>`).join('') + `<path d="M58 126 q4 3 0 8 M142 126 q-4 3 0 8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>`;
    case 'sparkle': return sp(28, 60, 9, '#FFD34D') + sp(176, 92, 7, '#FFD34D') + sp(170, 38, 5, '#fff') + sp(24, 130, 6, '#FFE38A') + sp(184, 150, 5, '#FFD34D') + `<circle cx="40" cy="96" r="2.4" fill="#FFE38A"/><circle cx="160" cy="120" r="2" fill="#fff"/>`;
    case 'hearts': return heart(28, 70, 1.1, '#FF6B9A') + heart(176, 56, 0.9, '#FF8FB1') + heart(182, 118, 0.7, '#FF3D6E') + heart(22, 128, 0.7, '#FF8FB1');
    case 'petals': return [[26, 54, '#FF9DB5', 20], [176, 70, '#FFD34D', -30], [168, 130, '#FF9DB5', 50], [30, 120, '#C9A6FF', -10], [150, 30, '#FF9DB5', 80]].map(([x, y, c, r]) => `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="4.2" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('');
    case 'snow': return [[26, 50], [176, 66], [168, 128], [32, 118], [150, 26], [56, 26]].map(([x, y], i) => `<g stroke="#7FBEF0" stroke-width="2.4" stroke-linecap="round"><path d="M${x - 5} ${y} H${x + 5} M${x} ${y - 5} V${y + 5} M${x - 3.5} ${y - 3.5} L${x + 3.5} ${y + 3.5} M${x + 3.5} ${y - 3.5} L${x - 3.5} ${y + 3.5}"/></g><circle cx="${x}" cy="${y}" r="1.6" fill="#BFE3FF"/>`).join('');
    case 'confetti': return [[26, 56, '#FF6B9A', 20], [178, 64, '#7CC4FF', -30], [170, 128, '#FFD34D', 50], [28, 122, '#7BD88F', -10], [150, 28, '#C9A6FF', 70], [52, 30, '#FFD34D', 30]].map(([x, y, c, r]) => `<rect x="${x - 4}" y="${y - 2}" width="8" height="4" rx="1" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('') + `<circle cx="40" cy="90" r="2.6" fill="#FF8FB1"/><circle cx="164" cy="98" r="2.6" fill="#7BD88F"/>`;
    case 'bubbles': return [[26, 62, 8], [176, 74, 6], [168, 126, 9], [32, 124, 5], [152, 34, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#BFE3FF" fill-opacity=".35" stroke="#7CC4FF" stroke-width="1.8"/><circle cx="${x - r / 3}" cy="${y - r / 3}" r="${r / 4}" fill="#fff"/>`).join('');
    case 'notes': return [[30, 60, '#8A5BD6'], [172, 76, '#FF6B9A'], [26, 124, '#3E7BD6']].map(([x, y, c]) => `<path d="M${x} ${y} V${y - 16} L${x + 10} ${y - 19} V${y - 4}" stroke="${c}" stroke-width="2.4" fill="none" stroke-linejoin="round"/><ellipse cx="${x - 3}" cy="${y}" rx="4" ry="3" fill="${c}"/><ellipse cx="${x + 7}" cy="${y - 4}" rx="4" ry="3" fill="${c}"/>`).join('');
    default: return '';
  }
}

// ลายบนตัว (ถูกตัดให้อยู่ในรูปทรงตัวเสมอ)
function pattern(t, c, dk, lt) {
  switch (t) {
    case 'belly': return `<ellipse cx="100" cy="166" rx="40" ry="30" fill="${lt}" opacity=".95"/>`;
    case 'spots': return [[58, 88, 9], [140, 84, 7], [150, 150, 10], [52, 156, 8], [122, 170, 6], [72, 176, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${dk}" opacity=".28"/>`).join('');
    case 'stripes': return `<g stroke="${dk}" stroke-width="7" stroke-linecap="round" fill="none" opacity=".3"><path d="M84 62 Q88 74 84 84 M100 60 L100 80 M116 62 Q112 74 116 84"/><path d="M38 132 Q50 134 56 144 M40 150 Q52 150 58 160 M162 132 Q150 134 144 144 M160 150 Q148 150 142 160"/></g>`;
    case 'hearts': return [[56, 160, 1.1], [146, 160, 1.2], [100, 176, 0.9], [138, 84, 0.8], [62, 86, 0.8]].map(([x, y, k]) => heart(x, y, k, '#FF6B9A', 'none', 0).replace('<path', '<path opacity=".7"')).join('');
    case 'stars': return [[56, 160, 7], [146, 158, 8], [100, 178, 6], [140, 84, 5], [60, 86, 5]].map(([x, y, r]) => star(x, y, r, '#FFFFFF').replace('<polygon', '<polygon opacity=".85"')).join('');
    case 'rainbow': return `<g fill="none" stroke-width="7" opacity=".55" stroke-linecap="round">${['#FF7A9C', '#FFB347', '#FFE066', '#7BD88F', '#7CC4FF', '#B49CFF'].map((col, i) => `<path d="M${46 + i * 7} 190 Q100 ${136 + i * 7} ${154 - i * 7} 190" stroke="${col}"/>`).join('')}</g>`;
    case 'sparkle': return [[54, 96], [148, 100], [62, 160], [140, 168], [100, 180], [120, 70], [80, 72]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 2.4 : 3.4}" fill="#FFFFFF" opacity=".9"/>`).join('') + star(150, 136, 6, '#FFFFFF') + star(50, 128, 5, '#FFFFFF');
    case 'freckles': return [[64, 124], [56, 132], [68, 136], [136, 124], [144, 132], [132, 136]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${dk}" opacity=".45"/>`).join('');
    default: return '';
  }
}

function eyes(t, iris, id, c) {
  const L = 76, R = 124, Y = 112, ir = iris || '#7A4B2A';
  const defs = '';
  // ตาเม็ดถั่ว 2D: วงรีสีเข้ม (โทนตามสีตา) + ประกายขาว 2 จุด
  const ec = shade(ir, -0.55);
  const pe = (x, big = 1) => `<ellipse cx="${x}" cy="${Y + 2}" rx="${8.5 * big}" ry="${10.5 * big}" fill="${ec}"/>` +
    `<ellipse cx="${x + 3 * big}" cy="${Y - 2 * big}" rx="${3.4 * big}" ry="${3.8 * big}" fill="#fff"/><circle cx="${x - 2.6 * big}" cy="${Y + 6 * big}" r="${1.7 * big}" fill="#fff" opacity=".9"/>`;
  const dot = (x) => pe(x);
  const lid = (x) => `<path d="M${x - 11} ${Y + 3} Q${x} ${Y + 9} ${x + 11} ${Y + 3}" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  const arc = (x) => `<path d="M${x - 9} ${Y + 3} Q${x} ${Y - 9} ${x + 9} ${Y + 3}" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  let s;
  switch (t) {
    case 'sparkle': s = [L, R].map((x) => pe(x, 1.12) + star(x - 3, Y + 4, 3.2, '#fff')).join(''); break;
    case 'happy': s = arc(L) + arc(R); break;
    case 'wink': s = dot(L) + arc(R); break;
    case 'heart': s = [L, R].map((x) => heart(x, Y, 1.35, '#FF3D6E') + `<ellipse cx="${x - 4}" cy="${Y - 6}" rx="3" ry="2" fill="#fff" opacity=".85"/>`).join(''); break;
    case 'star': s = [L, R].map((x) => star(x, Y, 12, '#FFC21A', '#E09000', 1.5) + `<circle cx="${x - 3}" cy="${Y - 4}" r="2.2" fill="#fff" opacity=".9"/>`).join(''); break;
    case 'sleepy': s = [L, R].map((x) => lid(x)).join('') + `<text x="146" y="80" font-size="18" font-weight="800" fill="${INK}" font-family="sans-serif">z</text><text x="158" y="66" font-size="13" font-weight="800" fill="${INK}" font-family="sans-serif">z</text>`; break;
    case 'dizzy': s = [L, R].map((x) => `<path d="M${x} ${Y} m-2 0 a2 2 0 1 1 4 0 a4 4 0 1 1 -8 0 a6 6 0 1 1 12 0 a8 8 0 1 1 -16 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`).join(''); break;
    case 'shades': s = `<path d="M56 102 H96 Q96 124 78 124 Q58 124 56 102 Z M104 102 H144 Q142 124 122 124 Q104 124 104 102 Z" fill="${INK}"/><path d="M94 104 H106" stroke="${INK}" stroke-width="5"/><path d="M63 107 L72 107 M111 107 L120 107" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>`; break;
    default: s = dot(L) + dot(R);
  }
  return `${defs}<g class="eyes">${s}</g>`;
}

function mouth(t) {
  const s = `stroke="#4A2338" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  switch (t) {
    case 'cat': return `<path d="M88 132 Q94 140 100 133 Q106 140 112 132" ${s}/>`;
    case 'open': return `<path d="M87 130 Q100 128 113 130 Q111 152 100 152 Q89 152 87 130 Z" fill="#5A1C33"/><ellipse cx="100" cy="146" rx="7.5" ry="4.6" fill="#FF7A9C"/><path d="M90 131 H110 L108.5 135 H91.5 Z" fill="#fff"/>`;
    case 'grin': return `<path d="M83 129 L117 129 Q100 156 83 129 Z" fill="#5A1C33"/><path d="M88 129.5 H112 L110 135 H90 Z" fill="#fff"/><ellipse cx="100" cy="146" rx="7" ry="3.6" fill="#FF7A9C"/>`;
    case 'tongue': return `<path d="M96 136 Q96 149 102 149 Q108 149 108 136 Z" fill="#FF7A9C" stroke="${INK}" stroke-width="2.5"/><path d="M88 132 Q100 142 112 132" ${s}/>`;
    case 'o': return `<ellipse cx="100" cy="137" rx="6" ry="7" fill="${INK}"/>`;
    case 'kiss': return `<path d="M98 128 Q107 131 101 135 Q107 139 98 142" ${s}/>${heart(118, 128, 0.8, '#FF4D7A')}`;
    case 'fang': return `<path d="M88 132 Q100 142 112 132" ${s}/><path d="M93 136 L96 143 L99 137.5 Z" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`;
    case 'smirk': return `<path d="M89 136 Q103 140 112 130" ${s}/>`;
    default: return `<path d="M89 132 Q100 143 111 132" ${s}/>`;
  }
}

function hat(t) {
  const o = (c) => `stroke="${c}" stroke-width="1.6" stroke-linejoin="round"`;
  switch (t) {
    case 'bow': return `<g transform="translate(132 66) rotate(18)"><path d="M0 0 L-24 -14 Q-30 0 -24 14 Z M0 0 L24 -14 Q30 0 24 14 Z" fill="#FF6B9A" ${o('#D9467A')}/><circle r="7" fill="#FF8FB1" ${o('#D9467A')}/></g>`;
    case 'crown': return `<path d="M66 72 L60 30 L82 48 L100 22 L118 48 L140 30 L134 72 Z" fill="#FFD34D" ${o('#D89B00')}/><circle cx="100" cy="56" r="6" fill="#FF5D8F"/><circle cx="79" cy="62" r="4" fill="#5BB8FF"/><circle cx="121" cy="62" r="4" fill="#4FD69C"/>`;
    case 'frog': return `<path d="M46 86 Q46 32 100 32 Q154 32 154 86 Z" fill="#7BD88F" ${o('#3FA35A')}/><circle cx="70" cy="34" r="15" fill="#7BD88F" ${o('#3FA35A')}/><circle cx="130" cy="34" r="15" fill="#7BD88F" ${o('#3FA35A')}/><circle cx="70" cy="33" r="8" fill="#fff"/><circle cx="130" cy="33" r="8" fill="#fff"/><circle cx="71" cy="34" r="4.5" fill="${INK}"/><circle cx="131" cy="34" r="4.5" fill="${INK}"/><path d="M84 58 Q100 68 116 58" stroke="#3FA35A" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="62" cy="62" rx="6" ry="4" fill="#FF9DB5" opacity=".7"/><ellipse cx="138" cy="62" rx="6" ry="4" fill="#FF9DB5" opacity=".7"/>`;
    case 'party': return `<path d="M100 4 L128 66 L72 66 Z" fill="#8FB3FF" ${o('#5577DD')}/><path d="M92 22 L110 24 M84 40 L118 44 M77 56 L124 60" stroke="#FFD34D" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="6" r="8" fill="#FF6B9A"/>`;
    case 'sprout': return `<path d="M100 66 Q98 50 100 36" stroke="#3FA35A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M100 42 Q84 22 70 34 Q84 48 100 42 Z M100 40 Q114 18 130 28 Q118 46 100 40 Z" fill="#7BD88F" ${o('#3FA35A')}/>`;
    case 'beanie': return `<path d="M44 86 Q44 26 100 26 Q156 26 156 86 Z" fill="#B9A5FF"/><path d="M72 32 V80 M100 26 V80 M128 32 V80" stroke="#9A82F5" stroke-width="5"/><rect x="40" y="72" width="120" height="18" rx="9" fill="#8A6FF0"/><circle cx="100" cy="24" r="12" fill="#FFD34D"/>`;
    case 'headphones': return `<path d="M40 118 Q40 40 100 40 Q160 40 160 118" stroke="${INK}" stroke-width="9" fill="none" stroke-linecap="round"/><rect x="26" y="100" width="22" height="36" rx="10" fill="#FF6B9A"/><rect x="152" y="100" width="22" height="36" rx="10" fill="#FF6B9A"/>`;
    case 'flower': return `<g transform="translate(138 66)">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(12 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(12 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="10" fill="#FF9DB5"/>`).join('')}<circle r="8" fill="#FFD34D"/></g>`;
    case 'chef': return `<path d="M62 80 L62 58 Q44 54 50 36 Q57 20 74 27 Q80 10 100 14 Q120 10 126 27 Q143 20 150 36 Q156 54 138 58 L138 80 Z" fill="#fff" stroke="#DCD6F2" stroke-width="3"/><rect x="62" y="66" width="76" height="14" fill="#EFEBFB"/>`;
    case 'halo': return `<ellipse cx="100" cy="34" rx="36" ry="10" fill="none" stroke="#FFD34D" stroke-width="7"/>`;
    case 'cap': return `<path d="M50 80 Q52 30 100 30 Q148 30 150 80 Z" fill="#FF7A8A"/><path d="M100 74 L180 76 Q184 86 170 88 L100 84 Z" fill="#E0536A"/><circle cx="100" cy="32" r="5" fill="#E0536A"/>`;
    case 'catears': return `<path d="M50 84 Q100 40 150 84" stroke="#FF8FB1" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M58 72 L58 34 L88 56 Z M142 72 L142 34 L112 56 Z" fill="#FFB3C7" ${o('#E0688F')}/><path d="M64 64 L64 46 L78 56 Z M136 64 L136 46 L122 56 Z" fill="#FFE4EC"/>`;
    case 'strawberry': return `<path d="M48 84 Q48 30 100 28 Q152 30 152 84 Z" fill="#FF5D73" ${o('#D93A52')}/>${[[70, 58], [92, 46], [116, 48], [134, 64], [82, 74], [108, 68], [124, 80], [64, 78]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="3.6" fill="#FFE38A"/>`).join('')}<path d="M100 34 L82 20 L95 24 L100 8 L105 24 L118 20 Z" fill="#4FD69C" ${o('#2F9E63')}/>`;
    case 'tiara': return `<path d="M62 76 Q100 62 138 76 L134 56 L120 66 L112 44 L100 62 L88 44 L80 66 L66 56 Z" fill="#F1EEFF" stroke="#B9B3D6" stroke-width="2.5" stroke-linejoin="round"/><circle cx="100" cy="60" r="6" fill="#FF6B9A"/><circle cx="80" cy="66" r="3.5" fill="#7CC4FF"/><circle cx="120" cy="66" r="3.5" fill="#7CC4FF"/>`;
    case 'mushroom': return `<path d="M38 82 Q42 20 100 20 Q158 20 162 82 Q100 70 38 82 Z" fill="#FF6B6B" ${o('#D94848')}/><circle cx="74" cy="46" r="9" fill="#fff"/><circle cx="112" cy="36" r="7" fill="#fff"/><circle cx="136" cy="60" r="8" fill="#fff"/><circle cx="96" cy="62" r="5" fill="#fff"/><circle cx="56" cy="68" r="4" fill="#fff"/>`;
    case 'ngob': return `<path d="M24 82 L100 30 L176 82 Q100 92 24 82 Z" fill="#E9C98A" stroke="#A9803F" stroke-width="2.4" stroke-linejoin="round"/><path d="M50 64 L150 64 M38 74 L162 74 M68 50 L132 50 M100 30 V88 M70 52 L56 84 M130 52 L144 84" stroke="#C49A55" stroke-width="1.6"/><path d="M60 84 Q100 96 140 84" stroke="#8A5A2B" stroke-width="3" fill="none"/>`;
    case 'beret': return `<ellipse cx="96" cy="58" rx="46" ry="16" fill="#3F7A4A" stroke="#2A5532" stroke-width="2.2" transform="rotate(-8 96 58)"/><path d="M60 70 Q100 80 140 66" stroke="#2A5532" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="76" cy="62" r="6.5" fill="#F2B705" stroke="#B88300" stroke-width="1.6"/><path d="M76 58 v8 M72 62 h8" stroke="#B88300" stroke-width="1.6"/>`;
    case 'witch': return `<path d="M58 72 Q86 50 96 18 Q104 4 128 10 Q112 16 112 30 Q114 52 142 72 Z" fill="#45308A" stroke="#2A1E5C" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="100" cy="74" rx="60" ry="11" fill="#5B3FB0" stroke="#2A1E5C" stroke-width="2.2"/><path d="M64 66 Q100 58 136 66 L136 72 Q100 64 64 72 Z" fill="#FF8A3D"/><rect x="93" y="60" width="14" height="11" rx="2" fill="none" stroke="#F2B705" stroke-width="2.6"/>${star(118, 36, 4, '#FFD34D')}`;
    case 'santa': return `<path d="M52 78 C58 38 94 22 128 30 C152 36 164 54 166 70 L150 80 Z" fill="#E8344E" stroke="#B01E36" stroke-width="2" stroke-linejoin="round"/><circle cx="166" cy="72" r="10" fill="#fff" stroke="#E6E0F2" stroke-width="2"/><rect x="44" y="68" width="112" height="18" rx="9" fill="#fff" stroke="#E6E0F2" stroke-width="2"/>`;
    case 'chada': return `<path d="M100 4 L106 26 L94 26 Z" fill="#F2B705" stroke="#B88300" stroke-width="1.6" stroke-linejoin="round"/><path d="M90 26 H110 L116 44 H84 Z" fill="#F2B705" stroke="#B88300" stroke-width="1.6" stroke-linejoin="round"/><path d="M80 44 H120 L128 62 H72 Z" fill="#F2B705" stroke="#B88300" stroke-width="1.6" stroke-linejoin="round"/><rect x="64" y="62" width="72" height="14" rx="5" fill="#F2B705" stroke="#B88300" stroke-width="1.6"/><circle cx="100" cy="69" r="4" fill="#E8344E"/><circle cx="82" cy="69" r="2.6" fill="#2EB872"/><circle cx="118" cy="69" r="2.6" fill="#2EB872"/><circle cx="100" cy="53" r="2.6" fill="#E8344E"/><circle cx="100" cy="35" r="2.2" fill="#E8344E"/><path d="M64 70 Q46 64 46 84 Q56 78 64 80 Z M136 70 Q154 64 154 84 Q144 78 136 80 Z" fill="#F2B705" stroke="#B88300" stroke-width="1.6" stroke-linejoin="round"/>`;
    case 'thai_bun': return `<circle cx="100" cy="46" r="19" fill="#3A2A3A"/><path d="M78 60 Q100 52 122 60" stroke="#3A2A3A" stroke-width="8" fill="none" stroke-linecap="round"/>${[[84, 42], [88, 32], [96, 27], [104, 27], [112, 32], [116, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#fff" stroke="#E6E0F2" stroke-width="1"/>`).join('')}<path d="M118 36 L140 22" stroke="#F2B705" stroke-width="3.5" stroke-linecap="round"/><circle cx="141" cy="21" r="4" fill="#F2B705"/><g transform="translate(130 62)">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(8 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(8 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="6.5" fill="#FF6B9A"/>`).join('')}<circle r="5" fill="#FFD34D"/></g>`;
    case 'flowercrown': return `<path d="M52 74 Q100 54 148 74" stroke="#4FB477" stroke-width="5" fill="none" stroke-linecap="round"/>${[[56, 72, '#FF8FB1'], [76, 64, '#FFE38A'], [100, 60, '#7CC4FF'], [124, 64, '#FF8FB1'], [144, 72, '#C9A6FF']].map(([x, y, c]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(6 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(6 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="5" fill="${c}"/>`).join('')}<circle r="3.6" fill="#fff"/></g>`).join('')}`;
    case 'reindeer': return `<g stroke="#8A5A2B" stroke-width="6" stroke-linecap="round" fill="none"><path d="M70 68 L58 34 M62 44 L44 36 M60 38 L64 22"/><path d="M130 68 L142 34 M138 44 L156 36 M140 38 L136 22"/></g><path d="M50 86 Q100 46 150 86" stroke="#B9844F" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    case 'mandarin': return `<path d="M60 76 Q62 40 100 40 Q138 40 140 76 Z" fill="#D7263D" stroke="#9E1428" stroke-width="2" stroke-linejoin="round"/><rect x="56" y="68" width="88" height="12" rx="6" fill="#F2B705" stroke="#B88300" stroke-width="1.6"/><circle cx="100" cy="38" r="7" fill="#F2B705" stroke="#B88300" stroke-width="1.6"/><path d="M80 52 Q100 46 120 52" stroke="#F2B705" stroke-width="2.5" fill="none"/>`;
    case 'pumpkin': return `<path d="M100 30 Q104 18 114 16" stroke="#3FA35A" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="78" cy="56" rx="22" ry="24" fill="#FF8A3D" stroke="#D9661C" stroke-width="2"/><ellipse cx="122" cy="56" rx="22" ry="24" fill="#FF8A3D" stroke="#D9661C" stroke-width="2"/><ellipse cx="100" cy="54" rx="22" ry="26" fill="#FFA24D" stroke="#D9661C" stroke-width="2"/><path d="M90 52 l5 -7 l5 7 Z M100 52 l5 -7 l5 7 Z" fill="#5A2E0E"/><path d="M88 62 Q100 70 112 62" stroke="#5A2E0E" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    case 'gradcap': return `<path d="M100 72 L64 60 V76 Q100 90 136 76 V60 Z" fill="#2B2540"/><path d="M34 52 L100 30 L166 52 L100 74 Z" fill="#3A3354" stroke="#15111F" stroke-width="2" stroke-linejoin="round"/><circle cx="100" cy="52" r="4" fill="#F2B705"/><path d="M100 52 L148 62 L148 86" stroke="#F2B705" stroke-width="3" fill="none"/><rect x="143" y="84" width="10" height="14" rx="3" fill="#F2B705"/>`;
    case 'wizard': return `<path d="M100 2 L142 74 L58 74 Z" fill="#6B5BD6"/><ellipse cx="100" cy="74" rx="58" ry="11" fill="#5243B8"/>${star(104, 44, 9, '#FFD34D')}<circle cx="88" cy="28" r="2.5" fill="#FFD34D"/>`;
    default: return '';
  }
}

function accBelow(t) {
  switch (t) {
    case 'khom': return `<g transform="translate(168 112)"><path d="M-14 -22 Q0 -30 14 -22 L12 12 Q0 16 -12 12 Z" fill="#FFF3D6" stroke="#D9A05B" stroke-width="2" stroke-linejoin="round"/><path d="M-6 -26 V12 M6 -26 V12" stroke="#E8C48A" stroke-width="1.4"/><ellipse cx="0" cy="8" rx="7" ry="5" fill="#FFB020" opacity=".85"/><ellipse cx="0" cy="6" rx="3" ry="4" fill="#FFF1A8"/><circle cx="-20" cy="-30" r="2" fill="#FFE38A"/><circle cx="18" cy="-36" r="1.6" fill="#FFE38A"/></g><path d="M156 152 L162 126" stroke="#D9A05B" stroke-width="1.6"/>`;
    case 'umbrella': return `<path d="M150 160 L168 74" stroke="#8A5A2B" stroke-width="3.5" stroke-linecap="round"/><g transform="translate(168 74) rotate(10)"><path d="M-34 6 Q0 -34 34 6 Q26 2 17 6 Q8 2 0 6 Q-8 2 -17 6 Q-26 2 -34 6 Z" fill="#FF8A3D" stroke="#C2410C" stroke-width="2" stroke-linejoin="round"/><path d="M0 -14 V6 M-17 -8 L-17 6 M17 -8 L17 6" stroke="#C2410C" stroke-width="1.4"/>${flower5(0, -6, 4, '#FFE38A', '#E8344E')}</g>`;
    case 'bells': return `<path d="M150 104 Q164 96 178 106" stroke="#E8344E" stroke-width="4" fill="none" stroke-linecap="round"/>${[[154, 120], [174, 122]].map(([x, y]) => `<path d="M${x - 9} ${y + 6} Q${x - 9} ${y - 12} ${x} ${y - 12} Q${x + 9} ${y - 12} ${x + 9} ${y + 6} Z" fill="#F2B705" stroke="#B88300" stroke-width="2" stroke-linejoin="round"/><circle cx="${x}" cy="${y + 8}" r="3" fill="#B88300"/>`).join('')}<path d="M150 104 l-6 -6 l6 -2 Z M178 106 l6 -6 l-6 -2 Z" fill="#3FA35A"/>`;
    case 'sparkler': return `<path d="M150 160 L172 104" stroke="#8A93A8" stroke-width="3" stroke-linecap="round"/><g transform="translate(174 98)"><circle r="6" fill="#FFF3B0"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M${(8 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(8 * Math.sin(a * Math.PI / 180)).toFixed(1)} L${(17 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(17 * Math.sin(a * Math.PI / 180)).toFixed(1)}" stroke="${a % 90 ? '#FF8A3D' : '#FFD34D'}" stroke-width="2.4" stroke-linecap="round"/>`).join('')}</g>`;
    case 'oranges': return `<g transform="translate(164 156)">${[[-9, 0], [9, 2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="#FF9F1C" stroke="#D97706" stroke-width="2"/><circle cx="${x - 3}" cy="${y - 4}" r="2.4" fill="#FFD38A"/><path d="M${x} ${y - 11} q4 -6 9 -4 q-3 5 -9 4 Z" fill="#3FA35A"/>`).join('')}</g>`;
    case 'fan': return `<g transform="translate(160 142) rotate(-20)"><path d="M0 0 L-26 -30 Q0 -44 26 -30 Z" fill="#E8344E" stroke="#9E1428" stroke-width="2" stroke-linejoin="round"/>${[-18, -9, 0, 9, 18].map((x) => `<path d="M0 0 L${x} -36" stroke="#F2B705" stroke-width="1.4"/>`).join('')}${flower5(0, -28, 4, '#F2B705', '#FFF3B0')}<circle r="3" fill="#F2B705"/></g>`;
    case 'broom': return `<path d="M146 168 L176 92" stroke="#8A5A2B" stroke-width="4" stroke-linecap="round"/><path d="M140 168 L132 192 Q146 198 160 192 L152 166 Z" fill="#E9C98A" stroke="#A9803F" stroke-width="2" stroke-linejoin="round"/><path d="M140 170 Q146 174 152 168" stroke="#8A5A2B" stroke-width="3" fill="none"/><path d="M140 178 L138 192 M146 178 L146 194 M152 178 L154 192" stroke="#A9803F" stroke-width="1.4"/>`;
    case 'pompom': return [[38, 160, '#FF6B9A'], [164, 158, '#FFD34D']].map(([x, y, c]) => `<g transform="translate(${x} ${y})">${[0, 40, 80, 120, 160, 200, 240, 280, 320].map((a) => `<path d="M0 0 L${(16 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(16 * Math.sin(a * Math.PI / 180)).toFixed(1)}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`).join('')}<circle r="7" fill="${c}"/></g>`).join('');
    case 'watergun': return `<g transform="translate(160 150) rotate(-12)"><rect x="-22" y="-8" width="40" height="16" rx="8" fill="#FF6B9A" stroke="${INK}" stroke-width="2.2"/><rect x="16" y="-4" width="12" height="7" rx="3" fill="#FFD34D" stroke="${INK}" stroke-width="2"/><circle cx="-8" cy="-14" r="9" fill="#7CC4FF" stroke="${INK}" stroke-width="2.2"/><path d="M-14 6 L-18 22 L-6 22 L-4 8" fill="#B49CFF" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="36" cy="-6" r="3" fill="#7CC4FF"/><circle cx="43" cy="-12" r="2.2" fill="#7CC4FF"/><circle cx="40" cy="2" r="2" fill="#7CC4FF"/></g>`;
    case 'bowl': return `<g transform="translate(164 152)"><path d="M-22 -6 H22 Q20 16 0 18 Q-20 16 -22 -6 Z" fill="#D9DEE8" stroke="#8A93A8" stroke-width="2.2" stroke-linejoin="round"/><path d="M-16 4 Q0 12 16 4" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/><ellipse cx="0" cy="-6" rx="22" ry="5" fill="#7CC4FF" stroke="#8A93A8" stroke-width="2"/><circle cx="-7" cy="-7" r="2.6" fill="#FF8FB1"/><circle cx="6" cy="-6" r="2.2" fill="#FFE38A"/></g>`;
    case 'krathong': return `<g transform="translate(160 164)"><ellipse cx="0" cy="8" rx="26" ry="9" fill="#4FB477" stroke="#2F8A55" stroke-width="2"/><path d="M-20 4 L-14 -10 L-8 4 M-8 4 L0 -14 L8 4 M8 4 L14 -10 L20 4" fill="#FFB3C7" stroke="#E0688F" stroke-width="1.8" stroke-linejoin="round"/><rect x="-2" y="-30" width="4" height="18" rx="2" fill="#FFF6E0" stroke="#D8C79A" stroke-width="1"/><path d="M0 -38 Q5 -32 0 -29 Q-5 -32 0 -38 Z" fill="#FFB020"/><path d="M8 -26 V-6 M11 -24 V-6" stroke="#B8732F" stroke-width="1.6"/></g>`;
    case 'gift': return `<g transform="translate(162 150) rotate(6)"><rect x="-17" y="-12" width="34" height="28" rx="4" fill="#4FB477" stroke="${INK}" stroke-width="2.2"/><rect x="-20" y="-18" width="40" height="9" rx="3" fill="#6FD195" stroke="${INK}" stroke-width="2.2"/><path d="M0 -18 V16" stroke="#E8344E" stroke-width="6"/><path d="M0 -18 Q-14 -32 -12 -20 Q-8 -16 0 -18 Q8 -16 12 -20 Q14 -32 0 -18 Z" fill="#E8344E" stroke="${INK}" stroke-width="1.8"/></g>`;
    case 'candycane': return `<g transform="translate(160 130) rotate(10)"><path d="M0 44 V0 Q0 -14 12 -14 Q24 -14 24 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M0 44 V0 Q0 -14 12 -14 Q24 -14 24 0" stroke="#E8344E" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="6 6"/></g>`;
    case 'angpao': return `<g transform="translate(164 148) rotate(10)"><rect x="-14" y="-20" width="28" height="38" rx="4" fill="#D7263D" stroke="#9E1428" stroke-width="2.2"/><path d="M-14 -12 L0 -2 L14 -12" stroke="#9E1428" stroke-width="2" fill="none"/><circle cx="0" cy="6" r="7" fill="#F2B705" stroke="#B88300" stroke-width="1.6"/><rect x="-2.5" y="3.5" width="5" height="5" fill="#D7263D"/></g>`;
    case 'lantern': return `<path d="M150 156 L170 100" stroke="#8A5A2B" stroke-width="3.5" stroke-linecap="round"/><path d="M170 100 V108" stroke="#F2B705" stroke-width="2"/><g transform="translate(170 124)"><ellipse rx="17" ry="15" fill="#E8344E" stroke="#9E1428" stroke-width="2"/><path d="M-6 -14 Q-10 0 -6 14 M6 -14 Q10 0 6 14" stroke="#9E1428" stroke-width="1.6" fill="none"/><rect x="-8" y="-18" width="16" height="5" rx="2" fill="#F2B705"/><rect x="-8" y="13" width="16" height="5" rx="2" fill="#F2B705"/><path d="M0 18 V30" stroke="#F2B705" stroke-width="2.5"/></g>`;
    case 'pail': return `<g transform="translate(162 156)"><path d="M-16 -16 Q0 -34 16 -16" stroke="${INK}" stroke-width="2.5" fill="none"/><path d="M-20 -14 H20 L16 16 Q0 22 -16 16 Z" fill="#FF8A3D" stroke="#D9661C" stroke-width="2.2" stroke-linejoin="round"/><path d="M-10 -4 l4 -5 l4 5 Z M2 -4 l4 -5 l4 5 Z" fill="#5A2E0E"/><path d="M-9 6 Q0 12 9 6" stroke="#5A2E0E" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="-8" cy="-18" r="4" fill="#FF6B9A"/><circle cx="6" cy="-19" r="4" fill="#7CC4FF"/></g>`;
    case 'rose': return `<path d="M152 160 Q160 130 166 108" stroke="#3FA35A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M158 136 Q146 128 150 120 Q160 124 158 136 Z" fill="#4FB477"/><circle cx="167" cy="102" r="12" fill="#E8344E" stroke="#9E1428" stroke-width="2"/><path d="M161 100 Q167 94 173 100 Q167 108 161 100" stroke="#9E1428" stroke-width="1.8" fill="none"/>`;
    case 'diploma': return `<g transform="translate(160 150) rotate(-30)"><rect x="-26" y="-7" width="52" height="14" rx="7" fill="#FFF6E0" stroke="#D8C79A" stroke-width="2"/><ellipse cx="26" cy="0" rx="3" ry="7" fill="#F4E7C4"/><rect x="-4" y="-8" width="8" height="16" fill="#E8344E"/><path d="M0 8 L-6 20 M0 8 L6 20" stroke="#E8344E" stroke-width="3" stroke-linecap="round"/></g>`;
    case 'flag': return `<path d="M152 162 L160 84" stroke="#8A5A2B" stroke-width="3.5" stroke-linecap="round"/><g transform="translate(160 86) rotate(6)"><rect width="38" height="26" rx="2" fill="#fff" stroke="${INK}" stroke-width="1.6"/><rect y="0" width="38" height="4.3" fill="#E8344E"/><rect y="21.7" width="38" height="4.3" fill="#E8344E"/><rect y="8.7" width="38" height="8.6" fill="#2D3A8C"/></g>`;
    case 'balloon': return `<path d="M160 148 Q170 110 168 72" stroke="#9A8FC0" stroke-width="2" fill="none"/><ellipse cx="168" cy="50" rx="18" ry="22" fill="#FF6B9A"/><path d="M164 72 L172 72 L168 66 Z" fill="#FF6B9A"/><ellipse cx="161" cy="42" rx="5" ry="8" fill="#fff" opacity=".5"/>`;
    case 'bowtie': return `<path d="M100 170 L80 160 L80 180 Z M100 170 L120 160 L120 180 Z" fill="#FF6B9A"/><circle cx="100" cy="170" r="6" fill="#D9467A"/>`;
    case 'scarf': return `<path d="M48 154 Q100 176 152 154 L154 168 Q100 192 46 168 Z" fill="#5BB8FF"/><rect x="120" y="166" width="15" height="24" rx="5" fill="#3A96E0"/>`;
    case 'medal': return `<path d="M88 152 L96 170 M112 152 L104 170" stroke="#5BB8FF" stroke-width="7"/><circle cx="100" cy="174" r="11" fill="#FFD34D" stroke="#D89B00" stroke-width="3"/>${star(100, 174, 5, '#fff')}`;
    case 'heart': return heart(134, 160, 1.6, '#FF4D7A', '#fff', 3);
    case 'boba': return `<g transform="translate(164 132) rotate(10)"><path d="M6 -22 L14 -44" stroke="#FF6B9A" stroke-width="5" stroke-linecap="round"/><path d="M-14 -16 L14 -16 L10 24 L-10 24 Z" fill="#F6E6D6" stroke="#B98B66" stroke-width="2.5" stroke-linejoin="round"/><rect x="-16" y="-21" width="32" height="7" rx="3.5" fill="#FF9DB5"/>${[[-5, 16], [3, 18], [-1, 10], [6, 9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#5B3A29"/>`).join('')}</g>`;
    case 'wand': return `<path d="M150 154 L172 100" stroke="#B98B66" stroke-width="5" stroke-linecap="round"/>${star(174, 92, 14, '#FFD34D', '#E0A800', 2.5)}<circle cx="190" cy="78" r="2.5" fill="#FFD34D"/><circle cx="160" cy="76" r="2" fill="#FFD34D"/>`;
    case 'lei': return [[54, 152, '#FF9DB5'], [70, 162, '#FFD34D'], [86, 168, '#7CC4FF'], [100, 170, '#FF9DB5'], [114, 168, '#C9A6FF'], [130, 162, '#7BD88F'], [146, 152, '#FFD34D']].map(([x, y, col]) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((d) => `<circle cx="${(5 * Math.cos(d * Math.PI / 180)).toFixed(1)}" cy="${(5 * Math.sin(d * Math.PI / 180)).toFixed(1)}" r="4.4" fill="${col}"/>`).join('')}<circle r="3" fill="#fff"/></g>`).join('');
    default: return '';
  }
}
function accFace(t) {
  switch (t) {
    case 'glasses': return `<circle cx="76" cy="112" r="16" fill="#fff" fill-opacity=".2" stroke="${INK}" stroke-width="4"/><circle cx="124" cy="112" r="16" fill="#fff" fill-opacity=".2" stroke="${INK}" stroke-width="4"/><path d="M92 110 Q100 105 108 110" stroke="${INK}" stroke-width="4" fill="none"/>`;
    case 'bandaid': return `<g transform="rotate(-30 138 132)"><rect x="124" y="126" width="28" height="11" rx="5" fill="#F5C9A0" stroke="#D9A070" stroke-width="1.5"/><circle cx="135" cy="131.5" r="1.2" fill="#D9A070"/><circle cx="141" cy="131.5" r="1.2" fill="#D9A070"/></g>`;
    case 'mustache': return `<path d="M100 127 Q88 117 78 126 Q84 136 100 130 Q116 136 122 126 Q112 117 100 127 Z" fill="${INK}"/>`;
    default: return '';
  }
}

// พื้นหลังสี่เหลี่ยมเลิกใช้แล้ว (ไม่ได้แสดงในเกม) — ส่ง { bg: true } เท่านั้นถึงจะวาด
/* ข้อมูลตัวละครมาจากเครื่องนักเรียน → รับเฉพาะค่าที่ปลอดภัย (สี #hex / ชื่อแบบ a-z0-9_) กันการแอบฝังโค้ดลงจอครู */
const AV_DEF = { shape: 'round', body: '#B9B8FF', eyes: 'dot', mouth: 'smile', hat: 'none', acc: 'none', pat: 'none', outfit: 'none', deco: 'none', bg: '#ECE4FF' };
const HEX = /^#[0-9a-fA-F]{3,8}$/, TOKEN = /^[a-zA-Z0-9_]{1,24}$/;
export function cleanAvatar(a) {
  const v = { ...AV_DEF };
  if (!a || typeof a !== 'object') return v;
  for (const k of ['shape', 'eyes', 'mouth', 'hat', 'acc', 'pat', 'outfit', 'deco']) if (typeof a[k] === 'string' && TOKEN.test(a[k])) v[k] = a[k];
  if (typeof a.body === 'string' && HEX.test(a.body)) v.body = a.body;
  if (typeof a.iris === 'string' && HEX.test(a.iris)) v.iris = a.iris;
  if (typeof a.bg === 'string' && (HEX.test(a.bg) || /^gr:[a-zA-Z0-9_]{1,24}$/.test(a.bg))) v.bg = a.bg;
  return v;
}
export function renderAvatar(a = {}, { bg = false } = {}) {
  const v = cleanAvatar(a);
  const id = (++UID).toString(36), g = String(v.bg).startsWith('gr:') && GRAD[v.bg.slice(3)];
  if (!(v.shape in TOP)) v.shape = 'round';
  const dy = TOP[v.shape] - 62;
  const cheeks = v.eyes === 'shades' ? '' : `<ellipse cx="58" cy="132" rx="11" ry="6.5" fill="#FF7FA3" opacity=".45"/><ellipse cx="142" cy="132" rx="11" ry="6.5" fill="#FF7FA3" opacity=".45"/>`;
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="av">` +
    (bg ? (g ? `<defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient></defs>` : '') +
      `<rect width="200" height="200" rx="48" fill="${g ? `url(#g${id})` : v.bg}"/><circle cx="40" cy="36" r="5" fill="#fff" opacity=".35"/><circle cx="168" cy="164" r="7" fill="#fff" opacity=".25"/>` +
      (v.bg === 'gr:night' ? star(160, 40, 6, '#FFE38A') + star(34, 150, 4, '#FFE38A') + `<circle cx="150" cy="70" r="2" fill="#fff"/><circle cx="56" cy="60" r="1.6" fill="#fff"/>` : '') : '') +
    `<ellipse cx="100" cy="190" rx="54" ry="7" fill="#1E1440" opacity=".14"/>` +
    `<g>` + body(v.shape, v.body, v.pat, id, v.outfit) + accBelow(v.acc) + cheeks + (v.deco === 'powder' ? decoration('powder') : '') + eyes(v.eyes, v.iris, id, v.body) + mouth(v.mouth) + accFace(v.acc) +
    `<g transform="translate(0 ${dy})">${hat(v.hat)}</g>` + (v.deco !== 'powder' ? decoration(v.deco) : '') + `</g></svg>`;
}

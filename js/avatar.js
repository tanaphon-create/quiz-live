// ตัวละครการ์ตูน 2D แบนน่ารัก (สีเรียบ เส้นขอบนุ่ม ตาเม็ดถั่ว) ที่นักเรียนแต่งตัวได้ — วาดด้วย SVG เบาเครื่อง ไม่มีฟิลเตอร์แสงเงา
const INK = '#3A2E5C';

export const OPTS = {
  set: { label: '🎉 ชุดเทศกาล', items: ['school', 'thai_m', 'thai_f', 'nangram', 'songkran', 'loy', 'xmas', 'newyear', 'cny', 'halloween', 'valentine', 'grad', 'sport'] },
  shape: { label: 'ตัวละคร', items: ['round', 'cat', 'bear', 'bunny', 'panda', 'chick', 'penguin', 'fox', 'mouse', 'dino', 'sheep', 'ghost'] },
  body: { label: 'สีตัว', items: ['#FFB4C2', '#FFC89B', '#FFE38A', '#B8F0C8', '#A8E1FF', '#B9B8FF', '#E0B8FF', '#FFFFFF', '#D9C3A5', '#9EE6DF', '#FFD6E7', '#C9F2A6'] },
  outfit: { label: 'ชุด', items: ['none', 'school', 'thai_m', 'thai_f', 'pakama', 'overall', 'hoodie', 'songkran', 'santa', 'cny', 'cape', 'grad', 'sport', 'love'] },
  hat: { label: 'หมวก', items: ['none', 'bow', 'flower', 'thai_bun', 'chada', 'flowercrown', 'crown', 'tiara', 'party', 'santa', 'reindeer', 'mandarin', 'pumpkin', 'wizard', 'gradcap', 'beanie', 'cap', 'catears', 'frog', 'strawberry', 'headphones', 'chef', 'halo'] },
  acc: { label: 'ของถือ', items: ['none', 'lei', 'krathong', 'bowl', 'watergun', 'gift', 'candycane', 'balloon', 'angpao', 'lantern', 'pail', 'rose', 'heart', 'diploma', 'medal', 'flag', 'boba', 'wand', 'bowtie', 'scarf', 'glasses'] },
  eyes: { label: 'ตา', items: ['dot', 'sparkle', 'happy', 'wink', 'heart', 'star', 'sleepy'] },
  iris: { label: 'สีตา', items: ['#7A4B2A', '#3E7BD6', '#2E9E6B', '#8A5BD6', '#D9468A', '#2B3550'] },
  mouth: { label: 'ปาก', items: ['smile', 'cat', 'open', 'grin', 'tongue', 'o', 'kiss'] },
  pat: { label: 'ลาย', items: ['none', 'spots', 'hearts', 'stars', 'freckles', 'belly'] },
};
// ชุดสำเร็จรูป (แตะครั้งเดียวได้ทั้งชุด หมวก ของถือ)
export const SETS = {
  school: { label: 'นักเรียน', outfit: 'school', hat: 'none', acc: 'none' },
  thai_m: { label: 'ชุดไทยชาย', outfit: 'thai_m', hat: 'none', acc: 'none' },
  thai_f: { label: 'ชุดไทยหญิง', outfit: 'thai_f', hat: 'thai_bun', acc: 'none' },
  nangram: { label: 'นางรำ', outfit: 'thai_f', hat: 'chada', acc: 'none' },
  songkran: { label: 'สงกรานต์', outfit: 'songkran', hat: 'flowercrown', acc: 'watergun' },
  loy: { label: 'ลอยกระทง', outfit: 'thai_f', hat: 'flower', acc: 'krathong' },
  xmas: { label: 'คริสต์มาส', outfit: 'santa', hat: 'santa', acc: 'gift' },
  newyear: { label: 'ปีใหม่', outfit: 'love', hat: 'party', acc: 'balloon' },
  cny: { label: 'ตรุษจีน', outfit: 'cny', hat: 'mandarin', acc: 'angpao' },
  halloween: { label: 'ฮาโลวีน', outfit: 'cape', hat: 'pumpkin', acc: 'pail' },
  valentine: { label: 'วาเลนไทน์', outfit: 'love', hat: 'bow', acc: 'rose' },
  grad: { label: 'รับปริญญา', outfit: 'grad', hat: 'gradcap', acc: 'diploma' },
  sport: { label: 'กีฬาสี', outfit: 'sport', hat: 'cap', acc: 'medal' },
};
export const isSet = (a, k) => { const t = SETS[k]; return !!t && (a.outfit || 'none') === t.outfit && (a.hat || 'none') === t.hat && (a.acc || 'none') === t.acc; };

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function randomAvatar() {
  const base = {
    shape: pick(OPTS.shape.items), body: pick(OPTS.body.items),
    eyes: pick(['dot', 'dot', 'sparkle', 'sparkle', 'happy', 'wink', 'heart', 'star']), iris: pick(OPTS.iris.items),
    mouth: pick(['smile', 'smile', 'cat', 'open', 'grin', 'tongue']), pat: Math.random() < 0.7 ? 'none' : pick(OPTS.pat.items),
  };
  if (Math.random() < 0.35) { const t = SETS[pick(OPTS.set.items)]; return { ...base, outfit: t.outfit, hat: t.hat, acc: t.acc }; }
  return { ...base, outfit: Math.random() < 0.4 ? 'none' : pick(OPTS.outfit.items), hat: Math.random() < 0.35 ? 'none' : pick(OPTS.hat.items), acc: Math.random() < 0.5 ? 'none' : pick(OPTS.acc.items) };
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
  const lo = `stroke="${shade(limb, -0.32)}" stroke-width="3"`, fo = `stroke="${shade(feetC, -0.32)}" stroke-width="3"`;
  const arms = `<ellipse cx="44" cy="142" rx="11" ry="15" fill="${limb}" ${lo} transform="rotate(25 44 142)"/><ellipse cx="156" cy="142" rx="11" ry="15" fill="${limb}" ${lo} transform="rotate(-25 156 142)"/>`;
  const feet = `<ellipse cx="78" cy="181" rx="17" ry="10" fill="${feetC}" ${fo}/><ellipse cx="122" cy="181" rx="17" ry="10" fill="${feetC}" ${fo}/>`;
  const main = sil.replace(/\/>$/, ` fill="${fillB}" ${o}/>`);
  const edge = sil.replace(/\/>$/, ` fill="none" ${o}/>`);
  const clip = deco + pattern(pat, c, dk, lt) + (of ? of.clip : '');
  const T0 = TOP[shape];
  // ประกายแบน 2 ชิ้น (แบบสติกเกอร์) แทนแสงเงา 3 มิติ
  const parts = back + (shape !== 'ghost' ? feet + arms : '') + main + (clip ? `<g clip-path="url(#k${id})">${clip}</g>` + edge : '') + (of?.over || '') + front +
    `<ellipse cx="70" cy="${T0 + 22}" rx="12" ry="6.5" fill="#fff" opacity=".55" transform="rotate(-30 70 ${T0 + 22})"/><circle cx="86" cy="${T0 + 12}" r="3.2" fill="#fff" opacity=".55"/>`;
  const defs = `<defs><clipPath id="k${id}">${sil}</clipPath></defs>`;
  return defs + parts;
}

// ชุด: clip = วาดในรูปทรงตัว (ครึ่งล่างใต้ปาก) · over = ชิ้นที่ยื่นออกนอกตัว · sleeve = สีแขนเสื้อ
const NECK_V = 'M10 200 V150 Q56 140 80 147 L100 165 L120 147 Q144 140 190 150 V200 Z';
const NECK_R = 'M10 200 V150 Q56 141 100 153 Q144 141 190 150 V200 Z';
const flower5 = (x, y, r, c, mid = '#FFE38A') => [0, 72, 144, 216, 288].map((d) => `<circle cx="${(x + r * Math.cos(d * Math.PI / 180)).toFixed(1)}" cy="${(y + r * Math.sin(d * Math.PI / 180)).toFixed(1)}" r="${r * 0.85}" fill="${c}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${r * 0.7}" fill="${mid}"/>`;
function outfit(t) {
  const L = (d, f, st = INK, w = 2.5) => `<path d="${d}" fill="${f}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round"/>`;
  switch (t) {
    case 'school': return { sleeve: '#FFFFFF', clip: L(NECK_V, '#FFFFFF', '#B9B2D6') + `<path d="M94 164 L106 164 L109 188 L100 196 L91 188 Z" fill="#2F4A8A"/><path d="M95 158 L105 158 L106 165 L94 165 Z" fill="#22386E"/>` + L('M78 147 L100 165 L86 171 Z', '#FFFFFF', '#B9B2D6', 2) + L('M122 147 L100 165 L114 171 Z', '#FFFFFF', '#B9B2D6', 2) };
    case 'thai_m': return { sleeve: '#FFF6E0', clip: L(NECK_R, '#FFF6E0', '#D8C79A') + `<path d="M10 150 Q56 141 100 153 Q144 141 190 150" stroke="#E0A800" stroke-width="5" fill="none"/><path d="M100 154 V200" stroke="#D8C79A" stroke-width="2"/>` + [161, 170, 179, 188].map((y) => `<circle cx="100" cy="${y}" r="3" fill="#F2B705" stroke="#B88300" stroke-width="1.2"/>`).join('') };
    case 'thai_f': return { sleeve: null, clip: L(NECK_R, '#FFE6A8', '#D8B25A') + `<path d="M10 186 H190 V200 H10 Z" fill="#B05A8C"/><path d="M10 186 H190" stroke="#F2B705" stroke-width="3"/>` + `<path d="M30 148 Q62 138 84 152 Q118 174 190 176 V196 Q116 196 74 170 Q56 158 30 164 Z" fill="#E85A9A" stroke="#A3306A" stroke-width="2" stroke-linejoin="round"/><path d="M32 152 Q62 144 82 157 Q118 180 190 182" stroke="#F2B705" stroke-width="2.4" fill="none"/><path d="M34 160 Q60 154 76 166 Q116 190 190 191" stroke="#F2B705" stroke-width="2" fill="none"/>` + [[62, 152], [88, 165], [114, 176], [142, 183], [168, 186]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#FFE38A"/>`).join('') + '', over: `<circle cx="100" cy="153" r="3.5" fill="#F2B705" stroke="#B88300" stroke-width="1"/>` };
    case 'pakama': return { sleeve: null, clip: `<rect x="0" y="162" width="200" height="16" fill="#E2445C"/><g stroke="#fff" stroke-width="2.4" opacity=".85">${[10, 30, 50, 70, 90, 110, 130, 150, 170, 190].map((x) => `<path d="M${x} 162 V178"/>`).join('')}<path d="M0 170 H200"/></g><g stroke="#3E6CD6" stroke-width="2.4" opacity=".7">${[20, 60, 100, 140, 180].map((x) => `<path d="M${x} 162 V178"/>`).join('')}</g><path d="M0 162 H200 M0 178 H200" stroke="${INK}" stroke-width="2"/>`, over: `<path d="M142 170 L162 190 L152 194 Z M142 170 L168 178 L164 188 Z" fill="#E2445C" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` };
    case 'overall': return { sleeve: null, clip: `<path d="M50 200 V164 H150 V200 Z" fill="#5B8DEF" stroke="${INK}" stroke-width="2.5"/><rect x="80" y="166" width="40" height="18" rx="4" fill="#7BA4F5" stroke="#3B6AD0" stroke-width="2"/><path d="M60 164 L66 140 M140 164 L134 140" stroke="#5B8DEF" stroke-width="9" stroke-linecap="round"/><circle cx="62" cy="164" r="3.2" fill="#FFD34D"/><circle cx="138" cy="164" r="3.2" fill="#FFD34D"/>` };
    case 'hoodie': return { sleeve: '#C9B8FF', clip: L(NECK_R, '#C9B8FF', '#8D78E0') + `<path d="M86 156 L84 178 M114 156 L116 178" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="84" cy="180" r="3" fill="#fff"/><circle cx="116" cy="180" r="3" fill="#fff"/><path d="M76 186 H124 V200 H76 Z" fill="#B3A0F5" stroke="#8D78E0" stroke-width="2"/>` };
    case 'songkran': return { sleeve: '#4FC3F7', clip: L(NECK_V, '#4FC3F7', '#1E88C8') + flower5(60, 172, 5, '#FFFFFF') + flower5(140, 168, 5, '#FF8FB1') + flower5(122, 190, 4.5, '#FFE38A', '#FF8FB1') + flower5(78, 192, 4.5, '#FF8FB1') + flower5(160, 188, 4, '#FFFFFF') + L('M78 147 L100 165 L84 170 Z', '#29A3E0', '#1E88C8', 2) + L('M122 147 L100 165 L116 170 Z', '#29A3E0', '#1E88C8', 2) };
    case 'santa': return { sleeve: '#E8344E', clip: L(NECK_R, '#E8344E', '#B01E36') + `<rect x="0" y="170" width="200" height="8" fill="#2A2238"/><rect x="92" y="168" width="16" height="12" rx="2" fill="none" stroke="#F2B705" stroke-width="3"/><rect x="0" y="184" width="200" height="16" fill="#FFFFFF"/><path d="M100 153 V170" stroke="#fff" stroke-width="5"/>`, over: `<path d="M52 146 Q100 162 148 146" stroke="#FFFFFF" stroke-width="7" fill="none" stroke-linecap="round"/>` };
    case 'cny': return { sleeve: '#D7263D', clip: L(NECK_R, '#D7263D', '#9E1428') + `<path d="M100 153 Q114 162 124 176" stroke="#F2B705" stroke-width="3" fill="none"/><path d="M104 160 h8 M112 166 h8 M118 173 h8" stroke="#F2B705" stroke-width="3" stroke-linecap="round"/>` + flower5(66, 178, 5, '#F2B705', '#D7263D') + flower5(150, 186, 4, '#F2B705', '#D7263D'), over: `<path d="M78 147 Q100 156 122 147 L122 153 Q100 162 78 153 Z" fill="#F2B705" stroke="#B88300" stroke-width="1.5"/>` };
    case 'cape': return { sleeve: '#3B2A5C', clip: L(NECK_V, '#3B2A5C', '#1F1535') + `<path d="M100 168 V200" stroke="#1F1535" stroke-width="2"/><circle cx="100" cy="176" r="3" fill="#FF8A3D"/><circle cx="100" cy="188" r="3" fill="#FF8A3D"/>`, over: L('M58 150 L30 112 L80 146 Z', '#7E57C2', INK, 2.5) + L('M142 150 L170 112 L120 146 Z', '#7E57C2', INK, 2.5) };
    case 'grad': return { sleeve: '#2B2540', clip: L(NECK_V, '#2B2540', '#15111F') + `<path d="M80 147 L100 165 L92 200 M120 147 L100 165 L108 200" stroke="#F2B705" stroke-width="5" fill="none"/><path d="M92 165 L100 173 L108 165" stroke="#fff" stroke-width="3" fill="none"/>` };
    case 'sport': return { sleeve: '#FFC83D', clip: L(NECK_R, '#FFC83D', '#D99A00') + `<path d="M40 150 V200 M160 150 V200" stroke="#3E6CD6" stroke-width="8"/><text x="100" y="192" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="24" fill="#3E6CD6">1</text>`, over: `<path d="M62 146 Q100 160 138 146" stroke="#3E6CD6" stroke-width="5" fill="none" stroke-linecap="round"/>` };
    case 'love': return { sleeve: '#FF8FB1', clip: L(NECK_R, '#FF8FB1', '#D9467A') + heart(100, 178, 1.5, '#FF3D6E', '#fff', 2.5) + `<path d="M10 194 H190" stroke="#fff" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>` };
    default: return null;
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
export function renderAvatar(a = {}, { bg = false } = {}) {
  const v = { shape: 'round', body: '#B9B8FF', eyes: 'dot', mouth: 'smile', hat: 'none', acc: 'none', pat: 'none', outfit: 'none', bg: '#ECE4FF', ...a };
  const id = (++UID).toString(36), g = String(v.bg).startsWith('gr:') && GRAD[v.bg.slice(3)];
  if (!(v.shape in TOP)) v.shape = 'round';
  const dy = TOP[v.shape] - 62;
  const cheeks = v.eyes === 'shades' ? '' : `<ellipse cx="58" cy="132" rx="11" ry="6.5" fill="#FF7FA3" opacity=".45"/><ellipse cx="142" cy="132" rx="11" ry="6.5" fill="#FF7FA3" opacity=".45"/>`;
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="av">` +
    (bg ? (g ? `<defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient></defs>` : '') +
      `<rect width="200" height="200" rx="48" fill="${g ? `url(#g${id})` : v.bg}"/><circle cx="40" cy="36" r="5" fill="#fff" opacity=".35"/><circle cx="168" cy="164" r="7" fill="#fff" opacity=".25"/>` +
      (v.bg === 'gr:night' ? star(160, 40, 6, '#FFE38A') + star(34, 150, 4, '#FFE38A') + `<circle cx="150" cy="70" r="2" fill="#fff"/><circle cx="56" cy="60" r="1.6" fill="#fff"/>` : '') : '') +
    `<ellipse cx="100" cy="190" rx="54" ry="7" fill="#1E1440" opacity=".14"/>` +
    `<g>` + body(v.shape, v.body, v.pat, id, v.outfit) + accBelow(v.acc) + cheeks + eyes(v.eyes, v.iris, id, v.body) + mouth(v.mouth) + accFace(v.acc) +
    `<g transform="translate(0 ${dy})">${hat(v.hat)}</g></g></svg>`;
}

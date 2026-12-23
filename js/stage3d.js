// เวที 3 มิติของ Ghost Class: ผีน้อย + ของประจำเครื่องมือ ปั้นจากโค้ดทั้งหมด (Three.js)
// createStage(host, scenes) → { show, drag, settle, tap, fest, thumbs } · ใช้ไม่ได้ (ไม่มี WebGL/เน็ต) → โยน error ให้หน้าเว็บใช้ภาพนิ่งแทน
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export async function createStage(host, scenes, { lite = false } = {}) {
  await Promise.race([Promise.all([600, 700].map((w) => document.fonts.load(w + ' 60px "Noto Sans Thai"', 'คะแนน ABC'))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const phone = matchMedia('(max-width:900px),(max-height:520px)');
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 0.94;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 0.1, 60);
  scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.5;
  const sun = new T.DirectionalLight('#fff4e2', 2.3); sun.position.set(-3.5, 6, 5); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone.matches ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); scene.add(sun);
  const rim = new T.DirectionalLight('#ffffff', 2.2); rim.position.set(4, 3, -5); scene.add(rim);
  const glow = new T.PointLight('#ffffff', 10, 9); glow.position.set(2.6, -0.4, 3); scene.add(glow);

  const M = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.5, ...o });
  const gloss = (c, o) => M(c, { roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2, ...o });
  const gold = () => M('#ffc23a', { metalness: 1, roughness: 0.24, envMap: scene.environment, envMapIntensity: 1.35, emissive: '#7a4300', emissiveIntensity: 0.28 });
  const steel = () => M('#e6ecf0', { metalness: 0.85, roughness: 0.28, envMap: scene.environment, envMapIntensity: 1.2 });
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const group = (...c) => { const g = new T.Group(); g.add(...c); return g; };
  const cyl = (a, b, h, s = 64) => new T.CylinderGeometry(a, b, h, s);
  const lathe = (pts) => new T.LatheGeometry(new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))).getPoints(90), 96);
  const lathe2 = (pts) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)).reverse(), 128);
  const tube = (pts, r, seg = 90, tension = 0.5) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), false, 'catmullrom', tension), seg, r, 16);
  const rod = (a, b, r) => {                                     // ท่อนตรง
    const p = new T.Vector3(...a), q = new T.Vector3(...b), g = cyl(r, r, p.distanceTo(q), 24);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()));
    return g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  };
  function rbox(w, h, d, r, bend = 0) {                         // กล่องมุมมน ดัดโค้งได้
    const g = new T.BoxGeometry(w, h, d, 40, 12, 24), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), q = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      q.set(T.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), T.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), T.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
      v.sub(q); if (v.lengthSq() > 1e-12) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); }
      v.add(q); p.setXYZ(i, v.x, v.y, v.z + bend * v.x * v.x);
    }
    return g;
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const wood = (a, b) => canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = a; c.fillRect(0, 0, w, h); c.strokeStyle = b;
    for (let i = 0; i < 70; i++) { c.globalAlpha = 0.08 + (i * 37 % 10) / 40; c.lineWidth = 1 + (i * 13 % 4); c.beginPath(); const y = i * 7.5; c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x / 90 + i * 0.4) * 5); c.stroke(); }
  });
  function star(r, d) {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, k = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
    return new T.ExtrudeGeometry(s, { depth: d, bevelSize: d * 0.4, bevelThickness: d * 0.4, bevelSegments: 4 }).center();
  }

  const make = {
    trophy() {
      const a = gold(); a.side = T.DoubleSide;
      const cup = mesh(lathe([[0.86, 1.5], [0.9, 1.48], [0.85, 1.38], [0.83, 0.95], [0.72, 0.45], [0.42, 0.08], [0.16, -0.08], [0.1, -0.25], [0.17, -0.36], [0.1, -0.46], [0.14, -0.62], [0.42, -0.74], [0.5, -0.82]]), a);
      const inner = mesh(lathe([[0.85, 1.48], [0.79, 1.36], [0.77, 0.95], [0.66, 0.5], [0.36, 0.18], [0.001, 0.12]]), a);
      const h = (s) => mesh(tube([[s * 0.8, 1.22, 0], [s * 1.18, 1.32, 0], [s * 1.36, 1.0, 0], [s * 1.15, 0.6, 0], [s * 0.85, 0.42, 0], [s * 0.62, 0.36, 0]], 0.065), a);
      const st = mesh(star(0.3, 0.05), gloss('#fff3cf', { metalness: 0.1 }), 0, 0.93, 0.84); st.rotation.x = 0.06;
      const m = gloss('#26201a', { roughness: 0.2 });
      const plate = mesh(new T.PlaneGeometry(0.85, 0.24), new T.MeshStandardMaterial({ metalness: 0.7, roughness: 0.35, map: canvasTex(680, 192, (c, w, h2) => { c.fillStyle = '#e8b64a'; c.fillRect(0, 0, w, h2); c.fillStyle = '#2b1d04'; c.font = '600 92px "Noto Sans Thai", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('เก่งมาก', w / 2, h2 * 0.54); }) }), 0, -1.17, 0.606);
      const g = group(cup, inner, h(1), h(-1), st, mesh(rbox(1.2, 0.5, 1.2, 0.05), m, 0, -1.17, 0), mesh(rbox(1.42, 0.16, 1.42, 0.05), m, 0, -1.47, 0), mesh(rbox(1.05, 0.12, 1.05, 0.04), m, 0, -0.87, 0), plate); g.userData.ry = -0.35; return g;
    },
  };
  function pencil() {
    return group(mesh(cyl(0.09, 0.09, 1.1, 6), gloss('#ffb52e')), mesh(cyl(0.02, 0.09, 0.24, 6), M('#f1d3a0'), 0, 0.67, 0), mesh(cyl(0.001, 0.022, 0.06, 12), M('#222'), 0, 0.81, 0), mesh(cyl(0.092, 0.092, 0.12, 24), steel(), 0, -0.6, 0), mesh(cyl(0.085, 0.085, 0.14, 24), M('#f08a8a'), 0, -0.72, 0));
  }
  const plate = (pts, d, m, hole) => { const p = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))); if (hole) p.holes.push(hole); return mesh(new T.ExtrudeGeometry(p, { depth: d, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }).translate(0, 0, -d / 2), m); };
  const face = (w, h, z, draw) => { const m = mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ roughness: 0.6, transparent: true, map: canvasTex(512, Math.round(512 * h / w), draw) }), 0, 0, z); m.castShadow = false; return m; };
  const disc = (r, h, m, z = 0) => { const o = mesh(cyl(r, r, h, 80), m, 0, 0, z); o.rotation.x = Math.PI / 2; return o; };
  const at = (o, x, y, z = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.z = rz; return o; };
  const white = (o) => gloss('#fffdf6', o);
  const bits = {
    pencil: () => { const p = pencil(); p.scale.set(1.5, 1, 1.5); p.rotation.z = -0.6; return group(p); },
    bulb: () => group(mesh(lathe([[0.001, 0.95], [0.4, 0.86], [0.64, 0.5], [0.6, 0.12], [0.4, -0.2], [0.27, -0.46]]), gloss('#ffd84a', { emissive: '#ffb300', emissiveIntensity: 0.35 })), ...[-0.54, -0.68, -0.82].map((y) => mesh(new T.TorusGeometry(0.24, 0.075, 14, 48).rotateX(Math.PI / 2), steel(), 0, y, 0)), mesh(cyl(0.22, 0.22, 0.4), steel(), 0, -0.66, 0), mesh(new T.SphereGeometry(0.14, 24, 16), M('#333'), 0, -0.92, 0)),
    laptop: () => { const lid = group(mesh(rbox(1.9, 1.25, 0.08, 0.035), steel()), face(1.72, 1.06, 0.045, (c, w, h) => { c.fillStyle = '#1b3f8f'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd34d'; c.beginPath(); c.moveTo(w * 0.42, h * 0.3); c.lineTo(w * 0.62, h * 0.5); c.lineTo(w * 0.42, h * 0.7); c.fill(); })); lid.position.set(0, 0.35, -0.4); lid.rotation.x = -0.16; const b = mesh(rbox(2.05, 0.1, 1.2, 0.045), steel(), 0, -0.34, 0.2), k = mesh(rbox(1.7, 0.03, 0.6, 0.012), M('#2a3040'), 0, -0.28, 0.08); const g = group(lid, b, k); g.rotation.x = 0.22; return group(g); },
    lens: () => { const g = group(mesh(new T.TorusGeometry(0.6, 0.1, 20, 90), gold()), disc(0.56, 0.05, M('#bfe6ff', { roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.6 })), mesh(cyl(0.09, 0.09, 0.24), gold(), 0, -0.8, 0), mesh(cyl(0.12, 0.15, 0.75), gloss('#7a2412'), 0, -1.22, 0)); g.rotation.z = 0.7; return group(g); },
    clip: () => group(mesh(rbox(1.35, 1.75, 0.1, 0.045), gloss('#b9742f')), mesh(rbox(1.14, 1.46, 0.04, 0.015), white(), 0, -0.07, 0.07), mesh(rbox(0.62, 0.22, 0.16, 0.06), steel(), 0, 0.82, 0.08), at(face(1.08, 1.36, 0.096, (c, w, h) => { [0.2, 0.47, 0.74].forEach((y) => { c.fillStyle = '#23a35a'; c.beginPath(); c.arc(w * 0.17, h * y, w * 0.095, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 13; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(w * 0.125, h * y); c.lineTo(w * 0.16, h * y + 17); c.lineTo(w * 0.22, h * y - 17); c.stroke(); c.fillStyle = '#8b97a8'; c.fillRect(w * 0.36, h * y - 13, w * 0.52, 26); }); }), 0, -0.07, 0.096)),
    clock: () => { const r = gloss('#e0342b'), g = group(disc(0.82, 0.3, r), disc(0.68, 0.06, white(), 0.15), face(1.3, 1.3, 0.19, (c, w) => { c.translate(w / 2, w / 2); c.strokeStyle = '#22304a'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { c.lineWidth = i % 3 ? 9 : 18; c.beginPath(); c.moveTo(0, -w * 0.45); c.lineTo(0, -w * 0.38); c.stroke(); c.rotate(Math.PI / 6); } c.lineWidth = 24; c.beginPath(); c.moveTo(-w * 0.17, -w * 0.12); c.lineTo(0, 0); c.stroke(); c.lineWidth = 17; c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.17, -w * 0.27); c.stroke(); c.fillStyle = '#e0342b'; c.beginPath(); c.arc(0, 0, 21, 0, 7); c.fill(); })); [-1, 1].forEach((d) => { const b = mesh(new T.SphereGeometry(0.28, 32, 16, 0, 7, 0, Math.PI / 2), gold(), d * 0.5, 0.76, 0); b.rotation.z = -d * 0.6; g.add(b, mesh(rod([d * 0.45, -0.62, 0], [d * 0.66, -0.98, 0], 0.075), r)); }); return g; },
    chat: () => { const b = (w, h, c, x, y, z, d) => group(at(mesh(rbox(w, h, 0.2, 0.1), gloss(c)), x, y, z), at(plate([[0, 0], [0.34, 0], [d < 0 ? 0 : 0.34, -0.32]], 0.12, gloss(c)), x + d * 0.38 - 0.17, y - h / 2 + 0.03, z)); const g = group(b(1.35, 0.85, '#2f7df0', -0.22, 0.32, 0, -1), b(1.15, 0.72, '#ffc93d', 0.35, -0.38, 0.24, 1)); [-0.3, 0, 0.3].forEach((x) => g.add(mesh(new T.SphereGeometry(0.075, 20, 14), white(), 0.35 + x * 0.9, -0.38, 0.35), mesh(new T.SphereGeometry(0.075, 20, 14), white(), -0.22 + x, 0.42, 0.11))); return g; },
    chart: () => group(mesh(rbox(1.75, 0.12, 0.5, 0.05), gloss('#22304a'), 0, -0.78, 0), ...[['#2f7df0', 0.6], ['#23a35a', 0.95], ['#ffb52e', 1.4]].map(([c, h], i) => mesh(rbox(0.4, h, 0.36, 0.06), gloss(c), -0.54 + i * 0.54, -0.72 + h / 2, 0))),
    medal: () => { const g = group(...[-1, 1].map((d) => at(mesh(rbox(0.36, 1.05, 0.06, 0.02), gloss(d < 0 ? '#e0342b' : '#1a4fc4')), d * 0.24, 0.62, -0.06 + d * 0.03, -d * 0.36)), at(disc(0.62, 0.16, gold()), 0, -0.3), at(mesh(new T.TorusGeometry(0.6, 0.07, 16, 80), gold()), 0, -0.3, 0.05), at(mesh(star(0.38, 0.07), white()), 0, -0.3, 0.13)); return g; },
    star: () => group(mesh(star(0.95, 0.26), gloss('#ffc93d', { emissive: '#ff9d00', emissiveIntensity: 0.15 }))),
    cert: () => group(mesh(rbox(1.85, 1.35, 0.08, 0.03), gold()), at(face(1.68, 1.18, 0.05, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9952c'; c.lineWidth = 7; c.strokeRect(20, 20, w - 40, h - 40); c.fillStyle = '#5a2bb0'; c.fillRect(w * 0.26, h * 0.2, w * 0.48, 30); c.fillStyle = '#9aa3b2'; c.fillRect(w * 0.18, h * 0.42, w * 0.64, 15); c.fillRect(w * 0.26, h * 0.54, w * 0.48, 15); }), 0, 0, 0.05), at(disc(0.21, 0.07, gloss('#e0342b')), 0.5, -0.36, 0.08), at(mesh(star(0.12, 0.03), white()), 0.5, -0.36, 0.135)),
    camera: () => group(mesh(rbox(1.8, 1.1, 0.5, 0.12), gloss('#2b3345')), mesh(rbox(1.82, 0.3, 0.51, 0.05), steel(), 0, 0.3, 0), mesh(rbox(0.6, 0.24, 0.36, 0.07), gloss('#2b3345'), 0, 0.62, 0), disc(0.44, 0.34, steel(), 0.32), disc(0.36, 0.06, M('#0f1a33', { roughness: 0.1, clearcoat: 1 }), 0.49), at(disc(0.14, 0.03, M('#5fa8ff', { roughness: 0.1 })), 0.08, 0.08, 0.53), at(disc(0.09, 0.06, gloss('#e0342b')), 0.66, 0.31, 0.27)),
    shield: () => { const mk = (k) => { const p = new T.Shape(); p.moveTo(0, 1 * k); p.quadraticCurveTo(0.45 * k, 0.8 * k, 0.85 * k, 0.72 * k); p.bezierCurveTo(0.9 * k, -0.2 * k, 0.55 * k, -0.75 * k, 0, -1.05 * k); p.bezierCurveTo(-0.55 * k, -0.75 * k, -0.9 * k, -0.2 * k, -0.85 * k, 0.72 * k); p.quadraticCurveTo(-0.45 * k, 0.8 * k, 0, 1 * k); return new T.ExtrudeGeometry(p, { depth: 0.14, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 6, curveSegments: 24 }).translate(0, 0, -0.07); };
      return group(mesh(mk(1), gold()), mesh(mk(0.82), gloss('#1f6fe0'), 0, 0, 0.09), mesh(tube([[-0.34, 0.02, 0.29], [-0.09, -0.26, 0.29], [0.38, 0.32, 0.29]], 0.085, 60, 0.05), white())); },
    team: () => { const man = (x, z, k, c) => { const g = group(mesh(new T.SphereGeometry(0.34, 40, 28), gloss('#ffd9b0'), 0, 0.72, 0), mesh(lathe([[0.001, 0.36], [0.3, 0.3], [0.5, 0.02], [0.54, -0.5], [0.5, -0.6], [0.001, -0.62]]), gloss(c))); g.position.set(x, -0.62 * (1 - k), z); g.scale.setScalar(k); return g; }; return group(man(-0.72, -0.35, 0.86, '#2f7df0'), man(0.72, -0.35, 0.86, '#23a35a'), man(0, 0.2, 1, '#ffb52e')); },
    calendar: () => group(mesh(rbox(1.7, 1.6, 0.2, 0.06), white()), mesh(rbox(1.72, 0.44, 0.22, 0.06), gloss('#e0342b'), 0, 0.6, 0), ...[-0.45, 0.45].map((x) => mesh(new T.TorusGeometry(0.13, 0.04, 12, 36).rotateY(Math.PI / 2), steel(), x, 0.86, 0)), at(face(1.5, 1, 0.105, (c, w, h) => { for (let i = 0; i < 15; i++) { c.fillStyle = i === 7 ? '#ffb52e' : '#c9d3e4'; c.beginPath(); c.roundRect(w * (0.04 + i % 5 * 0.194), h * (0.06 + Math.floor(i / 5) * 0.31), w * 0.145, h * 0.24, 12); c.fill(); } }), 0, -0.22, 0.105)),
  };
  const shadowTex = canvasTex(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(0.45, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
  // จัดของให้กึ่งกลางและใหญ่เท่ากันทุกชิ้น ไม่ว่าโมเดลเดิมจะขนาดเท่าไร
  function unit(o, size, ry = 0) {
    o.rotation.y = ry; const b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), d = b.getSize(new T.Vector3()), k = size / Math.max(d.x, d.y);
    o.position.sub(c); const g = group(o); g.scale.setScalar(k); return group(g);
  }


  /* ───────── ของที่ผีน้อยถือ ───────── */
  Object.assign(bits, {
    trophy: () => make.trophy(),
    book: () => {   // สมุดคะแนน
      const g = group(mesh(rbox(1.5, 1.8, 0.24, 0.07), gloss('#7C5CFF')), mesh(rbox(1.36, 1.68, 0.2, 0.04), M('#fffaf0', { roughness: 0.9 }), 0.06, 0, 0.01), mesh(rbox(1.5, 1.8, 0.07, 0.035), gloss('#7C5CFF'), 0, 0, 0.12),
        at(face(1.1, 0.62, 0.16, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(0, 0, w, h, 40); c.fill(); c.fillStyle = '#3B2A8F'; c.font = '600 128px "Noto Sans Thai", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('คะแนน', w / 2, h * 0.54); }), 0.06, 0.34, 0.16), at(mesh(star(0.24, 0.05), gloss('#ffc93d')), 0.06, -0.4, 0.18));
      for (let i = 0; i < 6; i++) g.add(at(mesh(new T.TorusGeometry(0.09, 0.028, 10, 28), steel()), -0.74, 0.7 - i * 0.28, 0.02)); return g; },
    pad: () => {    // จอยเกม
      const b = gloss('#ff5c8a'), g = group(mesh(rbox(1.7, 0.86, 0.36, 0.17), b), ...[-1, 1].map((s) => { const e = mesh(new T.SphereGeometry(0.42, 36, 24), b, s * 0.72, -0.24, 0); e.scale.set(0.9, 1.15, 0.72); return e; }));
      g.add(mesh(rbox(0.46, 0.15, 0.12, 0.05), white(), -0.48, 0.08, 0.2), mesh(rbox(0.15, 0.46, 0.12, 0.05), white(), -0.48, 0.08, 0.2));
      [['#ffd34d', 0, 0.17], ['#4fd18b', 0.17, 0], ['#5fb0ff', 0, -0.17], ['#b98bff', -0.17, 0]].forEach(([c, x, y]) => g.add(mesh(new T.SphereGeometry(0.085, 20, 14), gloss(c), 0.5 + x, 0.08 + y, 0.18))); return g; },
    phone: () => group(mesh(rbox(1, 1.8, 0.14, 0.065), gloss('#2b2350')), at(face(0.88, 1.6, 0.075, (c, w, h) => { const cs = ['#ff5c8a', '#3b9bff', '#ffc531', '#1fbf8f']; c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2350'; c.font = '700 92px "Noto Sans Thai"'; c.textAlign = 'center'; c.fillText('PIN', w / 2, h * 0.2); cs.forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.roundRect(w * (0.08 + (i % 2) * 0.45), h * (0.32 + (i >> 1) * 0.31), w * 0.39, h * 0.27, 40); c.fill(); }); }), 0, 0, 0.075)),
    paper: () => {  // กระดาษคำตอบ + เครื่องหมายถูก
      const g = group(mesh(rbox(1.45, 1.85, 0.06, 0.025), white()), at(face(1.36, 1.74, 0.034, (c, w, h) => { c.fillStyle = '#111'; [[0.03, 0.02], [0.9, 0.02], [0.03, 0.93], [0.9, 0.93]].forEach(([x, y]) => c.fillRect(w * x, h * y, 36, 36)); c.fillStyle = '#b9b3d6'; c.fillRect(w * 0.18, h * 0.07, w * 0.5, 18); c.fillRect(w * 0.18, h * 0.12, w * 0.36, 18);
        for (let r = 0; r < 7; r++) for (let k = 0; k < 4; k++) { const on = k === (r * 3 + 1) % 4; c.beginPath(); c.arc(w * (0.26 + k * 0.17), h * (0.24 + r * 0.095), 21, 0, 7); c.lineWidth = 5; c.strokeStyle = '#8b83b5'; c.fillStyle = on ? '#2b2350' : '#fff'; c.fill(); c.stroke(); } }), 0, 0, 0.034));
      const ok = group(disc(0.4, 0.14, gloss('#23a35a')), mesh(tube([[-0.18, 0, 0.1], [-0.05, -0.14, 0.1], [0.2, 0.16, 0.1]], 0.05, 40, 0.05), white())); g.add(at(ok, 0.62, -0.72, 0.14)); return g; },
    abc: () => { const g = new T.Group(); [['A', '#ff5c8a', -0.62, 0.3], ['B', '#3b9bff', 0, 0], ['C', '#1fbf8f', 0.62, -0.3]].forEach(([t, c, x, r], i) => { const k = group(mesh(rbox(0.86, 1.2, 0.09, 0.04), gloss(c)), face(0.7, 0.98, 0.047, (x2, w, h) => { x2.fillStyle = '#fff'; x2.font = '700 420px "Noto Sans Thai"'; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(t, w / 2, h * 0.54); })); k.position.set(x, i === 1 ? 0.12 : 0, i * 0.12); k.rotation.z = r; g.add(k); }); return g; },
    wheel: () => { const g = group(at(mesh(new T.TorusGeometry(0.92, 0.09, 18, 90), gold()), 0, 0)), cs = ['#ff5c8a', '#ffc531', '#1fbf8f', '#3b9bff', '#a66bff', '#ff8a3d']; cs.forEach((c, i) => { const s = mesh(new T.CylinderGeometry(0.88, 0.88, 0.14, 24, 1, false, i * Math.PI / 3, Math.PI / 3), gloss(c)); s.rotation.x = Math.PI / 2; g.add(s); }); g.add(disc(0.2, 0.26, white()), at(mesh(new T.ConeGeometry(0.15, 0.36, 24), gloss('#2b2350')), 0, 1.02, 0.1, Math.PI)); return g; },
    bell: () => group(mesh(lathe([[0.001, 0.62], [0.34, 0.5], [0.52, 0.1], [0.62, -0.4], [0.86, -0.62], [0.88, -0.7], [0.001, -0.7]]), gold()), mesh(new T.SphereGeometry(0.16, 24, 16), gold(), 0, 0.72, 0), mesh(new T.SphereGeometry(0.2, 24, 16), gloss('#7a3512'), 0, -0.78, 0)),
    gift: () => group(mesh(rbox(1.2, 1, 1.1, 0.06), gloss('#23a35a'), 0, -0.1, 0), mesh(rbox(1.32, 0.26, 1.2, 0.06), gloss('#1c8a4b'), 0, 0.46, 0), mesh(rbox(0.24, 1.3, 1.24, 0.03), gloss('#ffd34d'), 0, 0, 0), ...[-1, 1].map((s) => { const l = mesh(new T.TorusGeometry(0.22, 0.07, 14, 40), gloss('#ffd34d'), s * 0.24, 0.78, 0); l.rotation.z = s * 0.5; return l; })),
  });

  /* ───────── ผีน้อย ───────── */
  const uT = { value: 0 };
  const skin = gloss('#fdfbff', { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.6, sheenColor: new T.Color('#b9a4ff'), sheenRoughness: 0.6, emissive: '#cfc4ff', emissiveIntensity: 0.1 });
  const hem = skin.clone(); hem.side = T.DoubleSide;
  hem.onBeforeCompile = (s) => {   // ชายผ้าพลิ้ว
    s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hk = smoothstep(-0.25, -1.3, position.y), ha = atan(position.z, position.x);
      transformed.xz *= 1.0 + hk * 0.045 * sin(ha * 3.0 + uT * 1.7); transformed.y += hk * 0.05 * sin(ha * 2.0 - uT * 1.4); transformed.x += hk * hk * 0.05 * sin(uT * 1.1);`);
  };
  const bodyGeo = (() => {
    const prof = new T.SplineCurve([[0.001, 1.16], [0.34, 1.11], [0.7, 0.88], [0.93, 0.46], [0.98, 0], [1.0, -0.45], [1.07, -0.9], [1.15, -1.22]].map(([x, y]) => new T.Vector2(x, y))).getPoints(64);
    const N = 144, pos = [], idx = [];
    prof.forEach((p, i) => { const k = Math.max(0, (i / 64 - 0.62) / 0.38); for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2, w = Math.cos(a * 7), r = p.x * (1 + 0.055 * k * w), y = p.y - 0.13 * k * k * (0.5 + 0.5 * w); pos.push(Math.sin(a) * r, y, Math.cos(a) * r * 0.94); } });
    const n = N + 1, m = prof.length;
    // พับชายผ้าเข้าด้านใน ให้ดูมีความหนา
    const last = (m - 1) * n * 3; for (const [k, up] of [[0.95, -0.035], [0.86, 0.08]]) for (let j = 0; j <= N; j++) { const q = last + j * 3; pos.push(pos[q] * k, pos[q + 1] + up, pos[q + 2] * k); }
    for (let i = 0; i < m + 1; i++) for (let j = 0; j < N; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const nm = g.attributes.normal; for (let i = 0; i < m + 2; i++) { const a = i * n, b = a + N, x = nm.getX(a) + nm.getX(b), y = nm.getY(a) + nm.getY(b), z = nm.getZ(a) + nm.getZ(b), l = Math.hypot(x, y, z) || 1; nm.setXYZ(a, x / l, y / l, z / l); nm.setXYZ(b, x / l, y / l, z / l); }
    return g;
  })();
  const dark = gloss('#2A2050', { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }), shine = new T.MeshBasicMaterial({ color: '#fff', toneMapped: false }), pink = M('#ff9dbb', { roughness: 0.9, transparent: true, opacity: 0.75 }), tongue = gloss('#ff7fa3');
  // จุดบนผิวหน้า (x,y) → z ของผิว
  const zAt = (x, y) => { const p = y > 0.88 ? 0.7 : y > 0.46 ? 0.93 - (y - 0.46) * 0.55 : 0.98; return Math.sqrt(Math.max(0.01, p * p - x * x)) * 0.94; };
  const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new T.SphereGeometry(r, 40, 28), m, x, y, z); o.scale.set(sx, sy, sz); o.castShadow = false; return o; };
  function faceOf(mood) {
    const g = new T.Group(), X = 0.35, Y = 0.3;
    const eyes = new T.Group(); g.add(eyes); eyes.position.y = Y; g.userData.eyes = mood === 'open' ? eyes : null;
    for (const s of [-1, 1]) {
      const z = zAt(X, Y), e = new T.Group(); e.position.set(s * X, 0, z - 0.02); e.rotation.y = s * 0.36; eyes.add(e);
      if (mood === 'open') e.add(ball(0.165, dark, 0, 0, 0, 0.86, 1.16, 0.42), ball(0.056, shine, 0.045, 0.085, 0.062, 1, 1, 0.5), ball(0.026, shine, -0.05, -0.075, 0.066, 1, 1, 0.5));
      else { const u = mood === 'happy' ? 1 : -1, t = mesh(tube([[-0.15, -0.05 * u, 0.02], [-0.08, 0.05 * u, 0.045], [0, 0.085 * u, 0.05], [0.08, 0.05 * u, 0.045], [0.15, -0.05 * u, 0.02]], 0.036, 40), dark); t.castShadow = false; e.add(t); }
      const c = ball(0.135, pink, s * 0.58, 0.06, zAt(0.58, 0.06) - 0.012, 1.1, 0.68, 0.18); c.rotation.y = s * 0.62; g.add(c);
    }
    const mz = zAt(0, 0.05);
    if (mood === 'sleep') g.add(Object.assign(ball(0.045, dark, 0, 0.04, mz + 0.01, 1, 1.1, 0.5)));
    else {   // ปากยิ้มเปิด + ลิ้น + เขี้ยวจิ๋ว
      const s = new T.Shape(); s.moveTo(-0.15, 0.06); s.quadraticCurveTo(0, 0.01, 0.15, 0.06); s.bezierCurveTo(0.16, -0.12, 0.07, -0.18, 0, -0.18); s.bezierCurveTo(-0.07, -0.18, -0.16, -0.12, -0.15, 0.06);
      const m = mesh(new T.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 24 }), dark, 0, 0.08, mz - 0.004); m.castShadow = false;
      const f = mesh(new T.ConeGeometry(0.03, 0.075, 16), white(), 0.06, 0.082, mz + 0.022); f.rotation.x = Math.PI; f.castShadow = false;
      g.add(m, ball(0.075, tongue, 0, -0.045, mz + 0.012, 1, 0.62, 0.22), f);
    }
    return g;
  }
  const HATS = {
    christmas: () => { const r = gloss('#d8213c', { roughness: 0.7, clearcoat: 0.1 }), w = M('#fff', { roughness: 0.95 }); const b = mesh(new T.TorusGeometry(0.66, 0.13, 20, 60), w, 0, 0.86, 0); b.rotation.x = Math.PI / 2;
      const c = mesh(tube([[0, 0.8, 0], [0.05, 1.3, -0.02], [0.3, 1.62, 0], [0.62, 1.55, 0.05]], 0.3, 50), r); const p = c.geometry.attributes.position; const n = 51, k = 17; for (let i = 0; i < n; i++) { const t = i / 50; let cx = 0, cy = 0, cz = 0; for (let j = 0; j < 16; j++) { cx += p.getX(i * k + j); cy += p.getY(i * k + j); cz += p.getZ(i * k + j); } cx /= 16; cy /= 16; cz /= 16; const f = (0.66 * (1 - t) ** 0.8 + 0.07) / 0.3; for (let j = 0; j < k; j++) { const q = i * k + j; p.setXYZ(q, cx + (p.getX(q) - cx) * f, cy + (p.getY(q) - cy) * f, cz + (p.getZ(q) - cz) * f); } } c.geometry.computeVertexNormals();
      const g = group(b, c, mesh(new T.SphereGeometry(0.17, 32, 22), w, 0.68, 1.5, 0.06)); g.rotation.z = -0.1; return g; },
    night: () => { const g = HATS.christmas(); g.traverse((m) => { if (m.isMesh && m.material.color.getHexString() === 'd8213c') m.material = gloss('#6a55e0', { roughness: 0.7, clearcoat: 0.1 }); }); return g; },
    thai: () => { const g = new T.Group(), pk = gloss('#d8327a', { roughness: 0.55 }), sash = mesh(new T.TorusGeometry(1.0, 0.13, 20, 100), pk, 0, -0.42, 0); sash.scale.set(1.03, 0.97, 0.6); sash.rotation.set(Math.PI / 2, 0.3, 0);
      const tr = mesh(new T.TorusGeometry(1.06, 0.03, 12, 100), gold(), 0, -0.33, 0); tr.scale.set(1.03, 0.97, 1); tr.rotation.copy(sash.rotation); g.add(sash, tr);
      const fl = new T.Group(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5, p = ball(0.13, white(), Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0, 1, 1, 0.35); fl.add(p); } fl.add(ball(0.07, gloss('#ffc531'), 0, 0, 0.045, 1, 1, 0.6)); fl.position.set(0.62, 0.86, 0.52); fl.rotation.set(-0.5, 0.6, 0); g.add(fl); return g; },
  };
  const capHat = () => { const c = gloss('#3a1787', { roughness: 0.6, clearcoat: 0.2 }), b = mesh(rbox(1.5, 0.07, 1.5, 0.03), c, 0, 1.24, 0); b.rotation.y = Math.PI / 4; const au = gold(); const g = group(b, mesh(cyl(0.6, 0.7, 0.36), c, 0, 1.04, 0), mesh(new T.SphereGeometry(0.06, 24, 16), au, 0, 1.3, 0), mesh(tube([[0, 1.29, 0], [0.4, 1.29, 0.3], [0.7, 1.26, 0.52], [0.76, 0.9, 0.56]], 0.022), au), mesh(cyl(0.045, 0.07, 0.24, 20), au, 0.76, 0.8, 0.56)); g.rotation.set(0.1, 0, -0.08); return g; };
  function ghost({ mood = 'open', hold = '', size = 1.0, wave = false, cap = false, tilt = 0 }) {
    const body = mesh(bodyGeo, hem), g = group(body), fc = faceOf(mood); g.add(fc);
    const curl = mesh(tube([[0, 1.1, 0], [0.02, 1.26, 0], [0.13, 1.36, 0], [0.22, 1.29, 0]], 0.07, 40), skin), tip = ball(0.07, skin, 0.22, 1.29, 0); if (!cap) g.add(curl, tip);
    const arm = (s, to) => { const a = [s * 0.86, -0.12, 0.2], t = mesh(tube([a, [(a[0] + to[0]) / 2 + s * 0.12, (a[1] + to[1]) / 2 - 0.05, (a[2] + to[2]) / 2 + 0.05], to], 0.155, 30), skin), p = new T.Group(); t.position.set(-a[0], -a[1], -a[2]); const h = ball(0.175, skin, to[0] - a[0], to[1] - a[1], to[2] - a[2]); h.castShadow = true; p.add(t, h); p.position.set(...a); g.add(p); return p; };
    let item = null, hand = null;
    if (hold) { item = unit(bits[hold](), size); item.position.set(0, -0.62, hold === 'laptop' ? 1.42 : 1.2); item.rotation.set(-0.1, 0, tilt); g.add(item); const w = Math.min(0.62, size * 0.46); arm(-1, [-w, -0.62, 1.2]); if (wave) hand = arm(1, [1.36, 0.42, 0.3]); else arm(1, [w, -0.62, 1.2]); }
    else { arm(-1, [-1.2, -0.5, 0.34]); hand = arm(1, [1.36, 0.42, 0.3]); }
    const hats = {}; for (const k in HATS) { const h = HATS[k](); h.visible = false; g.add(h); hats[k] = h; }
    const own = cap ? capHat() : null; if (own) g.add(own);
    g.userData = { eyes: fc.userData.eyes, item, hand, hats, own, curl: [curl, tip] }; return g;
  }
  const wear = (g, f) => { const u = g.userData; for (const k in u.hats) u.hats[k].visible = k === f; const hat = f === 'christmas' || f === 'night'; if (u.own) u.own.visible = !hat; u.curl.forEach((c) => { c.visible = !hat; }); g.userData.k = hat ? 0.92 : 1; };

  /* ───────── จัดฉาก ───────── */
  const slots = [[-2.05, 1.42], [2.05, 1.34], [-2.42, 0.3], [2.42, 0.24], [-2.02, -0.8]], slotsS = [[-1.66, 1.6], [1.66, 1.56], [-1.84, 0.4], [1.84, 0.34], [-1.7, -0.75]];
  let fest = '', objs = {}, last = 0;
  function build(s) {
    if (objs[s.id]) return objs[s.id];
    const g = ghost(s.ghost); wear(g, fest); g.scale.setScalar(1.06); g.position.y = 0.16;
    const pod = group(mesh(lathe2([[0, 0], [1.9, 0], [1.96, -0.03], [1.98, -0.09], [1.98, -0.3], [1.95, -0.36], [0, -0.36]]), gloss(s.c.pod || s.c.bg2, { roughness: 0.3 })), mesh(new T.TorusGeometry(1.985, 0.022, 12, 160).rotateX(Math.PI / 2), M(s.c.acc, { emissive: s.c.acc, emissiveIntensity: 0.5 }), 0, -0.2, 0));
    pod.position.y = -1.665; pod.scale.set(0.84, 0.86, 0.84);
    const flat = (w, h, y) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })); o.rotation.x = -Math.PI / 2; o.position.y = y; return o; };
    const sh = flat(2.7, 2.2, -1.65), base = flat(5, 2.9, -1.98), turn = group(g);
    const fl = s.bits.map((k) => { const b = unit(bits[k](), 0.66); b.traverse((o) => { o.castShadow = false; }); return b; });
    const root = group(turn, pod, sh, base, ...fl); root.visible = false; scene.add(root);
    return (objs[s.id] = { root, turn, g, fl, sh, base, pod, acc: s.c.acc });
  }
  const by = Object.fromEntries(scenes.map((s) => [s.id, s]));
  let px = 0, py = 0, mx = 0, my = 0, Z = 10;
  if (!calm && matchMedia('(hover:hover)').matches) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const aim = (z) => { cam.position.set(px * 0.5, 1.0 - py * 0.3, z); cam.lookAt(0, -0.1, 0); };
  // ถ่ายภาพนิ่งของผีน้อย (ใช้ทำไอคอนใน img/g3)
  function photo(opt, f = '', size = 384) {
    const g = ghost(opt); wear(g, f); scene.add(g); g.rotation.y = opt.turn ?? -0.22;
    Object.values(objs).forEach((o) => { o.was = o.root.visible; o.root.visible = false; });
    R.setPixelRatio(1); R.setSize(size, size, false); cam.clearViewOffset(); cam.aspect = 1; cam.updateProjectionMatrix();
    const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()), d = b.getSize(new T.Vector3()), z = Math.max(d.x, d.y) / 2 * 1.06 / Math.tan(14 * Math.PI / 180) + d.z * 0.4;
    cam.position.set(c.x, c.y + z * 0.08, z); cam.lookAt(c); uT.value = 0.6; R.render(scene, cam); const u = R.domElement.toDataURL('image/webp', 0.9);
    scene.remove(g); Object.values(objs).forEach((o) => { o.root.visible = o.was; }); return u;
  }
  if (lite) return { photo };

  host.append(R.domElement);
  let half = 4, W = 0, H = 0, curN = null, outN = null, t0 = -1e9, dir = 1, dragX = 0, from = 0, seen = true, holding = false, hop = -1e9, px2 = 2;
  const fit = () => {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return; const nar = phone.matches;
    R.setPixelRatio(Math.min(devicePixelRatio, px2)); R.setSize(W, H, false); cam.aspect = W / H;
    const tan = Math.tan(14 * Math.PI / 180), z = Math.max(nar ? 9.4 : 11.2, (3.96 / (nar ? 0.88 : 0.4)) / (2 * tan * cam.aspect));
    Z = z; aim(z); half = tan * z * cam.aspect; cam.setViewOffset(W, H, 0, nar ? 0 : H * 0.045, W, H); cam.updateProjectionMatrix(); frame(last, true);
  };
  const outE = (t) => t * t * t, inE = (t) => { const c = 1.35; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
  let slow = 0;
  function frame(now, once) {
    const raw = now - last; last = now; const s = now / 1000, k = Math.min(1, (now - t0) / 850), off = half + 2.6; uT.value = calm ? 0.6 : s;
    // เครื่องช้า → ลดความละเอียดเอง ให้ภาพลื่น
    if (!once && raw > 34 && raw < 400) { if (++slow > 40 && px2 > 1) { px2 = Math.max(1, px2 - 0.5); slow = 0; return fit(); } } else if (slow > 0) slow--;
    if (outN && outN !== curN) {
      const o = objs[outN], p = Math.min(1, k / 0.45);
      if (p >= 1 || calm) { o.root.visible = false; outN = null; } else { o.root.position.x = from - dir * off * outE(p); o.root.scale.setScalar(1 - 0.25 * outE(p)); o.turn.rotation.set(0, -0.12 - dir * outE(p) * 1.6, dir * outE(p) * 0.25); }
    }
    if (curN) {
      const o = objs[curN], p = calm ? 1 : Math.max(0, Math.min(1, (k - 0.22) / 0.78)), e = p <= 0 ? 0 : inE(p), bob = calm ? 0 : Math.sin(s * 1.5), j = Math.min(1, (now - hop) / 700), up = calm ? 0 : Math.sin(j * Math.PI);
      o.root.scale.setScalar(0.78 + 0.22 * Math.min(1, e)); o.root.position.x = dir * off * (1 - e) + dragX * half * 1.1;
      o.turn.rotation.set(0, -0.12 + dir * (1 - e) * 2 + dragX * 1.6 + (calm ? 0 : Math.sin(s * 0.6) * 0.16) + px * 0.25 + (calm ? 0 : (1 - (1 - j) ** 3) * Math.PI * 2), bob * 0.02);
      o.turn.position.y = bob * 0.075 + up * 0.4; const gk = 1.06 * (o.g.userData.k || 1); o.g.scale.set(gk * (1 - bob * 0.008), gk * (1 + bob * 0.012), gk); o.g.position.y = 0.16 - (1.06 - gk) * 1.3; o.sh.scale.setScalar(1 - bob * 0.05 - up * 0.2);
      const u = o.g.userData, b = s % 4.2; if (u.eyes && !calm) u.eyes.scale.y = b < 0.16 ? Math.max(0.08, Math.abs(b - 0.08) / 0.08) : 1;
      if (u.hand && !calm) u.hand.rotation.z = Math.sin(s * 4.2) * 0.16 * (Math.sin(s * 0.8) > -0.2 ? 1 : 0.2); if (u.item && !calm) u.item.rotation.z = Math.sin(s * 1.2) * 0.035;
      const g = calm ? 1 : Math.max(0, Math.min(1, (now - t0 - 320) / 950)), grow = 1 - (1 - g) ** 3;
      o.fl.forEach((f, i) => { const at2 = (phone.matches ? slotsS : slots)[i], far = 1 + (1 - grow) * 1.1; f.position.set(at2[0] * far, 0.3 + (at2[1] - 0.3) * far + (calm ? 0 : Math.sin(s * 0.9 + i * 2) * 0.07), 0); f.scale.setScalar(Math.max(0.001, Math.min(1, grow * 1.6))); f.rotation.set(0.06, calm ? 0 : Math.sin(s * 0.55 + i * 1.7) * 0.32, 0); });
      if (!holding) dragX *= 0.85;
    }
    px += (mx - px) * 0.05; py += (my - py) * 0.05; aim(Z); if (once || seen) R.render(scene, cam);
  }
  const run = () => R.setAnimationLoop(seen && !document.hidden ? (n) => frame(n) : null);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(host); document.addEventListener('visibilitychange', run);
  new ResizeObserver(fit).observe(host); fit();
  R.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); host.dispatchEvent(new Event('stage-lost')); });
  return {
    photo,
    async warm() { for (const s of scenes) { await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 60))); const o = build(s); if (s.id !== curN) { o.root.visible = true; R.compile(scene, cam); o.root.visible = s.id === curN || s.id === outN; } } },
    show(id, d) {
      holding = false; if (!by[id] || curN === id) return; build(by[id]); if (outN && outN !== id) objs[outN].root.visible = false;
      from = curN ? objs[curN].root.position.x : 0; outN = curN; curN = id; dir = d || 1; dragX = 0; t0 = d ? performance.now() : -1e9; const o = objs[id]; glow.color.set(o.acc); o.root.visible = true; if (d) o.root.position.x = dir * (half + 3); else if (outN) { objs[outN].root.visible = false; outN = null; }
    },
    fest(f) { fest = f || ''; Object.values(objs).forEach((o) => wear(o.g, fest)); },
    tap() { if (performance.now() - hop > 700) hop = performance.now(); },
    drag(x) { holding = true; dragX = x; }, settle() { holding = false; },
  };
}

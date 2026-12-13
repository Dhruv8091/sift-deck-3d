/* =====================================================================
   SIFT BEFORE YOU FORWARD — cinematic 3D briefing
   World (network, stations, phones) · Story (11 slides, verbatim text)
   · Director (camera + state) · HUD / presenter controls
   ===================================================================== */
(async function () {
  const T = THREE, IC = window.ICONS, $ = (s) => document.querySelector(s);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const V = (a) => new T.Vector3(a[0], a[1], a[2]);
  const svg = (k, st = '') => `<svg viewBox="${IC[k].vb}"${st ? ` style="${st}"` : ''}><path d="${IC[k].d}"/></svg>`;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || /snap/.test(location.search);
  const bootBar = $('#bootBar'), bootTxt = $('#bootTxt');
  const step = (p, t) => { bootBar.style.width = p + '%'; if (t) bootTxt.textContent = t; };

  step(12);
  try { await Promise.race([Promise.all(['700 40px Rubik', '400 16px Inter', '400 12px "JetBrains Mono"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
  step(30, 'LIGHTING THE STAGE…');

  /* ---------------- renderers ---------------- */
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: $('#gl'), antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { bootTxt.textContent = 'WEBGL UNAVAILABLE — OPEN IN CHROME OR EDGE WITH HARDWARE ACCELERATION ON'; return; }
  let W = innerWidth, H = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setSize(W, H);
  const scene = new T.Scene();
  scene.background = new T.Color(0x06051a);
  scene.fog = new T.FogExp2(0x06051a, 0.0062);
  const camera = new T.PerspectiveCamera(40, W / H, 0.1, 1200);
  camera.position.set(0, 60, 140);

  const css = new T.CSS3DRenderer();
  css.setSize(W, H);
  $('#css3d').appendChild(css.domElement);
  const cssScene = new T.Scene();

  const composer = new T.EffectComposer(renderer);
  composer.addPass(new T.RenderPass(scene, camera));
  const bloom = new T.UnrealBloomPass(new T.Vector2(W, H), 0.85, 0.5, 0.7);
  composer.addPass(bloom);

  scene.add(new T.HemisphereLight(0x9d97ff, 0x0b0826, 0.55));
  const key = new T.DirectionalLight(0xffffff, 0.6); key.position.set(30, 70, 50); scene.add(key);

  /* ---------------- texture helpers ---------------- */
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); draw(x, w, h);
    const t = new T.CanvasTexture(c); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  };
  const glowTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const iconOn = (x, k, cx, cy, size, col) => {
    const [, , vw, vh] = IC[k].vb.split(' ').map(Number); const s = size / Math.max(vw, vh);
    x.save(); x.translate(cx - (vw * s) / 2, cy - (vh * s) / 2); x.scale(s, s); x.fillStyle = col; x.fill(new Path2D(IC[k].d)); x.restore();
  };
  const rrect = (x, X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  const rrShape = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  // extruded shape whose front face carries a canvas texture (cap UVs are shape coordinates)
  const faceSlab = (shape, bw, bh, depth, tex, sideCol, bevel = 0.25) => {
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 24 });
    g.translate(0, 0, -depth / 2);
    tex.repeat.set(1 / bw, 1 / bh); tex.offset.set(0.5, 0.5);
    const face = new T.MeshBasicMaterial({ map: tex, color: 0xd6d6d6 });
    const side = new T.MeshStandardMaterial({ color: sideCol, roughness: 0.35, metalness: 0.25 });
    return new T.Mesh(g, [face, side]);
  };
  const std = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.4, metalness: 0.15 }, o));
  const glow = (color, i = 1.4) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.5 });

  /* ---------------- world: atmosphere ---------------- */
  {
    const n = 2200, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = 260 + Math.random() * 380, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1); p.set([r * Math.sin(ph) * Math.cos(th), Math.abs(r * Math.cos(ph)) * 0.8 - 40, r * Math.sin(ph) * Math.sin(th) - 200], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
    scene.add(new T.Points(g, new T.PointsMaterial({ size: 1.6, map: glowTex, transparent: true, opacity: 0.75, depthWrite: false, color: 0xcfcaff, fog: false })));
    const grid = new T.GridHelper(1400, 175, 0x3a33a8, 0x1c1860); grid.position.set(0, -6, -200);
    grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);
  }

  /* ---------------- world: the network (a forward spreading) ---------------- */
  const NET = (() => {
    const N = 170, pos = [];
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) { const a = rnd() * Math.PI * 2, r = 4 + Math.sqrt(rnd()) * 36; pos.push(new T.Vector3(Math.cos(a) * r, -3 + rnd() * 10, Math.sin(a) * r * 0.8)); }
    pos[0].set(0, 3, 0);
    const edges = new Set(), adj = pos.map(() => []);
    pos.forEach((p, i) => {
      pos.map((q, j) => [j, p.distanceToSquared(q)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 3)
        .forEach(([j]) => { const k = i < j ? i + '-' + j : j + '-' + i; if (!edges.has(k)) { edges.add(k); adj[i].push(j); adj[j].push(i); } });
    });
    const depth = pos.map(() => -1), parent = pos.map(() => -1); depth[0] = 0; const q = [0];
    while (q.length) { const i = q.shift(); adj[i].forEach((j) => { if (depth[j] < 0) { depth[j] = depth[i] + 1; parent[j] = i; q.push(j); } }); }
    pos.forEach((p, i) => { if (depth[i] < 0) depth[i] = 9; });
    const maxD = Math.max(...depth);
    const nodes = new T.InstancedMesh(new T.SphereGeometry(0.48, 16, 12), new T.MeshBasicMaterial({ color: 0xffffff }), N);
    const m = new T.Matrix4();
    pos.forEach((p, i) => { m.makeScale(i === 0 ? 2.2 : 1, i === 0 ? 2.2 : 1, i === 0 ? 2.2 : 1); m.setPosition(p); nodes.setMatrixAt(i, m); nodes.setColorAt(i, new T.Color(0x5a52d0)); });
    scene.add(nodes);
    const hp = new Float32Array(N * 3), hc = new Float32Array(N * 3); pos.forEach((p, i) => hp.set([p.x, p.y, p.z], i * 3));
    const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.BufferAttribute(hp, 3)); hg.setAttribute('color', new T.BufferAttribute(hc, 3));
    scene.add(new T.Points(hg, new T.PointsMaterial({ size: 3.4, map: glowTex, vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, blending: T.AdditiveBlending })));
    const pulse = new T.Mesh(new T.RingGeometry(1.6, 1.9, 64), new T.MeshBasicMaterial({ color: 0xff5a5f, transparent: true, side: T.DoubleSide, depthWrite: false })); pulse.rotation.x = -Math.PI / 2; pulse.position.copy(pos[0]); scene.add(pulse);
    const list = [...edges].map((k) => k.split('-').map(Number));
    const lp = new Float32Array(list.length * 6), lc = new Float32Array(list.length * 6);
    list.forEach(([a, b], i) => { lp.set([pos[a].x, pos[a].y, pos[a].z, pos[b].x, pos[b].y, pos[b].z], i * 6); });
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(lp, 3)); lg.setAttribute('color', new T.BufferAttribute(lc, 3));
    scene.add(new T.LineSegments(lg, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7 })));
    const tree = pos.map((p, i) => i).filter((i) => parent[i] >= 0);
    const pp = new Float32Array(tree.length * 3);
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    const packets = new T.Points(pg, new T.PointsMaterial({ size: 2.2, map: glowTex, color: 0xff7a7f, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    scene.add(packets);
    // shield for the closing beat
    const shield = new T.Group();
    shield.add(new T.Mesh(new T.IcosahedronGeometry(6, 2), new T.MeshBasicMaterial({ color: 0xffd43b, wireframe: true, transparent: true, opacity: 0.55 })));
    shield.add(new T.Mesh(new T.SphereGeometry(5.8, 32, 24), new T.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.08, depthWrite: false })));
    shield.position.copy(pos[0]); shield.scale.setScalar(0.001); scene.add(shield);
    const cIdle = new T.Color(0x8c82ff), cHot = new T.Color(0xff4a55), cCalm = new T.Color(0x22d58a), cE = new T.Color(0x5a52c8), cEh = new T.Color(0xff5a5f), tmp = new T.Color(), tmp2 = new T.Color();
    let sT = 0;
    const STEP = 0.55, PERIOD = maxD * 0.55 + 3.2;
    return {
      update(dt, P, t) {
        if (P.spread > 0.5) sT += dt; if (sT > PERIOD) sT = 0;
        const run = P.spread > 0.5 ? 1 : 0;
        for (let i = 0; i < N; i++) {
          const reach = clamp((sT - depth[i] * STEP) / 0.3) * run;
          tmp.copy(cIdle).lerp(cHot, reach).lerp(cCalm, P.calm);
          if (i === 0) tmp.lerp(new T.Color(0xffd43b), P.calm);
          nodes.setColorAt(i, tmp); hc.set([tmp.r, tmp.g, tmp.b], i * 3);
        }
        nodes.instanceColor.needsUpdate = true; hg.attributes.color.needsUpdate = true;
        const pk = (t * 0.6) % 1; pulse.scale.setScalar(1 + pk * 7); pulse.material.opacity = (1 - pk) * 0.7 * (1 - P.calm); pulse.material.color.set(P.calm > 0.5 ? 0xffd43b : 0xff5a5f);
        list.forEach(([a, b], i) => {
          const child = parent[b] === a ? b : parent[a] === b ? a : -1;
          const hot = child >= 0 ? clamp((sT - depth[child] * STEP) / 0.3) * run : 0;
          tmp2.copy(cE).lerp(cEh, hot).lerp(cCalm, P.calm * 0.6);
          lc.set([tmp2.r, tmp2.g, tmp2.b, tmp2.r, tmp2.g, tmp2.b], i * 6);
        });
        lg.attributes.color.needsUpdate = true;
        tree.forEach((c, i) => {
          const k = (sT - (depth[c] - 1) * STEP) / STEP;
          if (run && k > 0 && k < 1 && P.calm < 0.5) { const a = pos[parent[c]], b = pos[c]; pp.set([a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k], i * 3); }
          else pp.set([0, -999, 0], i * 3);
        });
        pg.attributes.position.needsUpdate = true;
        shield.scale.setScalar(Math.max(0.001, P.calm));
        shield.rotation.y = t * 0.25; shield.rotation.x = t * 0.1;
      },
    };
  })();
  step(48, 'BUILDING THE STATIONS…');

  /* ---------------- world: the three tricks ---------------- */
  const TZ = -100, TY = 6;
  const TRICKS = (() => {
    const out = [];
    // Rush — a racing clock
    const rush = new T.Group(); rush.position.set(-11, TY, TZ);
    const face = new T.Mesh(new T.CylinderGeometry(2.9, 2.9, 0.4, 64), std(0x16123e, { roughness: 0.6 })); face.rotation.x = Math.PI / 2; rush.add(face);
    const rim = new T.Mesh(new T.TorusGeometry(3, 0.26, 16, 90), glow(0xff5a5f, 1.6)); rush.add(rim);
    for (let i = 0; i < 12; i++) { const tk = new T.Mesh(new T.BoxGeometry(0.14, i % 3 ? 0.35 : 0.6, 0.1), glow(0xffffff, 0.8)); const a = (i / 12) * Math.PI * 2; tk.position.set(Math.sin(a) * 2.45, Math.cos(a) * 2.45, 0.25); tk.rotation.z = -a; rush.add(tk); }
    const hand = (len, w, col) => { const g = new T.Group(); const b = new T.Mesh(new T.BoxGeometry(w, len, 0.12), glow(col, 1.2)); b.position.y = len / 2 - 0.25; g.add(b); g.position.z = 0.32; rush.add(g); return g; };
    const hM = hand(2.2, 0.16, 0xffffff), hH = hand(1.5, 0.24, 0xffd43b);
    rush.add(new T.Mesh(new T.SphereGeometry(0.28, 16, 12), glow(0xff5a5f, 2)));
    scene.add(rush); out.push({ g: rush, rim, upd: (t) => { hM.rotation.z = -t * 6; hH.rotation.z = -t * 0.6; } });
    // Mystery — an unknown sender
    const mys = new T.Group(); mys.position.set(0, TY, TZ);
    const shell = new T.Mesh(new T.IcosahedronGeometry(3, 1), new T.MeshBasicMaterial({ color: 0x7d70ff, wireframe: true, transparent: true, opacity: 0.85 }));
    const core = new T.Mesh(new T.IcosahedronGeometry(2.3, 1), std(0x1b1464, { flatShading: true, roughness: 0.3, metalness: 0.4 }));
    const qm = new T.Sprite(new T.SpriteMaterial({ map: canvasTex(256, 256, (x) => { iconOn(x, 'q', 128, 128, 170, '#ffd43b'); }), transparent: true, depthTest: false }));
    qm.scale.set(2.6, 2.6, 1); mys.add(shell, core, qm);
    scene.add(mys); out.push({ g: mys, rim: shell, upd: (t) => { shell.rotation.set(t * 0.3, t * 0.45, 0); core.rotation.set(-t * 0.2, -t * 0.3, 0); } });
    // Spread — one becomes many
    const spr = new T.Group(); spr.position.set(11, TY, TZ);
    const hub = new T.Mesh(new T.SphereGeometry(0.9, 24, 16), glow(0x18b979, 1.6)); spr.add(hub);
    const sats = [], dirs = [];
    for (let i = 0; i < 14; i++) { const d = new T.Vector3().randomDirection ? new T.Vector3().randomDirection() : new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); dirs.push(d); const s = new T.Mesh(new T.SphereGeometry(0.32, 12, 10), glow(0x5ff0b0, 1.4)); spr.add(s); sats.push(s); }
    const slp = new Float32Array(14 * 6), slg = new T.BufferGeometry(); slg.setAttribute('position', new T.BufferAttribute(slp, 3));
    const sl = new T.LineSegments(slg, new T.LineBasicMaterial({ color: 0x18b979, transparent: true, opacity: 0.6 })); spr.add(sl);
    scene.add(spr); out.push({ g: spr, rim: hub, upd: (t) => { sats.forEach((s, i) => { const k = ((t * 0.45 + i / 14) % 1); const r = 0.8 + ease(k) * 3.2; s.position.copy(dirs[i]).multiplyScalar(r); s.scale.setScalar(1 - k * 0.6); slp.set([0, 0, 0, s.position.x, s.position.y, s.position.z], i * 6); }); slg.attributes.position.needsUpdate = true; spr.rotation.y = t * 0.2; } });
    // pedestal rings
    out.forEach((o) => { const ring = new T.Mesh(new T.TorusGeometry(2.6, 0.06, 8, 80), glow(0x6a5cff, 1)); ring.rotation.x = Math.PI / 2; ring.position.set(o.g.position.x, TY - 4.2, TZ); scene.add(ring); o.ring = ring; });
    return out;
  })();

  /* ---------------- world: the three habits (rising staircase) ---------------- */
  const SZ = -190, BASE = -6;
  const STAIRS = (() => {
    const cfg = [{ x: -15, h: 6, col: 0xff5a5f }, { x: 0, h: 11, col: 0x4a3bd0 }, { x: 15, h: 16, col: 0x18b979 }];
    return cfg.map((c, i) => {
      const g = new T.Group(); g.position.set(c.x, BASE, SZ); scene.add(g);
      const blk = new T.Mesh(new T.BoxGeometry(11, c.h, 9), std(c.col, { roughness: 0.35 })); blk.position.y = c.h / 2;
      const edges = new T.LineSegments(new T.EdgesGeometry(blk.geometry), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })); edges.position.y = c.h / 2;
      const lift = new T.Group(); lift.add(blk, edges); g.add(lift);
      const em = new T.Group(); em.position.set(c.x, BASE + c.h + 4.8, SZ); scene.add(em);
      if (i === 0) { // octagon stop sign with a hand
        const r = 3, s = new T.Shape(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k / 8) * Math.PI * 2; k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        const tex = canvasTex(512, 512, (x) => { x.fillStyle = '#ff3b45'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#fff'; x.lineWidth = 18; x.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k / 8) * Math.PI * 2; const px = 256 + Math.cos(a) * 225, py = 256 - Math.sin(a) * 225; k ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); x.stroke(); iconOn(x, 'hand', 256, 262, 250, '#fff'); });
        tex.flipY = true; em.add(faceSlab(s, 2 * r, 2 * r, 0.5, tex, 0xc81e2a, 0.18));
        const pole = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 4, 12), std(0xb8b8c8, { metalness: 0.8, roughness: 0.3 })); pole.position.set(0, -4.6, -0.3); em.add(pole);
      } else if (i === 1) { // magnifier over an unknown sender card
        const card = new T.Mesh(new T.PlaneGeometry(5.6, 3.4), new T.MeshBasicMaterial({ color: 0xc8c8c8, map: canvasTex(560, 340, (x) => { x.fillStyle = '#f4f3ff'; rrect(x, 0, 0, 560, 340, 30); x.fill(); x.fillStyle = '#8fa3ad'; x.beginPath(); x.arc(110, 130, 62, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '700 72px Rubik, Arial'; x.textAlign = 'center'; x.fillText('?', 110, 156); x.textAlign = 'left'; x.fillStyle = '#1e1b3a'; x.font = '700 40px Inter, Arial'; x.fillText('Unknown number', 200, 125); x.fillStyle = '#c8c6e0'; rrect(x, 200, 150, 260, 18, 9); x.fill(); x.fillStyle = '#1a66d6'; rrect(x, 40, 240, 420, 18, 9); x.fill(); x.fillStyle = '#ff5a5f'; rrect(x, 40, 278, 300, 18, 9); x.fill(); }) }));
        card.position.z = -1; em.add(card);
        const lens = new T.Group(); lens.position.set(0.8, 0.5, 0.6);
        lens.add(new T.Mesh(new T.TorusGeometry(2, 0.3, 20, 80), std(0xffd43b, { metalness: 0.7, roughness: 0.25 })));
        lens.add(new T.Mesh(new T.CircleGeometry(2, 48), new T.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2 })));
        const handle = new T.Mesh(new T.CylinderGeometry(0.32, 0.4, 3, 16), std(0x1b1464, { roughness: 0.5 })); handle.position.set(1.95, -1.95, 0); handle.rotation.z = Math.PI / 4; lens.add(handle);
        em.add(lens); em.userData.lens = lens;
      } else { // globe with orbiting coverage cards
        em.add(new T.Mesh(new T.SphereGeometry(2.7, 28, 18), new T.MeshBasicMaterial({ color: 0x3df0a5, wireframe: true, transparent: true, opacity: 0.6 })));
        em.add(new T.Mesh(new T.SphereGeometry(2.55, 32, 24), std(0x0d4a35, { emissive: 0x0a3a2a, emissiveIntensity: 0.6 })));
        const art = canvasTex(256, 180, (x) => { x.fillStyle = '#fbfbff'; rrect(x, 0, 0, 256, 180, 18); x.fill(); x.fillStyle = '#18b979'; rrect(x, 18, 18, 90, 14, 7); x.fill(); x.fillStyle = '#1e1b3a'; [44, 70].forEach((y) => { rrect(x, 18, y, 220, 14, 7); x.fill(); }); x.fillStyle = '#c8c6e0'; [104, 126, 148].forEach((y, k) => { rrect(x, 18, y, 220 - k * 40, 10, 5); x.fill(); }); });
        const orb = new T.Group(); orb.rotation.x = 0.35; em.add(orb);
        for (let k = 0; k < 6; k++) { const cd = new T.Mesh(new T.PlaneGeometry(1.7, 1.2), new T.MeshBasicMaterial({ map: art, side: T.DoubleSide })); const a = (k / 6) * Math.PI * 2; cd.position.set(Math.cos(a) * 4.1, 0, Math.sin(a) * 4.1); cd.lookAt(0, 0, 0); cd.rotateY(Math.PI); orb.add(cd); }
        em.userData.orb = orb;
      }
      const pl = new T.PointLight(c.col, 0.6, 30); pl.position.set(c.x, BASE + c.h + 7, SZ + 8); scene.add(pl);
      return { g, lift, em, h: c.h, x: c.x };
    });
  })();

  /* ---------------- world: feed bubbles around the phones ---------------- */
  const PZ = -270, PY = 26;
  const BUBBLES = (() => {
    const texW = canvasTex(256, 120, (x) => { x.fillStyle = 'rgba(255,255,255,.95)'; rrect(x, 4, 4, 248, 112, 26); x.fill(); x.fillStyle = '#c9c6e6'; [30, 56, 82].forEach((y, k) => { rrect(x, 26, y, 200 - k * 50, 12, 6); x.fill(); }); });
    const texG = canvasTex(256, 120, (x) => { x.fillStyle = 'rgba(213,247,214,.95)'; rrect(x, 4, 4, 248, 112, 26); x.fill(); x.fillStyle = '#8fd0a0'; [30, 56, 82].forEach((y, k) => { rrect(x, 26, y, 180 - k * 40, 12, 6); x.fill(); }); });
    const arr = [];
    for (let i = 0; i < 30; i++) {
      const m = new T.Mesh(new T.PlaneGeometry(3.2, 1.5), new T.MeshBasicMaterial({ map: i % 3 ? texW : texG, transparent: true, opacity: 0.0, depthWrite: false }));
      m.position.set((Math.random() - 0.5) * 90, PY - 20 + Math.random() * 40, PZ - 40 - Math.random() * 70);
      m.userData.v = 0.6 + Math.random() * 1.2; m.userData.o = 0.1 + Math.random() * 0.22; scene.add(m); arr.push(m);
    }
    return { update(dt, P) { arr.forEach((m) => { m.position.y += m.userData.v * dt; if (m.position.y > PY + 22) m.position.y = PY - 22; m.material.opacity = m.userData.o * P.feed * clamp((PY + 22 - m.position.y) / 6) * clamp((m.position.y - PY + 22) / 6); }); } };
  })();

  /* ---------------- world: Q&A block ---------------- */
  const QZ = -345, QY = 62;
  const QA = (() => {
    const g = new T.Group(); g.position.set(5, QY + 1.5, QZ); scene.add(g);
    const tex = canvasTex(1024, 585, (x) => { x.fillStyle = '#ffd43b'; x.fillRect(0, 0, 1024, 585); x.fillStyle = '#1b1464'; x.font = '800 300px Rubik, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Q&A', 512, 305); });
    const slab = faceSlab(rrShape(14, 8, 1.6), 14, 8, 2.4, tex, 0xe0b100, 0.5); g.add(slab);
    const rings = []; for (let k = 0; k < 3; k++) { const r = new T.Mesh(new T.TorusGeometry(10 + k * 2.2, 0.05, 8, 140), glow([0xff5a5f, 0x6a5cff, 0x18b979][k], 1.6)); r.rotation.x = Math.PI / 2 + 0.3; g.add(r); rings.push(r); }
    const pl = new T.PointLight(0xffd43b, 1.6, 40); pl.position.set(0, 4, 10); g.add(pl);
    return { update(t, P) { g.scale.setScalar(Math.max(0.001, P.qa)); slab.rotation.y = Math.sin(t * 0.6) * 0.22; slab.rotation.x = Math.sin(t * 0.4) * 0.08; rings.forEach((r, k) => (r.rotation.z = t * (0.2 + k * 0.1) * (k % 2 ? -1 : 1))); } };
  })();
  step(66, 'PREPARING THE MESSAGES…');

  /* ---------------- phones (CSS3D screen + WebGL body) ---------------- */
  const MSG = {
    laptop: { time: '10:24', stamp: '10:24 AM', title: 'FREE LAPTOP FOR ALL STUDENTS!!', preview: 'Under the Digital Student…',
      body: [['<b><mark data-k="find">FREE LAPTOP FOR ALL STUDENTS!!</mark></b>', 1], ['Under the Digital Student Gift Scheme every student gets a FREE laptop. Apply now:'], ['<a><mark data-k="inv">http://student-gift-laptop.example/apply</mark></a>', 2], ['<b><mark data-k="stop">LAST DATE IS TODAY!! Forward to 10 groups in 1 hour or your form will be CANCELLED.</mark></b>', 3]] },
    circular: { time: '1:12', stamp: '1:12 PM', title: 'OFFICIAL CIRCULAR: EXAM FEE REFUND', preview: 'Dear students, due to a…',
      body: [['<b><mark data-k="find">OFFICIAL CIRCULAR: EXAM FEE REFUND</mark></b>'], ['Dear students, due to a clerical error your exam fees will be refunded. Submit your bank details and the OTP you receive here:'], ['<a><mark data-k="find">http://refund-portal-college.example/form</mark></a>'], ['<mark data-k="stop">Before 6 PM today or the refund is lost.</mark> - <mark data-k="inv">Registrar Office</mark>']] },
    cure: { time: '7:45', stamp: '7:45 PM', title: 'DOCTORS HIDE THIS FROM YOU!!', preview: 'A garlic and lemon…',
      body: [['<b>DOCTORS HIDE THIS FROM YOU!!</b>'], ['A garlic and lemon drink <mark data-k="find">cures fever and diabetes in just 3 days</mark>. Stop your medicines. Hospitals do not want you to know this.'], ['Message from <mark data-k="inv">Dr. A. Kumar (Top Doctor)</mark>. <mark data-k="stop">Share with everyone you love, it can save a life!</mark>']] },
  };
  const FSTEP = { 1: 5, 2: 4, 3: 3 };
  const phoneHTML = (m, flags) => `<span class="selb">${svg('check')}</span><div class="scr">
    <div class="sb"><span>${m.time}</span><span class="isl"></span><span class="sbi"><svg viewBox="0 0 24 24"><path d="M2 20h3v-4H2zm5 0h3v-8H7zm5 0h3V8h-3zm5 0h3V4h-3z"/></svg><svg viewBox="0 0 24 24"><path d="M12 20l3.5-4.2a5 5 0 00-7 0zM5 12.6l2 2.3a7.7 7.7 0 0110 0l2-2.3a10.7 10.7 0 00-14 0zM1.5 8.4l2 2.3a13 13 0 0117 0l2-2.3a16 16 0 00-21 0z"/></svg><svg viewBox="0 0 28 14"><rect x=".5" y=".5" width="23" height="13" rx="3.5" fill="none" stroke="currentColor"/><rect x="2.5" y="2.5" width="15" height="9" rx="2"/><rect x="25" y="4.5" width="2" height="5" rx="1"/></svg></span></div>
    <div class="lock">${svg('lock')}<div class="clk">${m.time}</div><div class="dt">Saturday 12 December</div></div>
    <div class="notif" role="button" aria-label="Open message"><span class="app">${svg('msg')}</span><div><div class="nh"><span>MESSAGES</span><span>now</span></div><b>Unknown number</b><div class="pv"><strong>${m.title}</strong> ${m.preview}</div><div class="tap">Tap to open</div></div></div>
    <div class="chat"><div class="chh">${svg('back')}<span class="av">?</span><div><b><mark data-k="inv">Unknown number</mark></b><span>online</span></div></div>
      <div class="bub"><div class="fw">${svg('fwd')}Forwarded many times</div>${m.body.map(([h, f]) => `<p>${h}${flags && f ? `<span class="flag" data-f="${f}" data-s="${FSTEP[f]}">${f}</span>` : ''}</p>`).join('')}<span class="tm">${m.stamp}</span></div>
      <div class="chin"><div>Message</div><span>${svg('send')}</span></div></div></div>`;
  const PS = 0.0145, PW = 392 * PS, PH = 800 * PS;
  const bodyGeo = (() => { const g = new T.ExtrudeGeometry(rrShape(PW + 0.08, PH + 0.08, 0.95), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, -0.75); return g; })();
  const bodyMat = new T.MeshStandardMaterial({ color: 0x2a2c36, metalness: 0.85, roughness: 0.28 });
  const phones = {};
  const makePhone = (id, msg, flags) => {
    const el = document.createElement('div'); el.className = 'ph'; el.dataset.state = 'lock'; el.dataset.id = id; el.innerHTML = phoneHTML(MSG[msg], flags);
    const obj = new T.CSS3DObject(el); obj.scale.setScalar(PS); cssScene.add(obj);
    const body = new T.Mesh(bodyGeo, bodyMat); scene.add(body);
    const ph = { id, msg, el, obj, body, pos: new T.Vector3(), rot: 0, tPos: new T.Vector3(), tRot: 0, vis: 0, tVis: 0 };
    phones[id] = ph; return ph;
  };
  const place = (ph, p, r, snap) => { ph.tPos.copy(p); ph.tRot = r; if (snap) { ph.pos.copy(p); ph.rot = r; } };
  place(makePhone('w', 'laptop', true), new T.Vector3(0, PY, PZ), 0, true);
  const TRZ = -420;
  const HOME = { laptop: [new T.Vector3(-34, PY, TRZ), 0], circular: [new T.Vector3(0, PY, TRZ), 0], cure: [new T.Vector3(34, PY, TRZ), 0] };
  const camPh = (k) => ({ p: [HOME[k][0].x - 6.8, PY + 0.3, TRZ + 21], l: [HOME[k][0].x - 6.8, PY, TRZ] });
  const NSTEP = { laptop: 1, circular: 3, cure: 5 };
  let pickedSet = false, viewOverride = null;
  ['laptop', 'circular', 'cure'].forEach((k) => place(makePhone(k, k, false), HOME[k][0], HOME[k][1], true));
  let picked = 'circular';
  phones.circular.el.classList.add('sel');
  const setPhone = (ph, state) => { if (ph.el.dataset.state !== state) { if (state === 'notif') ding(); ph.el.dataset.state = state; } };
  const lightPhone = (ph, k, st) => {
    ph.el.querySelectorAll('mark').forEach((m) => m.classList.toggle('hl', !!k && m.dataset.k === k));
    const fmap = { stop: '3', inv: '2', find: '1' };
    ph.el.querySelectorAll('.flag').forEach((f) => { f.classList.toggle('on', st >= +f.dataset.s); f.classList.toggle('big', !!k && f.dataset.f === fmap[k]); });
  };
  step(80, 'WRITING THE STORY…');

  /* ---------------- sound (synthesised, optional) ---------------- */
  let AC = null, soundOn = true;
  const ac = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; };
  function tone(f, t0, d, v) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, a.currentTime + t0); g.gain.linearRampToValueAtTime(v, a.currentTime + t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + d); o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + d + 0.05); }
  let lastDing = 0;
  function ding() { if (!soundOn) return; const n = performance.now(); if (n - lastDing < 120) return; lastDing = n; tone(1318, 0, 0.35, 0.12); tone(1760, 0.09, 0.5, 0.1); }
  function whoosh() {
    if (!soundOn) return; const a = ac(); if (!a) return;
    const len = a.sampleRate * 1.1, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    const s = a.createBufferSource(); s.buffer = buf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(300, a.currentTime); f.frequency.exponentialRampToValueAtTime(1800, a.currentTime + 1);
    const g = a.createGain(); g.gain.value = 0.05; s.connect(f).connect(g).connect(a.destination); s.start();
  }

  /* ---------------- story: 11 slides, text verbatim from the deck ---------------- */
  const ico = (k, col, size) => `<span class="ico" style="background:${col}${size ? `;width:${size};height:${size}` : ''}">${svg(k)}</span>`;
  const C = { coral: 'var(--coral)', violet: '#4a3bd0', green: 'var(--green)' };
  const habitHTML = (tag, title, pts, img, col, k, n) => `<span class="pill">${tag}</span>
    <div class="hb-head">${ico(k, col)}<h2>${title}</h2></div>
    <div class="pts">${pts.map((p, i) => `<div class="pt glass r" data-step="${i + 1}">${ico(k, col).replace(svg(k), String(i + 1))}<p>${p}</p></div>`).join('')}</div>`;
  const camAt = (e, dx = -9.5, back = 24, dy = 1.2) => ({ p: [e[0] + dx, e[1] + dy, e[2] + back], l: [e[0] + dx, e[1], e[2]] });
  const EM = STAIRS.map((s) => [s.x, s.em.position.y, SZ]);

  const SLIDES = [
    { ch: 'PROLOGUE', name: 'SIFT Before You Forward', pos: 'p-title', lb: 1, orbit: 1,
      cam: { p: [16, 30, 80], l: [-22, -3, 0] }, st: { spread: 1 },
      html: `<span class="pill r">Team 2-B  |  DL-5</span>
        <h1 class="h1 r" style="margin-top:calc(var(--u)*2)">SIFT Before You Forward</h1>
        <p class="sub r">What to do when a message asks you to forward it</p>
        <p class="foot r">Misinformation, clickbait and health or financial hoaxes  |  All examples are fictional</p>`,
      notes: 'Introduce the team and the topic. Say that first we explain what to do, and then one of you will try it in the Q&A.' },
    { ch: 'THE TRICKS', name: 'Fake forwards use the same three tricks', pos: 'p-full', steps: 4,
      cam: { p: [0, 7.5, TZ + 40], l: [0, 4.2, TZ] }, st: { spread: 0 },
      cams: { 1: { p: [-5, 7, TZ + 25], l: [-5, 5.2, TZ] }, 2: { p: [0, 7, TZ + 25], l: [0, 5.2, TZ] }, 3: { p: [5, 7, TZ + 25], l: [5, 5.2, TZ] }, 4: { p: [0, 7.5, TZ + 40], l: [0, 4.2, TZ] } },
      html: `<h2 class="h2">Fake forwards use the same three tricks</h2>
        <div class="warn glass r" data-step="4">${svg('warn')}<p>Health and money hoaxes are the most harmful, because people act on them.</p></div>
        <div class="tri">
          <div class="glass r" data-step="1"><h3>${ico('clock', C.coral)}Rush</h3><p>A deadline such as ‘last date is today’ stops you from thinking</p></div>
          <div class="glass r" data-step="2"><h3>${ico('q', '#4a3bd0')}Mystery</h3><p>An unknown sender, a strange link or an unnamed expert</p></div>
          <div class="glass r" data-step="3"><h3>${ico('share', C.green)}Spread</h3><p>‘Forward to 10 groups’ makes you the one who spreads it</p></div>
        </div>`,
      notes: 'Hoaxes work because they make you feel something fast. Rush, mystery, spread. Mention the WEF 2024 and UNESCO 85 percent facts from the script if time allows.' },
    { ch: 'THE HABITS', name: 'Three habits to use before you forward', pos: 'p-full', steps: 3, labels: 1,
      cam: { p: [0, 14, SZ + 52], l: [0, 5, SZ] },
      html: `<h2 class="h2">Three habits to use before you forward</h2>
        <p class="cap r" data-step="3">SIFT also includes tracing the claim to its original context, which we do inside habit 3</p>`,
      notes: 'Overview. SIFT stands for Stop, Investigate the source, Find better coverage, Trace claims to the original context. We joined the last two into one habit.' },
    { ch: 'HABIT 1', name: 'Stop', pos: 'p-habit', steps: 3, cam: camAt(EM[0]),
      html: habitHTML('Habit 1', 'Stop', ['Do not tap forward right away', 'Notice what is rushing you, such as a deadline', 'Take 10 seconds before you do anything'], 'habit1.webp', C.coral, 'hand', 1),
      notes: 'HABIT 1: STOP. Urgent messages are a warning sign. Take ten seconds first.' },
    { ch: 'HABIT 2', name: 'Investigate', pos: 'p-habit', steps: 3, cam: camAt(EM[1]),
      html: habitHTML('Habit 2', 'Investigate', ['Ask who sent it and whether they are reliable', 'Look for a named sender and an official page', 'A friend of a friend is not a source'], 'habit2.webp', C.violet, 'search', 2),
      notes: 'HABIT 2: INVESTIGATE. Check the sender and the link. Unknown numbers and strange links are red flags.' },
    { ch: 'HABIT 3', name: 'Find coverage', pos: 'p-habit', steps: 3, cam: camAt(EM[2], -10, 26),
      html: habitHTML('Habit 3', 'Find coverage', ['Search trusted news and the official website', 'Trace the claim back to the original post or notice', 'If you find nothing, do not forward it'], 'habit3.webp', C.green, 'globe', 3),
      notes: 'HABIT 3: FIND COVERAGE. Search the same claim on trusted sites and trace it to the original context. A real office will never ask for your OTP.' },
    { ch: 'WORKED EXAMPLE', name: 'Applying the habits to the free laptop message', pos: 'p-left', steps: 6, phone: 'w',
      cam: { p: [-6.8, PY + 0.3, PZ + 21], l: [-6.8, PY, PZ] }, st: { feed: 1 },
      cams: { 1: { p: [-6.2, PY + 0.2, PZ + 19.5], l: [-6.2, PY, PZ] } },
      html: `<span class="pill">Worked example</span>
        <h2 class="h2" style="margin-top:calc(var(--u)*1.2);font-size:calc(var(--u)*2.7)">Applying the habits to the free laptop message</h2>
        <div class="rows">
          <div class="row glass r" data-step="3" data-hl="stop">${ico('hand', C.coral)}<p><b style="color:#ff8a8e">Stop</b> The last date is today and it says forward to 10 groups in one hour</p></div>
          <div class="row glass r" data-step="4" data-hl="inv">${ico('search', C.violet)}<p><b style="color:#a99fff">Investigate</b> Unknown number, and a strange .example link</p></div>
          <div class="row glass r" data-step="5" data-hl="find">${ico('globe', C.green)}<p><b style="color:#5fe3a8">Find coverage</b> No official scheme page or news report can be found, so do not forward</p></div>
        </div>
        <div class="key r" data-step="6"><h3>Red flags (presenter key)</h3><ul><li><span class="fl">1</span>Too good to be true</li><li><span class="fl">2</span>Strange link, not an official website</li><li><span class="fl">3</span>Fake urgency and pressure to forward</li></ul></div>`,
      extra: '<p class="fict">FICTIONAL EXAMPLE</p>',
      notes: 'Walk through mock-up 1 with the red-flag callouts: deadline pressure, unknown number, strange link, forward-to-10 instruction.\n\nClicks: 1) the notification arrives  2) the message opens (or tap the notification)  3) Stop  4) Investigate  5) Find coverage  6) presenter key. Hover a step to light up its part of the message.' },
    { ch: 'Q&A', name: 'Q&A', pos: 'p-qa', lb: 1, cam: { p: [0, QY, QZ + 34], l: [0, QY + 0.5, QZ] }, st: { qa: 1 },
      html: `<div class="qa"><h2 class="h2 r">Your turn: would you forward it?</h2><p class="sub r">One visitor picks a message and walks us through the three habits</p></div>`,
      notes: 'Invite one visitor to the screen. 1 to 2 minutes of Q&A.' },
    { ch: 'PICK A MESSAGE', name: 'Pick the message that looks most convincing', pos: 'p-left', steps: 6, trio: 1,
      cam: camPh('laptop'), cams: { 3: camPh('circular'), 5: camPh('cure') }, st: { feed: 1 },
      html: `<h2 class="h2">Pick the message that looks most convincing</h2><p class="sub">3 kinds of fake forwards: a scheme, an official notice, a health cure</p>
        <div class="opts">
          <button class="opt glass r" data-step="1" data-pick="laptop"><span class="on-n">1</span><span>A scheme</span><i>${svg('check')}</i></button>
          <button class="opt glass r" data-step="3" data-pick="circular"><span class="on-n">2</span><span>An official notice</span><i>${svg('check')}</i></button>
          <button class="opt glass r" data-step="5" data-pick="cure"><span class="on-n">3</span><span>A health cure</span><i>${svg('check')}</i></button>
        </div>
        <p class="pick r">FICTIONAL EXAMPLES. If the visitor has no preference, use the middle one.</p>`,
      notes: 'Let the visitor pick. Default is mock-up 2, the exam fee refund circular.\n\nOne message at a time. Clicks: 1) the scheme notification arrives  2) it opens  3) the camera moves to the official notice, notification  4) it opens  5) the health cure, notification  6) it opens.\nThen click the message the visitor picks in the list (or its phone). The camera goes back to it and it carries into the next slide.' },
    { ch: 'THREE QUESTIONS', name: 'Three questions to ask the visitor', pos: 'p-left', steps: 3, trio: 2,
      get cam() { return camPh(picked); }, st: { feed: 1 },
      html: `<h2 class="h2">Three questions to ask the visitor</h2>
        <div class="qlist">
          <div class="q glass r" data-step="1" data-hl="stop"><div class="tab" style="background:var(--coral)">${svg('hand')}Stop</div><p>What in this message is rushing you?</p></div>
          <div class="q glass r" data-step="2" data-hl="inv"><div class="tab" style="background:#4a3bd0">${svg('search')}Investigate</div><p>Who sent it, and is there a named person?</p></div>
          <div class="q glass r" data-step="3" data-hl="find"><div class="tab" style="background:var(--green)">${svg('globe')}Find coverage</div><p>Where would you check, and what is the original?</p></div>
        </div>`,
      notes: 'Prompts for each habit. Circular: before 6 PM today; only Registrar Office with no name; check the college website or notice board or call a known number. Health cure: who is the doctor, can you check them, check with a real doctor. Laptop scheme: the link and the deadline.\n\nEach question lights up the matching part of the message the visitor picked. Click a question to light it up again.' },
    { ch: 'DEBRIEF', name: 'Stop. Investigate. Find coverage. Then forward', pos: 'p-title', lb: 1, orbit: 1,
      cam: { p: [18, 32, 78], l: [-22, -3, 0] }, st: { calm: 1 },
      html: `<h2 class="h2 r" style="font-size:calc(var(--u)*4.4)">Stop. Investigate. Find coverage. Then forward</h2>
        <div class="shield glass r">${svg('shield')}<p>A real office will never ask for your OTP or bank details in a forward</p></div>
        <p class="thanks r">Thank you</p>
        <p class="foot r">Sources: WEF Global Risks Report 2024  |  UNESCO Media and Information Literacy</p>`,
      notes: 'Close and thank the audience.' },
  ];
  // p-qa position
  const st0 = document.createElement('style'); st0.textContent = '.p-qa{left:calc(var(--u)*6);bottom:calc(var(--u)*7);width:calc(var(--u)*70)}'; document.head.appendChild(st0);

  /* ---------------- 3D labels for the staircase ---------------- */
  const LABS = [['1', 'Stop', 'Pause for 10 seconds'], ['2', 'Investigate', 'Check who sent it'], ['3', 'Find coverage', 'Look for the same claim elsewhere']].map(([n, h, p], i) => {
    const d = document.createElement('div'); d.className = 'lab'; d.innerHTML = `<div class="n">${n}</div><h3>${h}</h3><p>${p}</p>`; $('#labels').appendChild(d);
    return { el: d, at: new T.Vector3(STAIRS[i].x, BASE + STAIRS[i].h * 0.55, SZ + 4.6) };
  });

  /* ---------------- director ---------------- */
  const P = { tricks: 0, spread: 1, calm: 0, feed: 0, qa: 0, s1: 0, s2: 0, s3: 0, f0: 0, f1: 0, f2: 0 };
  const TGT = { ...P };
  let slide = 0, stp = 0, panelEl = null, extraEl = null;
  const camFrom = { p: new T.Vector3(), l: new T.Vector3() }, camTo = { p: new T.Vector3(), l: new T.Vector3() }, camCtl = new T.Vector3(), curLook = new T.Vector3(0, 0, 0);
  let camT = 1, camDur = 1;
  camera.lookAt(curLook);
  function flyTo(c, dur) {
    camFrom.p.copy(camera.position); camFrom.l.copy(curLook);
    camTo.p.copy(V(c.p)); camTo.l.copy(V(c.l));
    const dist = camFrom.p.distanceTo(camTo.p);
    camDur = reduce ? 0.01 : dur ?? clamp(dist / 34, 1.1, 3.6);
    camCtl.copy(camFrom.p).add(camTo.p).multiplyScalar(0.5); camCtl.y += Math.min(40, dist * 0.18);
    camT = 0; if (dist > 30) whoosh();
  }
  let lastKey = '';
  const camOf = (S, st) => { if (slide === 8 && viewOverride) return camPh(viewOverride); let c = S.cam; if (S.cams) for (let i = 0; i <= st; i++) if (S.cams[i]) c = S.cams[i]; return c; };
  const total = SLIDES.reduce((a, s) => a + 1 + (s.steps || 0), 0);
  function render(changedSlide) {
    const S = SLIDES[slide];
    if (changedSlide) {
      if (panelEl) { const old = panelEl; old.classList.remove('in'); setTimeout(() => old.remove(), 800); }
      if (extraEl) { const o2 = extraEl; o2.classList.remove('in'); setTimeout(() => o2.remove(), 800); }
      panelEl = document.createElement('section'); panelEl.className = 'panel ' + S.pos; panelEl.innerHTML = S.html; $('#stage').appendChild(panelEl);
      extraEl = null; if (S.extra) { extraEl = document.createElement('div'); extraEl.className = 'panel'; extraEl.style.inset = '0'; extraEl.innerHTML = S.extra; $('#stage').appendChild(extraEl); }
      const pe = panelEl, ee = extraEl; setTimeout(() => { pe.classList.add('in'); ee && ee.classList.add('in'); }, reduce ? 0 : 650);
      document.body.classList.toggle('letterbox', !!S.lb);
      $('#chap').textContent = S.ch;
      $('#ntext').textContent = S.notes;
      Object.assign(TGT, { spread: 0, calm: 0, feed: 0, qa: 0 }, S.st || {});
      if (slide === 0) TGT.spread = 1;
      const c0 = camOf(S, stp); flyTo(c0); lastKey = JSON.stringify(c0);
      try { history.replaceState(null, '', '#slide-' + (slide + 1)); } catch (e) {}
    } else { const c1 = camOf(S, stp), k1 = JSON.stringify(c1); if (k1 !== lastKey) { flyTo(c1, slide === 1 ? 1.4 : undefined); lastKey = k1; } }
    panelEl.querySelectorAll('[data-step]').forEach((e) => e.classList.toggle('on', stp >= +e.dataset.step));
    const newest = [...panelEl.querySelectorAll('[data-hl][data-step]')].filter((e) => stp >= +e.dataset.step).pop();
    focusRow(newest || null);
    // scene state by slide/step
    TGT.tricks = slide === 1 || slide === 2 ? 1 : 0;
    TGT.f0 = slide === 1 && (stp === 1 || stp === 4) ? 1 : 0; TGT.f1 = slide === 1 && (stp === 2 || stp === 4) ? 1 : 0; TGT.f2 = slide === 1 && (stp === 3 || stp === 4) ? 1 : 0;
    if (slide === 1 && stp === 0) TGT.f0 = TGT.f1 = TGT.f2 = 0.5;
    const stairOn = (i) => (slide === 2 ? (stp >= i + 1 ? 1 : 0) : slide >= 3 && slide <= 5 ? (slide - 3 === i ? 1 : 0) : 0);
    TGT.s1 = stairOn(0); TGT.s2 = stairOn(1); TGT.s3 = stairOn(2);
    LABS.forEach((l, i) => l.el.classList.toggle('on', slide === 2 && stp >= i + 1));
    // phones
    const w = phones.w;
    w.tVis = slide === 6 ? 1 : 0;
    if (slide === 6) setPhone(w, stp === 0 ? 'lock' : stp === 1 ? 'notif' : 'chat'); else if (slide < 6) setPhone(w, 'lock');
    lightPhone(w, slide === 6 && newest ? newest.dataset.hl : null, slide === 6 ? stp : 0);
    ['laptop', 'circular', 'cure'].forEach((k, i) => {
      const ph = phones[k]; const isP = k === picked;
      ph.tVis = slide >= 8 && slide <= 9 ? (slide === 9 && !isP ? 0 : 1) : 0;
      const showSel = slide === 8 && isP && (pickedSet || stp === 6);
      ph.el.classList.toggle('sel', showSel);
      if (slide === 8) { const ns = NSTEP[k]; setPhone(ph, stp < ns ? 'lock' : stp === ns && viewOverride !== k ? 'notif' : 'chat'); }
      else if (slide === 9) setPhone(ph, 'chat'); else if (slide < 8) setPhone(ph, 'lock');
      lightPhone(ph, slide === 9 && isP && newest ? newest.dataset.hl : null, 0);
    });
    if (slide === 8) panelEl.querySelectorAll('[data-pick]').forEach((o) => { const k = o.dataset.pick; o.classList.toggle('sel', k === picked && (pickedSet || stp === 6)); o.classList.toggle('cur', k === (viewOverride || (stp >= 5 ? 'cure' : stp >= 3 ? 'circular' : 'laptop'))); });
    // HUD
    $('#cnt').textContent = String(slide + 1).padStart(2, '0') + ' / ' + String(SLIDES.length).padStart(2, '0');
    [...$('#ticks').children].forEach((b, i) => { b.classList.toggle('on', i === slide); b.classList.toggle('past', i < slide); });
  }
  function focusRow(row) {
    if (!panelEl) return;
    panelEl.querySelectorAll('[data-hl]').forEach((r) => r.classList.toggle('focus', r === row));
    const k = row && row.dataset.hl;
    if (slide === 6) lightPhone(phones.w, k, stp);
    if (slide === 9) lightPhone(phones[picked], k, 0);
  }
  const maxStep = () => SLIDES[slide].steps || 0;
  function next() { viewOverride = null; if (stp < maxStep()) { stp++; render(false); } else if (slide < SLIDES.length - 1) { slide++; stp = 0; render(true); } }
  function prev() { viewOverride = null; if (stp > 0) { stp--; render(false); } else if (slide > 0) { slide--; stp = maxStep(); render(true); } }
  function go(i) { viewOverride = null; slide = clamp(i, 0, SLIDES.length - 1); stp = 0; render(true); }
  window.deck = { next, prev, go, end: (i) => { slide = i; stp = SLIDES[i].steps || 0; render(true); } };

  /* ---------------- HUD + controls ---------------- */
  SLIDES.forEach((s, i) => { const b = document.createElement('button'); b.innerHTML = `<span>${String(i + 1).padStart(2, '0')} · ${s.name}</span>`; b.setAttribute('aria-label', `Slide ${i + 1}: ${s.name}`); b.onclick = (e) => { e.stopPropagation(); go(i); }; $('#ticks').appendChild(b); });
  const toggleNotes = () => $('#notes').classList.toggle('show');
  const full = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {} };
  const toggleSound = () => { soundOn = !soundOn; $('#bSound').classList.toggle('on', soundOn); };
  $('#bPrev').onclick = (e) => { e.stopPropagation(); prev(); };
  $('#bNext').onclick = (e) => { e.stopPropagation(); next(); };
  $('#bNotes').onclick = (e) => { e.stopPropagation(); toggleNotes(); };
  $('#bSound').onclick = (e) => { e.stopPropagation(); toggleSound(); };
  $('#bFull').onclick = (e) => { e.stopPropagation(); full(); };
  let started = false;
  addEventListener('keydown', (e) => {
    if (!started) { if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) { e.preventDefault(); begin(); } return; }
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); ac(); next(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === 'Home') go(0); else if (e.key === 'End') go(SLIDES.length - 1);
    else { const k = e.key.toLowerCase(); if (k === 'n') toggleNotes(); else if (k === 'f') full(); else if (k === 'm') toggleSound(); else if (k === 'h') document.body.classList.toggle('nohud'); }
  });
  const pickMsg = (k) => { picked = k; pickedSet = true; viewOverride = k; render(false); };
  const onPick = (ph) => pickMsg(ph.id);
  addEventListener('click', (e) => {
    if (!started) return;
    if (e.target.closest('#hud button, #notes, #boot')) return;
    const phEl = e.target.closest('.ph');
    if (phEl) {
      const ph = phones[phEl.dataset.id];
      if (slide === 8 && ph.id !== 'w') { onPick(ph); return; }
      if (e.target.closest('.notif') && ph.el.dataset.state === 'notif') { stp = Math.max(stp, 2); render(false); return; }
      return;
    }
    const op = e.target.closest('[data-pick].on'); if (op && slide === 8) { pickMsg(op.dataset.pick); return; }
    const hl = e.target.closest('[data-hl].on'); if (hl) { focusRow(hl); return; }
    ac(); next();
  });
  addEventListener('mouseover', (e) => { const r = e.target.closest('.row.on'); if (r && slide === 6) focusRow(r); });
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { ptr.x = e.clientX / innerWidth - 0.5; ptr.y = e.clientY / innerHeight - 0.5; });
  addEventListener('resize', () => { W = innerWidth; H = innerHeight; camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H); composer.setSize(W, H); css.setSize(W, H); });

  /* ---------------- film grain ---------------- */
  const gc = $('#grain'), gx = gc.getContext('2d'); gc.width = 200; gc.height = 120; const gimg = gx.createImageData(200, 120);
  const grain = () => { const d = gimg.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } gx.putImageData(gimg, 0, 0); };

  /* ---------------- loop ---------------- */
  const clock = new T.Clock(); let gtick = 0;
  const tv = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), off = new T.Vector3();
  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    const k = 1 - Math.exp(-dt * (reduce ? 50 : 2.6));
    for (const n in TGT) P[n] += (TGT[n] - P[n]) * k;
    // camera
    if (camT < 1) { camT = Math.min(1, camT + dt / camDur); }
    const e = ease(camT), u = 1 - e;
    const base = new T.Vector3(
      u * u * camFrom.p.x + 2 * u * e * camCtl.x + e * e * camTo.p.x,
      u * u * camFrom.p.y + 2 * u * e * camCtl.y + e * e * camTo.p.y,
      u * u * camFrom.p.z + 2 * u * e * camCtl.z + e * e * camTo.p.z);
    curLook.lerpVectors(camFrom.l, camTo.l, e);
    ptr.sx += (ptr.x - ptr.sx) * k; ptr.sy += (ptr.y - ptr.sy) * k;
    const S = SLIDES[slide];
    const drift = reduce ? 0 : 1;
    if (S.orbit && camT >= 1) { off.set(Math.sin(t * 0.12) * 4, Math.sin(t * 0.17) * 1.2, 0); } else off.set(Math.sin(t * 0.3) * 0.25, Math.sin(t * 0.4) * 0.18, 0);
    camera.position.copy(base).add(off.multiplyScalar(drift * clamp(camT * 1.2))).add(tv.set(ptr.sx * 1.6, -ptr.sy * 0.9, 0).multiplyScalar(drift));
    camera.lookAt(curLook);
    // world
    NET.update(dt, P, t);
    TRICKS.forEach((o, i) => { o.upd(t); const f = P['f' + i]; const tv2 = ease(clamp(P.tricks)); o.g.scale.setScalar(Math.max(0.001, (0.85 + f * 0.25) * tv2)); o.ring.scale.setScalar(Math.max(0.001, tv2)); o.g.visible = o.ring.visible = tv2 > 0.02; o.g.position.y = TY + Math.sin(t * 0.9 + i) * 0.25; o.ring.material.emissiveIntensity = 0.4 + f * 1.8; });
    STAIRS.forEach((s, i) => { const v = Math.max(0.001, ease(clamp(P['s' + (i + 1)]))); s.lift.scale.y = v; s.em.scale.setScalar(v); s.lift.visible = s.em.visible = v > 0.02; s.em.position.y = BASE + s.h * v + 4.8 + Math.sin(t + i) * 0.25; s.em.rotation.y = Math.sin(t * 0.5 + i) * 0.35; if (s.em.userData.orb) s.em.userData.orb.rotation.y = t * 0.4; if (s.em.userData.lens) s.em.userData.lens.position.x = 0.8 + Math.sin(t * 0.9) * 0.9; });
    BUBBLES.update(dt, P); QA.update(t, P);
    Object.values(phones).forEach((ph) => {
      ph.pos.lerp(ph.tPos, k); ph.rot += (ph.tRot - ph.rot) * k; ph.vis += (ph.tVis - ph.vis) * k;
      const bob = Math.sin(t * 0.8 + ph.pos.x) * 0.12;
      ph.obj.position.set(ph.pos.x, ph.pos.y + bob, ph.pos.z); ph.obj.rotation.set(0, ph.rot, 0);
      ph.body.position.copy(ph.obj.position); ph.body.rotation.copy(ph.obj.rotation);
      const on = ph.vis > 0.02; ph.el.style.display = on ? '' : 'none'; ph.el.style.opacity = ph.vis.toFixed(3); ph.body.visible = on;
      ph.body.scale.setScalar(0.9 + ph.vis * 0.1);
    });
    // labels
    LABS.forEach((l) => { tv.copy(l.at).project(camera); l.el.style.transform = `translate(${(tv.x * 0.5 + 0.5) * W}px, ${(-tv.y * 0.5 + 0.5) * H}px)`; });
    if (++gtick % 3 === 0) grain();
    composer.render(); css.render(cssScene, camera);
  }

  /* ---------------- boot → begin ---------------- */
  renderer.compile(scene, camera);
  step(100, 'READY');
  const h = /slide-(\d+)/.exec(location.hash);
  if (h) slide = clamp(+h[1] - 1, 0, SLIDES.length - 1);
  camera.position.set(0, 70, 150); curLook.set(0, 0, 0); camFrom.p.copy(camera.position); camFrom.l.copy(curLook); camTo.p.copy(camera.position); camTo.l.copy(curLook);
  loop();
  const btn = $('#startBtn'); btn.style.display = 'block'; btn.focus();
  function begin() {
    if (started) return; started = true; ac();
    $('#boot').classList.add('gone'); $('#black').style.opacity = 0; document.body.classList.add('started');
    render(true);
  }
  btn.onclick = (e) => { e.stopPropagation(); begin(); };
  $('#black').style.opacity = 0.0001;
  if (/[?&]auto/.test(location.search)) begin();
})();

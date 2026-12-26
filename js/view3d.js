/* Khối 3D (Three.js). Khối con không bao giờ di chuyển thật: xoay xong thì
   trả lớp về góc 0 và tô lại màu theo trạng thái, nên không tích luỹ sai số. */
(function (R) {
  'use strict';
  const COLORS = { U: '#ffd21a', R: '#ff7a12', F: '#12a150', D: '#fbfbf8', L: '#d3202f', B: '#1c5fe0' };
  R.COLORS = COLORS;
  const HIDDEN = '#4a4f5c';
  const HOME = { theta: 0.56, phi: 0.5 };
  R.createView = function (host, hooks) {
    const T = THREE, scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.1, 100);
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Khối Rubik 3D. Kéo chuột trái trên khối để xoay lớp, kéo chuột phải để đổi góc nhìn, bấm chuột giữa để về góc chuẩn.');
    host.appendChild(canvas);
    scene.add(new T.HemisphereLight(0xffffff, 0x8890a8, 0.85));
    const sun = new T.DirectionalLight(0xffffff, 0.55);
    scene.add(sun);
    const hex = (c) => new T.Color(c).convertSRGBToLinear();

    const round = (w, r) => {
      const h = w / 2, s = new T.Shape();
      s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0);
      s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2);
      s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI);
      s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
      return s;
    };
    const bevel = 0.05;
    const body = new T.ExtrudeGeometry(round(0.98 - 2 * bevel, 0.06), { depth: 0.98 - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 4 });
    body.center();
    const plate = new T.ExtrudeGeometry(round(0.8, 0.13), { depth: 0.012, bevelSize: 0.018, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 6 });
    const plastic = new T.MeshStandardMaterial({ color: hex('#15171c'), roughness: 0.55 });
    const palette = {};
    for (const k in COLORS) palette[k] = new T.MeshStandardMaterial({ color: hex(COLORS[k]), roughness: 0.38 });
    palette.none = new T.MeshStandardMaterial({ color: hex(HIDDEN), roughness: 0.7 });

    const root = new T.Group(); scene.add(root); // cả khối và bóng, để trượt ra/vào khi đổi thế
    // Đánh dấu vùng khối trên màn hình để bàn tay biết chỗ nào đang che khối
    for (const m of [plastic, ...Object.values(palette)]) Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp });

    const cubies = [], stickers = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const pivot = new T.Group(), m = new T.Mesh(body, plastic);
      m.position.set(x, y, z); pivot.add(m); root.add(pivot);
      cubies.push({ pivot, pos: [x, y, z] });
    }
    R.facelets.forEach((f, i) => {
      const m = new T.Mesh(plate, palette.none), n = new T.Vector3(...f.normal);
      m.position.set(...f.pos).addScaledVector(n, 0.49);
      m.lookAt(m.position.clone().add(n));
      cubies.find((c) => c.pos.join() === f.pos.join()).pivot.add(m);
      stickers[i] = m;
    });

    // Bóng dưới khối
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const g = sc.getContext('2d'), grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,.42)'); grad.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const shadow = new T.Mesh(new T.PlaneGeometry(4.9, 4.9), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.62; root.add(shadow);

    const hands = R.createHands(T, root);

    // Mũi tên chỉ nước kế tiếp: dải cong ôm quanh lớp cần xoay
    const arrow = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }));
    arrow.visible = false; scene.add(arrow);
    let hint = null;
    const PLANE = [[1, 2, 0], [2, 0, 1], [0, 1, 2]];
    function drawArrow() {
      arrow.visible = !!hint;
      if (!hint) return;
      const [u, v, w] = PLANE[hint.axis], mid = hint.layers.reduce((a, b) => a + b, 0) / hint.layers.length;
      const cam = [camera.position.x, camera.position.y, camera.position.z];
      const facing = Math.atan2(cam[v], cam[u]), dir = -Math.sign(hint.turns), span = Math.abs(hint.turns) === 2 ? 2.3 : 1.35;
      const verts = [], N = 28, rad = 2.3, half = hint.layers.length === 3 ? 0.2 : 0.09, head = 0.3;
      const pt = (a, off) => { const p = [0, 0, 0]; p[u] = rad * Math.cos(a); p[v] = rad * Math.sin(a); p[w] = mid + off; return p; };
      const a0 = facing - dir * span / 2, a1 = facing + dir * (span / 2 - head);
      for (let i = 0; i < N; i++) {
        const a = a0 + (a1 - a0) * i / N, b = a0 + (a1 - a0) * (i + 1) / N;
        verts.push(...pt(a, -half), ...pt(b, -half), ...pt(b, half), ...pt(a, -half), ...pt(b, half), ...pt(a, half));
      }
      verts.push(...pt(a1, -half * 2.4), ...pt(a1 + dir * head, 0), ...pt(a1, half * 2.4));
      arrow.geometry.dispose();
      arrow.geometry = new T.BufferGeometry();
      arrow.geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    }

    // Camera
    let theta = HOME.theta, phi = HOME.phi, dist = 12, dirty = true, back = false, tween = null;
    function place() {
      const t = theta, p = phi;
      camera.position.set(dist * Math.cos(p) * Math.sin(t), dist * Math.sin(p), dist * Math.cos(p) * Math.cos(t));
      camera.lookAt(0, 0, 0);
      sun.position.copy(camera.position).add(new T.Vector3(-3, 7, 0));
      shadow.visible = p > 0.05;
      dirty = true;
    }
    function glide(t1, p1) {
      const t0 = theta, p0 = phi, start = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260;
      tween = (now) => { const k = Math.min(1, (now - start) / dur), e = 1 - (1 - k) ** 3; theta = t0 + (t1 - t0) * e; phi = p0 + (p1 - p0) * e; place(); if (k === 1) tween = null; };
    }
    function resize() {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const half = Math.tan((camera.fov * Math.PI) / 360);
      dist = (hands.root.visible && h > 260 ? 3.3 : 2.85) / Math.sin(Math.atan(half * Math.min(1, camera.aspect)));
      camera.updateProjectionMatrix(); place();
    }
    new ResizeObserver(resize).observe(host);

    // Xoay lớp
    let active = null, anim = null, stop = null;
    const inLayer = (c, axis, layers) => layers.includes(c.pos[axis]);
    function setAngle(axis, layers, angle) {
      for (const c of cubies) { c.pivot.rotation.set(0, 0, 0); if (layers && inLayer(c, axis, layers)) c.pivot.rotation[['x', 'y', 'z'][axis]] = angle; }
      hands.turn(axis, layers, angle);
      dirty = true;
    }
    function turn(axis, layers, from, to, dur) {
      return new Promise((done) => {
        const start = performance.now();
        // Tab ẩn thì rAF dừng, nên luôn có hẹn giờ để kết thúc.
        const finish = () => { if (!anim) return; clearTimeout(timer); anim = null; stop = null; setAngle(axis, layers, to); done(); };
        stop = finish;
        const timer = setTimeout(finish, dur + 120);
        anim = (now) => { const k = Math.min(1, Math.max(0, (now - start) / dur)); setAngle(axis, layers, from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2)); if (k === 1) finish(); };
      });
    }
    function paint(state, mask) {
      setAngle(0, null, 0);
      state.forEach((id, p) => (stickers[p].material = !mask || mask.has(id) ? palette[R.colorOf(id)] : palette.none));
      dirty = true;
    }

    /** Đổi sang một thế khối khác: khối cũ trượt ra bên trái, khối mới trượt vào từ bên phải. */
    function swap(state, mask) {
      return new Promise((done) => {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dur = 560, start = performance.now();
        const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const far = dist * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect + 3.4;
        let painted = false;
        const shift = (x) => {
          if (calm) canvas.style.opacity = 1 - Math.abs(x);
          else root.position.copy(right).multiplyScalar(x * far);
          dirty = true;
        };
        const show = () => { if (!painted) { painted = true; paint(state, mask); } };
        const finish = () => { if (stop !== finish) return; clearTimeout(timer); anim = null; stop = null; show(); shift(0); done(); };
        const timer = setTimeout(finish, dur + 120);
        stop = finish;
        anim = (now) => {
          const k = Math.min(1, Math.max(0, (now - start) / dur));
          if (k < 0.45) shift(-((k / 0.45) ** 2));
          else { show(); shift((1 - (k - 0.45) / 0.55) ** 3); }
          if (k === 1) finish();
        };
      });
    }

    // Chuột trái xoay lớp, chuột phải đổi góc nhìn, chuột giữa về góc chuẩn.
    // Màn hình cảm ứng không có chuột phải nên kéo ngoài khối vẫn đổi góc nhìn.
    const ray = new T.Raycaster(), box = new T.Mesh(new T.BoxGeometry(3, 3, 3)), ndc = new T.Vector2();
    const project = (v) => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * canvas.clientWidth, (1 - p.y) / 2 * canvas.clientHeight]; };
    box.updateMatrixWorld();
    canvas.addEventListener('pointerdown', (e) => {
      if (active) return;
      if (e.button === 1) { e.preventDefault(); hooks.onHome(); return; }
      const r = canvas.getBoundingClientRect();
      ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(box)[0], orbit = e.button === 2 || (e.pointerType === 'touch' && !hit);
      if (!orbit && (!hit || e.button !== 0)) return;
      tween = orbit ? null : tween;
      canvas.setPointerCapture(e.pointerId);
      active = { id: e.pointerId, x: e.clientX, y: e.clientY, theta, phi, hit: !orbit && !hooks.busy() && hit, orbit };
      if (orbit) canvas.style.cursor = 'move';
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!active) {
        if (e.pointerType === 'mouse') { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, camera); canvas.style.cursor = ray.intersectObject(box).length ? 'grab' : 'default'; }
        return;
      }
      if (e.pointerId !== active.id) return;
      const dx = e.clientX - active.x, dy = e.clientY - active.y;
      if (active.orbit) { theta = active.theta - dx * 0.009; phi = Math.max(-1.35, Math.min(1.35, active.phi + dy * 0.009)); place(); return; }
      if (!active.hit) return;
      if (!active.turn) {
        if (Math.hypot(dx, dy) < 7) return;
        const p = active.hit.point, n = active.hit.face.normal, o = project(p);
        let best = null;
        for (let i = 0; i < 3; i++) {
          const t = new T.Vector3().setComponent(i, 1);
          if (Math.abs(n.dot(t)) > 0.5) continue;
          const q = project(p.clone().add(t)), sx = q[0] - o[0], sy = q[1] - o[1], len = Math.hypot(sx, sy) || 1;
          const score = Math.abs(dx * sx + dy * sy) / len;
          if (!best || score > best.score) best = { t, sx: sx / len, sy: sy / len, len, score };
        }
        const a = n.clone().cross(best.t), axis = [a.x, a.y, a.z].findIndex((v) => Math.abs(v) > 0.5), sign = Math.sign(a.getComponent(axis));
        const layer = Math.max(-1, Math.min(1, Math.round(p.getComponent(axis))));
        const layers = hooks.layersFor(axis, [layer]);
        active.turn = { axis, layers, k: sign / (best.len * 1.35), sx: best.sx, sy: best.sy, angle: 0 };
        arrow.visible = false;
      }
      const t = active.turn;
      t.angle = Math.max(-Math.PI, Math.min(Math.PI, (dx * t.sx + dy * t.sy) * t.k));
      setAngle(t.axis, t.layers, t.angle);
    });
    const release = (e) => {
      if (!active || e.pointerId !== active.id) return;
      const t = active.turn; active = null;
      if (!t) return;
      let q = Math.round(t.angle / (Math.PI / 2));
      if (!q && Math.abs(t.angle) > 0.35) q = Math.sign(t.angle);
      hooks.onDrag(t.axis, t.layers, -q, e.type === 'pointercancel' ? 0 : t.angle);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // chặn tự cuộn

    (function loop(now) {
      requestAnimationFrame(loop);
      if (tween) tween(now);
      if (anim) anim(now);
      if (hands.root.visible && hands.update()) dirty = true;
      if (!dirty) return;
      dirty = false;
      if (!anim && !(active && active.turn)) drawArrow(); else arrow.visible = false;
      renderer.render(scene, camera);
    })(performance.now());
    resize();
    return {
      turn, paint, swap, setAngle, stop: () => stop && stop(),
      dragging: () => !!(active && active.turn),
      showHands(on) { hands.root.visible = on; if (on) hands.update(); resize(); },
      handsShown: () => hands.root.visible,
      setHands(...a) { hands.set(...a); dirty = true; },
      setHint(m) { hint = m; dirty = true; },
      reset() { back = false; glide(HOME.theta, HOME.phi); },
      flip() { back = !back; back ? glide(HOME.theta + Math.PI, -HOME.phi) : glide(HOME.theta, HOME.phi); return back; },
      project: (x, y, z) => { const r = canvas.getBoundingClientRect(), p = project(new T.Vector3(x, y, z)); return [p[0] + r.left, p[1] + r.top]; },
    };
  };

  /* Hình nhỏ cho thẻ trường hợp */
  const pal = (id, mask) => (!mask || mask.has(id) ? COLORS[R.colorOf(id)] : '#b9bec9');
  R.diagram = function (state, kind, mask) {
    if (kind === 'iso') {
      let out = '';
      R.facelets.forEach((f, i) => {
        if (!'UFR'.includes(f.face)) return;
        const c = f.pos.map((v, k) => v + f.normal[k] * 0.5), t = [0, 1, 2].filter((k) => !f.normal[k]);
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = [...c]; p[t[0]] += a * 0.45; p[t[1]] += b * 0.45; return `${((p[0] - p[2]) * 0.87).toFixed(2)},${((p[0] + p[2]) * 0.5 - p[1]).toFixed(2)}`; });
        out += `<polygon points="${pts.join(' ')}" fill="${pal(state[i], mask)}"/>`;
      });
      return `<svg viewBox="-2.8 -3.2 5.6 6.4" aria-hidden="true"><path d="M0-3.05 2.68-1.5V1.52L0 3.05-2.68 1.52V-1.5Z" fill="#15171c" stroke="#15171c" stroke-width=".12" stroke-linejoin="round"/>${out}</svg>`;
    }
    const yellowOnly = kind === 'top';
    const fill = (id) => (yellowOnly ? (R.colorOf(id) === 'U' ? COLORS.U : '#b9bec9') : pal(id, mask));
    let out = '';
    R.facelets.forEach((f, i) => {
      const [x, y, z] = f.pos;
      if (f.face === 'U') out += `<rect x="${x - 0.45}" y="${z - 0.45}" width=".9" height=".9" rx=".12" fill="${fill(state[i])}"/>`;
      else if (y === 1 && f.face !== 'D') {
        if (yellowOnly && R.colorOf(state[i]) !== 'U') return;
        const [nx, , nz] = f.normal, w = nx ? 0.26 : 0.8, h = nx ? 0.8 : 0.26;
        out += `<rect x="${x + nx * 0.76 - w / 2}" y="${z + nz * 0.76 - h / 2}" width="${w}" height="${h}" rx=".08" fill="${fill(state[i])}" ${'stroke="#15171c" stroke-width=".05"'}/>`;
      }
    });
    return `<svg viewBox="-2.05 -2.05 4.1 4.1" aria-hidden="true"><rect x="-1.56" y="-1.56" width="3.12" height="3.12" rx=".2" fill="#15171c"/>${out}</svg>`;
  };
})((globalThis.Rubik = globalThis.Rubik || {}));

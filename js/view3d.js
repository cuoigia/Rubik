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
    canvas.dataset.trLabel = 'Khối Rubik 3D. Kéo chuột trái trên khối để xoay lớp, kéo chuột phải để đổi góc nhìn, bấm chuột giữa để về góc chuẩn.';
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

    // Các viên không phải mục tiêu lùi về phía sau
    const dim = {};
    for (const k in palette) { dim[k] = palette[k].clone(); dim[k].color.lerp(hex('#15171c'), 0.62); }

    const root = new T.Group(); scene.add(root); // cả khối và bóng, để trượt ra/vào khi đổi thế
    // Đánh dấu vùng khối trên màn hình để bàn tay biết chỗ nào đang che khối
    for (const m of [plastic, ...Object.values(palette), ...Object.values(dim)]) Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp });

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

    /* Mục đích của công thức: khung liền quanh viên mục tiêu (đi theo viên), khung nét đứt ở ô đích,
       đường cong nối hai nơi. Phần bị khối che vẫn hiện mờ. */
    const goalMat = {};
    for (const [k, color] of [['aim', '#ffffff'], ['done', '#4dff9a'], ['ink', '#14171f']]) {
      const base = { color: hex(color), side: T.DoubleSide };
      goalMat[k] = [new T.MeshBasicMaterial(base), new T.MeshBasicMaterial({ ...base, transparent: true, opacity: 0.38, depthFunc: T.GreaterDepth, depthWrite: false })];
    }
    const both = (geo, parent) => goalMat.aim.map((mat, k) => { const m = new T.Mesh(geo, mat); m.renderOrder = k; m.visible = false; parent.add(m); return m; });
    const frame = (() => { const s = round(0.98, 0.12); s.holes.push(round(0.81, 0.13)); return new T.ShapeGeometry(s, 5); })();
    const dashes = (() => {
      const v = [], rect = (x0, y0, x1, y1) => v.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0), a = 0.49, b = 0.39;
      for (const c of [-0.36, 0, 0.36]) for (const s of [-1, 1]) { rect(c - 0.11, s * a, c + 0.11, s * b); rect(s * a, c - 0.11, s * b, c + 0.11); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(v, 3)); return geo;
    })();
    const goalRoot = new T.Group(); root.add(goalRoot);
    const marks = stickers.map((m) => { const g = new T.Group(); g.position.z = 0.036; m.add(g); return both(frame, g); });
    const slots = R.facelets.map((f) => { const g = new T.Group(), n = new T.Vector3(...f.normal); g.position.set(...f.pos).addScaledVector(n, 0.55); g.lookAt(g.position.clone().add(n)); goalRoot.add(g); return both(dashes, g); });
    const paths = new T.Group(); goalRoot.add(paths);
    function drawPath(from, to) {
      const a = new T.Vector3(...from), b = new T.Vector3(...to), r = Math.max(...from.map(Math.abs)) && a.length() + 0.5, u = a.clone().normalize(), w = b.clone().normalize(), pts = [], N = 26, flat = from[1] === 1 && to[1] === 1 && from.join() !== to.join();
      if (u.distanceTo(w) < 0.01) { // lật hoặc xoay tại chỗ: vòng tròn hở quanh viên
        const e = new T.Vector3(0, 1, 0).cross(u).normalize(), f = u.clone().cross(e);
        for (let i = 0; i <= N; i++) { const t = -2.4 + 4.8 * i / N; pts.push(u.clone().multiplyScalar(r + 0.12).addScaledVector(e, 0.42 * Math.cos(t)).addScaledVector(f, 0.42 * Math.sin(t))); }
      } else if (flat) { // hai viên cùng ở tầng trên: vẽ ngay trên mặt trên như sơ đồ PLL
        const p = new T.Vector3(from[0], 1.68, from[2]), d = new T.Vector3(to[0], 1.68, to[2]).sub(p), len = d.length(), side = new T.Vector3(d.z, 0, -d.x).normalize();
        d.setLength(len - 0.3); p.addScaledVector(d, 0.15 / len);
        for (let i = 0; i <= N; i++) { const t = i / N; pts.push(p.clone().addScaledVector(d, t).addScaledVector(side, 0.17 * Math.sin(Math.PI * t))); }
      } else {
        let axis = u.clone().cross(w);
        if (axis.length() < 0.01) axis = Math.abs(u.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0).cross(u);
        axis.normalize();
        const angle = u.angleTo(w);
        // Lệch sang một bên để hai viên đổi chỗ cho nhau có hai đường riêng
        for (let i = 0; i <= N; i++) { const t = i / N, h = Math.sin(Math.PI * t); pts.push(u.clone().applyAxisAngle(axis, angle * t).multiplyScalar(r + 0.45 * h).addScaledVector(axis, 0.24 * h)); }
      }
      const tip = pts[N], dir = tip.clone().sub(pts[N - 3]).normalize(), curve = new T.CatmullRomCurve3(pts.slice(0, N - 1));
      const cone = new T.ConeGeometry(flat ? 0.12 : 0.15, flat ? 0.28 : 0.34, 14); cone.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir))); cone.translate(...tip.clone().addScaledVector(dir, -0.12).toArray());
      for (const geo of [new T.TubeGeometry(curve, 36, flat ? 0.035 : 0.045, 8), cone, new T.SphereGeometry(flat ? 0.07 : 0.1, 14, 10).translate(...pts[0].toArray())]) both(geo, paths).forEach((m, k) => { m.visible = true; if (flat) m.material = goalMat.ink[k]; });
    }
    let look = null, painted = [null, null];
    /** o: {ids, slots, paths:[[từ, đến]], bright, done} hoặc null */
    function setIntent(o) {
      look = o;
      paths.children.forEach((m) => m.geometry.dispose()); paths.clear();
      slots.forEach((g, p) => g.forEach((m) => (m.visible = !!o && !o.done && o.slots.includes(p))));
      if (o && !o.done) o.paths.forEach(([a, b]) => drawPath(R.facelets[a].pos, R.facelets[b].pos));
      colour();
    }
    function colour() {
      const [state, mask] = painted;
      if (!state) return;
      state.forEach((id, p) => {
        const on = !!look && look.ids.includes(id), k = !mask || mask.has(id) ? R.colorOf(id) : 'none';
        stickers[p].material = (look && !look.done && !on && !look.bright.has(id) ? dim : palette)[k];
        marks[p].forEach((m, i) => { m.visible = on; m.material = goalMat[look && look.done ? 'done' : 'aim'][i]; });
      });
      dirty = true;
    }

    // Camera
    let theta = HOME.theta, phi = HOME.phi, dist = 12, dirty = true, back = false, tween = null, homePhi = HOME.phi, goalPos = null;
    function place() {
      const t = theta, p = phi;
      camera.position.set(dist * Math.cos(p) * Math.sin(t), dist * Math.sin(p), dist * Math.cos(p) * Math.cos(t));
      camera.lookAt(0, 0, 0);
      sun.position.copy(camera.position).add(new T.Vector3(-3, 7, 0));
      shadow.visible = p > 0.05;
      dirty = true;
    }
    function glide(t1, p1) {
      goalPos = [t1, p1];
      const t0 = theta, p0 = phi, start = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260;
      tween = (now) => { const k = Math.min(1, (now - start) / dur), e = 1 - (1 - k) ** 3; theta = t0 + (t1 - t0) * e; phi = p0 + (p1 - p0) * e; place(); if (k === 1) tween = null; };
    }
    /** Bước tầng vàng cần nhìn từ trên xuống. Chỉ tự đổi khi người dùng đang ở góc chuẩn. */
    function lookDown(on) {
      const phi1 = on ? 0.88 : HOME.phi, [t, p] = tween ? goalPos : [theta, phi], atHome = !back && Math.abs(t - HOME.theta) < 0.01 && Math.abs(p - homePhi) < 0.01;
      if (phi1 === homePhi) return;
      homePhi = phi1; if (atHome) glide(HOME.theta, homePhi);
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
      // Xoay cả khối thì ô đích đi cùng khối
      goalRoot.rotation.set(0, 0, 0); if (layers && layers.length === 3) goalRoot.rotation[['x', 'y', 'z'][axis]] = angle;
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
      painted = [state, mask]; colour();
    }

    /** Đổi sang một thế khối khác: khối cũ trượt ra bên trái, khối mới trượt vào từ bên phải. */
    function swap(state, mask) {
      return new Promise((done) => {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dur = 560, start = performance.now();
        const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const far = dist * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect + 3.4;
        let shown = false;
        const shift = (x) => {
          if (calm) canvas.style.opacity = 1 - Math.abs(x);
          else root.position.copy(right).multiplyScalar(x * far);
          dirty = true;
        };
        const show = () => { if (!shown) { shown = true; paint(state, mask); } };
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
      renderer.render(scene, camera);
    })(performance.now());
    resize();
    return {
      turn, paint, swap, setAngle, stop: () => stop && stop(),
      dragging: () => !!(active && active.turn),
      showHands(on) { hands.root.visible = on; if (on) hands.update(); resize(); },
      handsShown: () => hands.root.visible,
      setHands(...a) { hands.set(...a); dirty = true; },
      setIntent,
      intent: () => look,
      lookDown,
      reset() { back = false; glide(HOME.theta, homePhi); },
      flip() { back = !back; back ? glide(HOME.theta + Math.PI, -HOME.phi) : glide(HOME.theta, homePhi); return back; },
      project: (x, y, z) => { const r = canvas.getBoundingClientRect(), p = project(new T.Vector3(x, y, z)); return [p[0] + r.left, p[1] + r.top]; },
    };
  };

  /* Hình nhỏ cho thẻ trường hợp */
  const pal = (id, mask) => (!mask || mask.has(id) ? COLORS[R.colorOf(id)] : '#b9bec9');
  // look: phần cần nhìn để nhận ra hình ở tầng trên: 'edges' hoặc 'corners'. Phần còn lại tô tối, không vẽ vạch bên.
  const seen = (look, [x, , z]) => !look || (!x && !z) || (look === 'edges' ? !x !== !z : x && z);
  R.diagram = function (state, kind, mask, look) {
    if (kind === 'left') return R.diagram(R.apply(state, "y'"), 'iso', mask); // mặt trái quay ra phía nhìn thấy
    if (kind === 'place') {
      // Viên nào đã đúng chỗ (dấu tích), viên nào chưa (dấu nhân), góc trước trái cần đi đâu (mũi tên). Viên cần nhìn để xám vì màu nào cũng cùng một cách làm; các ô khác tô màu như khối thật.
      // Khối nhìn từ trên, hơi lệch phải: xoay 25°, ngả 55°
      // Chỗ đúng tính theo các tâm đang nằm đâu, vì thế mẫu có thể đã xoay cả khối
      const centres = R.facelets.map((f, i) => ({ f, was: R.facelets[state[i]].pos })).filter(({ f }) => f.pos.filter((v) => v).length === 1);
      const place = (pos) => [0, 1, 2].map((k) => centres.reduce((sum, { f, was }) => sum + (was.some((v, j) => v && v === pos[j]) ? f.pos[k] : 0), 0));
      const cells = R.facelets.map((f, i) => ({ f, i })).filter(({ f }) => f.face === 'U').map(({ f, i }) => {
        const [x, , z] = f.pos, home = place(R.facelets[state[i]].pos);
        return { i, x, z, home, on: seen(look, f.pos), mid: !x && !z, ok: home.every((v, k) => v === f.pos[k]) };
      });
      const rest = (c, i) => (look === 'edges' && c.x && c.z ? '#3d424e' : COLORS[R.colorOf(state[i])]); // khi khớp cạnh, góc không liên quan
      const at = cells.find((c) => c.x === -1 && c.z === 1), go = look === 'corners' && !at.ok && cells.some((c) => c.on && !c.mid && c.ok);
      const mark = (c) => (c.ok ? `<path d="M${c.x - 0.24} ${c.z + 0.02}l.17.18.31-.38" stroke="#0b7a3b"/>` : go ? '' : `<path d="M${c.x - 0.18} ${c.z - 0.18}l.36.36m0-.36l-.36.36" stroke="#8a2b2f"/>`);
      let out = cells.map((c) => `<rect x="${c.x - 0.45}" y="${c.z - 0.45}" width=".9" height=".9" rx=".12" fill="${c.on && !c.mid ? '#b9bec9' : rest(c, c.i)}"/>${c.on && !c.mid ? mark(c) : ''}`).join('');
      if (go) {
        const dx = at.home[0] - at.x, dz = at.home[2] - at.z, n = Math.hypot(dx, dz), u = dx / n, v = dz / n, ex = at.home[0] + u * 0.2, ez = at.home[2] + v * 0.2;
        const d = `M${at.x} ${at.z}L${ex.toFixed(2)} ${ez.toFixed(2)}M${(ex - u * 0.5 - v * 0.4).toFixed(2)} ${(ez - v * 0.5 + u * 0.4).toFixed(2)}L${ex.toFixed(2)} ${ez.toFixed(2)}L${(ex - u * 0.5 + v * 0.4).toFixed(2)} ${(ez - v * 0.5 - u * 0.4).toFixed(2)}`;
        out += `<path d="${d}" stroke="#15171c" stroke-width=".42"/><path d="${d}" stroke="#fff"/><circle cx="${at.x}" cy="${at.z}" r=".2" fill="#fff" stroke="#15171c" stroke-width=".1"/>`;
      }
      const [ca, sa, cb, sb] = [0.906, 0.423, 0.574, 0.819], flat = (a) => a.map((v) => v.toFixed(3)).join(' ');
      const sides = R.facelets.map((f, i) => {
        if (!'FR'.includes(f.face)) return '';
        const [x, y, z] = f.pos, top = y === 1, lit = top && seen(look, f.pos);
        return `<rect x="${(f.face === 'F' ? x : -z) - 0.45}" y="${-y - 0.45}" width=".9" height=".9" rx=".12" fill="${lit ? '#b9bec9' : top ? rest({ x, z }, i) : COLORS[R.colorOf(state[i])]}" data-f="${f.face}"/>`;
      });
      const face = (n) => sides.filter((s) => s.includes(`data-f="${n}"`)).join('').replace(/ data-f="."/g, ''), plate = '<rect x="-1.54" y="-1.54" width="3.08" height="3.08" rx=".12" fill="#15171c"/>';
      return `<svg class="big" viewBox="-2.1 -2.55 4.2 5.1" aria-hidden="true" fill="none" stroke-width=".24" stroke-linecap="round" stroke-linejoin="round"><g transform="matrix(${flat([ca, sa * sb, 0, cb, -1.5 * sa, 1.5 * ca * sb])})">${plate}${face('F')}</g><g transform="matrix(${flat([sa, -ca * sb, 0, cb, 1.5 * ca, 1.5 * sa * sb])})">${plate}${face('R')}</g><g transform="matrix(${flat([ca, sa * sb, -sa, ca * sb, 0, -1.5 * cb])})">${plate}${out}</g></svg>`;
    }
    if (kind === 'six') {
      // Mặt trên và hai cạnh đáy trước, sau: cạnh sai chiều tô đậm
      const cell = (x, y, bad, soft) => `<rect x="${x - 0.45}" y="${y - 0.45}" width=".9" height=".9" rx=".12" fill="${bad ? '#e5484d' : soft ? '#4a4f5c' : COLORS.U}"/>`, bad = (n) => !'UD'.includes(R.colorOf(state[R.spot(n)[0]]));
      const top = [[0, 0, 0, 1], [0, 1, 'UF'], [1, 0, 'UR'], [0, -1, 'UB'], [-1, 0, 'UL'], [1, 1, 0, 1], [1, -1, 0, 1], [-1, 1, 0, 1], [-1, -1, 0, 1]].map(([x, y, n, soft]) => cell(x, y, n && bad(n), soft)).join('');
      return `<svg viewBox="-2.75 -2.75 5.5 5.5" aria-hidden="true"><rect x="-1.56" y="-1.56" width="3.12" height="3.12" rx=".2" fill="#15171c"/>${top}${[['DF', 2.2], ['DB', -2.2]].map(([n, y]) => `<rect x="-.56" y="${y - 0.5}" width="1.12" height="1" rx=".2" fill="#15171c"/>${cell(0, y, bad(n))}`).join('')}</svg>`;
    }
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
      const [x, y, z] = f.pos, on = seen(look, f.pos);
      if (f.face === 'U') out += `<rect x="${x - 0.45}" y="${z - 0.45}" width=".9" height=".9" rx=".12" fill="${on ? fill(state[i]) : '#3d424e'}"/>`;
      else if (y === 1 && f.face !== 'D') {
        if (!on || (yellowOnly && look === 'edges')) return; // hình của cạnh chỉ cần nhìn mặt trên
        if (yellowOnly && R.colorOf(state[i]) !== 'U') return;
        const [nx, , nz] = f.normal, w = nx ? 0.26 : 0.8, h = nx ? 0.8 : 0.26;
        out += `<rect x="${x + nx * 0.76 - w / 2}" y="${z + nz * 0.76 - h / 2}" width="${w}" height="${h}" rx=".08" fill="${fill(state[i])}" ${'stroke="#15171c" stroke-width=".05"'}/>`;
      }
    });
    return `<svg viewBox="-2.05 -2.05 4.1 4.1" aria-hidden="true"><rect x="-1.56" y="-1.56" width="3.12" height="3.12" rx=".2" fill="#15171c"/>${out}</svg>`;
  };
})((globalThis.Rubik = globalThis.Rubik || {}));

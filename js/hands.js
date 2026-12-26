/* Tay và ngón: (1) chọn ngón cho từng nước sao cho ít phải đổi thế cầm nhất,
   (2) dựng hai bàn tay 3D ôm khối và chuyển động theo lớp đang xoay. */
(function (R) {
  'use strict';
  /* Thế cổ tay: -1 ngón cái ở đáy, 0 ngón cái ở mặt trước, 1 ngón cái ở trên.
     R và L' đưa ngón cái đi lên (+1), R' và L đưa xuống (-1). */
  const NAME = { thumb: 'ngón cái', index: 'ngón trỏ', middle: 'ngón giữa', ring: 'ngón áp út', pinky: 'ngón út' };
  const SIDE = { R: 'phải', L: 'trái' };
  const THUMB = { '-1': 'ở đáy', 0: 'ở mặt trước', 1: 'ở mặt trên' };
  // Điểm ngón chạm vào lớp lúc bắt đầu, theo toạ độ khối (nửa cạnh = 1,5).
  const T = 1.78;
  // [tay, các ngón (ngón thứ hai dùng cho nửa sau của nước 180°), điểm chạm, giá]. Khoá: chữ + chiều.
  const pullTop = (z) => (s) => [-0.45 * s, T, z], pullBack = (y) => (s) => [-0.45 * s, y, -T];
  const TRICKS = {
    'U+': [['R', ['index', 'middle'], pullBack(1), 0], ['L', ['index', 'middle'], () => [-T, 1, 0.7], 0.6]],
    'U-': [['L', ['index', 'middle'], pullBack(1), 0], ['R', ['index', 'middle'], () => [T, 1, 0.7], 0.6]],
    'D+': [['L', ['ring', 'pinky'], pullBack(-1), 0]], 'D-': [['R', ['ring', 'pinky'], pullBack(-1), 0]],
    'E+': [['L', ['middle', 'ring'], pullBack(0), 0]], 'E-': [['R', ['middle', 'ring'], pullBack(0), 0]],
    'F+': [['R', ['index', 'middle'], pullTop(1), 0]], 'F-': [['L', ['index', 'middle'], pullTop(1), 0]],
    'S+': [['R', ['index', 'middle'], pullTop(0), 0]], 'S-': [['L', ['index', 'middle'], pullTop(0), 0]],
    'B+': [['L', ['index', 'middle'], pullTop(-1), 0]], 'B-': [['R', ['index', 'middle'], pullTop(-1), 0]],
    'M-': [['L', ['ring', 'middle'], () => [0, 0.7, -T], 0], ['R', ['ring', 'middle'], () => [0, 0.7, -T], 0.1]],
    'M+': [['L', ['ring', 'middle'], () => [0, -1.1, -T], 0], ['R', ['ring', 'middle'], () => [0, -1.1, -T], 0.1]],
  };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  function options(token) {
    const m = R.move(token), c = token[0], up = c.toUpperCase(), half = Math.abs(m.turns) === 2, out = [];
    if (R.isRotation(token)) return [{ turns: m.turns, free: true, act: { type: 'both' }, cost: 0, text: 'Hai tay xoay cả khối rồi cầm lại' }];
    const dirs = half ? [1, -1] : [Math.sign(m.turns)]; // chiều quanh trục dương
    for (const d of dirs) {
      const turns = d * Math.abs(m.turns);
      if (up === 'R' || up === 'L') {
        out.push({ turns, hand: up, delta: turns, cost: d === Math.sign(m.turns) ? 0 : 0.05, act: { type: 'wrist', hand: up }, text: `Cổ tay ${SIDE[up]} xoay ${d > 0 ? 'lên' : 'xuống'}${half ? ', nửa vòng' : ''}` });
        continue;
      }
      const sign = R.move(up).turns * d > 0 ? '+' : '-';
      for (const [hand, fingers, at, cost] of TRICKS[up + sign]) {
        const use = half ? fingers : fingers.slice(0, 1), push = cost >= 0.5;
        out.push({ turns, hand, delta: 0, cost: cost + (half && sign === '-' && up !== 'M' ? 0.05 : 0) + (half && sign === '+' && up === 'M' ? 0.05 : 0),
          act: { type: 'finger', hand, fingers: use, at: at(hand === 'R' ? -1 : 1) },
          text: half ? `${cap(NAME[use[0]])} rồi ${NAME[use[1]]} ${SIDE[hand]}, búng liền hai cái` : `${cap(NAME[use[0]])} ${SIDE[hand]} ${push ? 'đẩy' : up === 'M' ? (sign === '-' ? 'búng mặt sau xuống' : 'đẩy mặt sau lên') : 'kéo'}` });
      }
    }
    return out;
  }
  const W = [-1, 0, 1], GRIPS = W.flatMap((r) => W.map((l) => ({ R: r, L: l })));
  const same = (a, b) => a.R === b.R && a.L === b.L;
  /** Quy hoạch động: tổng số lần đổi thế cầm nhỏ nhất. start: thế cầm bắt buộc lúc đầu (nếu có). */
  function fingerPlan(alg, start) {
    const tokens = R.parse(alg);
    const away = (g) => Math.abs(g.R) + Math.abs(g.L);
    let layer = GRIPS.map((g) => ({ g, cost: start ? (same(g, start) ? 0 : Infinity) : 0.2 * away(g), prev: null, step: null }));
    for (const token of tokens) {
      const opts = options(token), next = GRIPS.map((g) => ({ g, cost: Infinity }));
      for (const from of layer) {
        if (from.cost === Infinity) continue;
        for (const o of opts) for (const g of GRIPS) {
          const regrip = (g.R !== from.g.R) + (g.L !== from.g.L);
          if (o.free && regrip) continue;
          if (!o.free && (o.delta ? Math.abs(g[o.hand] + o.delta) > 1 : g[o.hand] !== 0)) continue;
          for (const after of o.free ? GRIPS : [{ ...g, [o.hand]: g[o.hand] + o.delta }]) {
            const cost = from.cost + regrip + o.cost + (o.free ? 0.2 * away(after) : 0);
            const slot = next.find((n) => same(n.g, after));
            if (cost < slot.cost - 1e-9) Object.assign(slot, { cost, prev: from, step: { token, grip: g, after, turns: o.turns, act: o.act, text: o.text, regrip: ['R', 'L'].filter((h) => g[h] !== from.g[h]) } });
          }
        }
      }
      layer = next;
    }
    let end = layer.reduce((a, b) => (b.cost < a.cost ? b : a));
    const out = [];
    for (; end.step; end = end.prev) out.unshift(end.step);
    return out;
  }
  const thumbText = (h, w) => `ngón cái ${SIDE[h]} ${THUMB[w]}`;
  function fingerText(plan, i) {
    const s = plan[i], moved = i ? s.regrip : ['R', 'L'].filter((h) => s.grip[h]);
    const lead = moved.length ? `${i ? 'Đổi thế cầm:' : 'Cầm'} ${moved.map((h) => thumbText(h, s.grip[h])).join(', ')}. ` : '';
    return lead + s.text;
  }

  // ---------- Bàn tay 3D ----------
  /* Lưới tay phải có 25 khớp (vendor/hand-model.js). Tay trái là ảnh gương.
     Mỗi khung hình: đặt khớp bằng IK theo điểm chạm rồi uốn da trên CPU (1360 đỉnh mỗi tay). */
  const SIZE = 44; // mét → đơn vị khối (khối thật 5,7 cm là 52; nhỏ hơn chút để không che hết khối)
  const JOINTS = {
    thumb: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
    ...Object.fromEntries(['index', 'middle', 'ring', 'pinky'].map((f) => [f, ['proximal', 'intermediate', 'distal'].map((p) => `${f}-finger-phalanx-${p}`).concat(`${f}-finger-tip`)])),
  };
  /* Thế cầm tìm bằng tối ưu: mọi khớp lệch ít nhất so với tư thế tự nhiên (đốt gốc ngón cái lệch 17°),
     không đốt nào xuyên qua khối. Hướng gập lấy từ chính khớp xương nên ngón không thể bẻ ngược. */
  const REST = { index: [0.81, 1.1, -T], middle: [0.65, 0.11, -T], ring: [1.14, -0.88, -T], pinky: [1.15, -1.4, -T + 0.06], thumb: [1.18, 0.46, T] };
  const CURL = { thumb: [0.55, 0.75], index: [1, 0.65], middle: [1, 0.65], ring: [1, 0.65], pinky: [1, 0.65] };
  const WRIST = [5.915, -2.34, 1.594], TILT = 0.605, YAW = 0.603, ROLL = 0.423;
  const SKIN = [0.56, 0.27, 0.155], HOT = [0.9, 0.03, 0.2];
  const bytes = (s, Type) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Type(u.buffer); };

  function createHands(T3, parent) {
    const M = R.HAND_MODEL, V = (a) => new T3.Vector3(...a), root = new T3.Group();
    root.visible = false; parent.add(root);
    const pos0 = Float32Array.from(bytes(M.position, Int16Array), (v) => v * M.scale), nor0 = Float32Array.from(bytes(M.normal, Int16Array), (v) => v / 32767);
    const skinI = bytes(M.skinIndex, Uint8Array), skinW = Float32Array.from(bytes(M.skinWeight, Uint8Array), (v) => v / 255), index = bytes(M.index, Uint16Array);
    const jointNo = {}; M.joints.forEach((j, i) => (jointNo[j[0]] = i));
    const bind = M.joints.map(([, p, q]) => ({ p: V(p), q: new T3.Quaternion(...q).normalize() }));
    const N = pos0.length / 3, X = new T3.Vector3(1, 0, 0), Y = new T3.Vector3(0, 1, 0), Z = new T3.Vector3(0, 0, 1), AX = [X, Y, Z];
    // Từ thế gốc của lưới (ngón chỉ -y, lòng tay -x) sang thế cầm: lòng tay áp mặt phải, ngón vòng ra sau.
    const base = new T3.Quaternion().setFromAxisAngle(Y, YAW).multiply(new T3.Quaternion().setFromAxisAngle(X, Math.PI / 2 + TILT)).multiply(new T3.Quaternion().setFromAxisAngle(Y, ROLL));
    const wrist0 = bind[jointNo.wrist].p, gripPoint = (p) => p.clone().sub(wrist0).multiplyScalar(SIZE).applyQuaternion(base).add(V(WRIST));

    const chains = {};
    for (const [name, list] of Object.entries(JOINTS)) {
      const no = list.map((j) => jointNo[j]), p = no.map((n) => bind[n].p);
      chains[name] = {
        no, root: gripPoint(p[0]), len: [0, 1, 2].map((i) => p[i].distanceTo(p[i + 1]) * SIZE), home: V(REST[name]), pole: Y.clone().applyQuaternion(bind[no[0]].q).applyQuaternion(base), curl: CURL[name],
        // Hệ trục gốc của từng đốt: hướng đốt + hướng mu ngón (trục Y của khớp theo chuẩn WebXR)
        frame: [0, 1, 2].map((i) => frame(p[i + 1].clone().sub(p[i]), Y.clone().applyQuaternion(bind[no[i]].q)).invert()),
      };
    }
    function frame(dir, up) {
      const d = dir.clone().normalize(), u = up.clone().addScaledVector(d, -up.dot(d)).normalize();
      return new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().makeBasis(d, u, new T3.Vector3().crossVectors(d, u)));
    }

    // Chỗ tay che khối thì trong bớt để còn thấy màu; phần khuất sau khối hiện mờ.
    const mats = [
      [new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthFunc: T3.GreaterDepth }), 1],
      [new T3.MeshBasicMaterial({ colorWrite: false, transparent: true }), 2],
      [new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T3.NotEqualStencilFunc }), 3],
      [new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T3.EqualStencilFunc }), 3],
    ];
    const ALPHA = [[0.13, 0.75], null, [1, 1], [0.5, 0.92]]; // [da, ngón đang dùng]
    // Tay áo: ống loe che cổ tay và chạy ra ngoài khung
    const sleeveGeo = new T3.LatheGeometry([[1.0, 0], [1.13, 0.03], [1.17, 0.16], [1.17, 0.7], [1.1, 0.82], [1.16, 0.95], [1.35, 3], [1.6, 7]].map((p) => new T3.Vector2(...p)), 40);
    const sleeveMat = new T3.MeshStandardMaterial({ color: new T3.Color('#f2f3f7').convertSRGBToLinear(), roughness: 0.85, side: T3.DoubleSide });

    const hands = {};
    for (const side of ['R', 'L']) {
      const g = new T3.Group(), P = new T3.BufferAttribute(new Float32Array(N * 3), 3), Q = new T3.BufferAttribute(new Float32Array(N * 3), 3), colors = [];
      const idx = new T3.BufferAttribute(side === 'R' ? index : index.map((_, i) => index[i - (i % 3) + [0, 2, 1][i % 3]]), 1);
      mats.forEach(([mat, order], i) => {
        const geo = new T3.BufferGeometry(); geo.setIndex(idx); geo.setAttribute('position', P); geo.setAttribute('normal', Q);
        if (ALPHA[i]) { colors[i] = new T3.BufferAttribute(new Float32Array(N * 4), 4); geo.setAttribute('color', colors[i]); }
        const m = new T3.Mesh(geo, mat); m.renderOrder = order; m.frustumCulled = false; g.add(m);
      });
      const sleeve = new T3.Mesh(sleeveGeo, sleeveMat); sleeve.scale.set(1.26, 1.26, 1); g.add(sleeve); root.add(g);
      hands[side] = { P, Q, colors, sleeve, s: side === 'R' ? 1 : -1, rot: 0, tips: Object.fromEntries(Object.keys(JOINTS).map((n) => [n, chains[n].home.clone()])), hot: null };
    }
    function tint(h, hot) {
      const key = hot.join(); if (h.hot === key) return; h.hot = key;
      const on = new Uint8Array(M.joints.length); hot.forEach((n) => chains[n].no.forEach((j, i) => { if (n !== 'thumb' || i) on[j] = 1; }));
      for (let v = 0; v < N; v++) {
        let k = 0; for (let i = 0; i < 4; i++) if (on[skinI[v * 4 + i]]) k += skinW[v * 4 + i];
        k = Math.min(1, k);
        h.colors.forEach((c, i) => c.setXYZW(v, ...[0, 1, 2].map((a) => SKIN[a] + (HOT[a] - SKIN[a]) * k), ALPHA[i][0] + (ALPHA[i][1] - ALPHA[i][0]) * k));
      }
      h.colors.forEach((c) => (c.needsUpdate = true));
    }
    const boneM = M.joints.map(() => new T3.Matrix4()), I = new T3.Matrix4(), size3 = new T3.Vector3(SIZE, SIZE, SIZE);
    const setBone = (n, q, p) => boneM[n].compose(p, q, size3).multiply(I.makeTranslation(-bind[n].p.x, -bind[n].p.y, -bind[n].p.z));
    /** Đặt ba đốt để đầu ngón tới tip: chọn độ cong bằng chia đôi rồi xoay cả ngón về đúng hướng. */
    function pose(c, tip) {
      const chord = tip.clone().sub(c.root), d = chord.length(), dir = chord.divideScalar(d), [l1, l2, l3] = c.len;
      const up = c.pole.clone().addScaledVector(dir, -c.pole.dot(dir)).normalize();
      const end = (b) => { const a = b * c.curl[0], e = a + b * c.curl[1]; return [l1 + l2 * Math.cos(a) + l3 * Math.cos(e), -l2 * Math.sin(a) - l3 * Math.sin(e)]; };
      let lo = 0, hi = 1.75;
      for (let i = 0; i < 18; i++) { const b = (lo + hi) / 2; if (Math.hypot(...end(b)) > d) lo = b; else hi = b; }
      const [ex, ey] = end(lo), lift = -Math.atan2(ey, ex), p = c.root.clone(), stretch = Math.max(1, d / (l1 + l2 + l3));
      [0, c.curl[0], c.curl[0] + c.curl[1]].forEach((k, i) => {
        const a = lift - lo * k, seg = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), back = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(dir, -Math.sin(a));
        const q = frame(seg, back).multiply(c.frame[i]);
        setBone(c.no[i], q, p);
        p.addScaledVector(seg, c.len[i] * stretch);
        if (i === 2) setBone(c.no[3], q, p);
      });
    }
    const swing = new T3.Quaternion(), spin = new T3.Matrix4(), n3 = new T3.Vector3();
    function skin(h) {
      M.joints.forEach((_, n) => setBone(n, base, gripPoint(bind[n].p)));
      for (const n in chains) pose(chains[n], h.tips[n]);
      // Cổ tay xoay quanh trục R/L
      spin.makeRotationX(h.rot);
      const e = boneM.map((m) => m.premultiply(spin).elements), P = h.P.array, Q = h.Q.array, s = h.s;
      for (let v = 0; v < N; v++) {
        const a = v * 3, x = pos0[a], y = pos0[a + 1], z = pos0[a + 2], nx = nor0[a], ny = nor0[a + 1], nz = nor0[a + 2];
        let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
        for (let i = 0; i < 4; i++) {
          const w = skinW[v * 4 + i]; if (!w) continue;
          const m = e[skinI[v * 4 + i]];
          px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
          qx += w * (m[0] * nx + m[4] * ny + m[8] * nz); qy += w * (m[1] * nx + m[5] * ny + m[9] * nz); qz += w * (m[2] * nx + m[6] * ny + m[10] * nz);
        }
        const l = Math.hypot(qx, qy, qz) || 1;
        P[a] = px * s; P[a + 1] = py; P[a + 2] = pz; Q[a] = (qx / l) * s; Q[a + 1] = qy / l; Q[a + 2] = qz / l;
      }
      h.P.needsUpdate = h.Q.needsUpdate = true;
      // Tay áo nối từ cổ tay, hướng ra theo cẳng tay
      const w = V(WRIST).applyAxisAngle(X, h.rot), out = Y.clone().applyQuaternion(base).applyAxisAngle(X, h.rot); out.x += 0.25; out.normalize();
      h.sleeve.position.copy(w).addScaledVector(out, 0.45); h.sleeve.position.x *= s; n3.copy(out); n3.x *= s;
      h.sleeve.quaternion.copy(swing.setFromUnitVectors(Y, n3));
    }

    let grip = { R: 0, L: 0 }, act = null, axis = -1, layers = null, done = 0, turning = null, stale = true;
    const target = new T3.Vector3(), touch = new T3.Vector3(), quarter = Math.PI / 2;
    return {
      root,
      /** step: một phần tử của fingerPlan (hoặc null); doneTurns: phần đã xoay của nước 180°. */
      set(g, step, doneTurns = 0) {
        grip = g; act = step && step.act; done = (-doneTurns * Math.PI) / 2; stale = true;
        if (step) { const m = R.move(step.token); axis = m.axis; layers = m.layers.join(); }
        for (const side of ['R', 'L']) tint(hands[side], act && act.hand === side ? (act.type === 'finger' ? act.fingers : ['thumb']) : []);
      },
      turn(a, l, angle) { turning = act && l && a === axis && [...l].sort((x, y) => x - y).join() === layers ? angle : null; },
      /** Cập nhật một khung hình; trả về true nếu tay còn đang di chuyển. */
      update() {
        if (!root.visible) return false;
        let any = false;
        const total = done + (turning || 0), ease = turning ? 0.6 : 0.28;
        for (const side of ['R', 'L']) {
          const h = hands[side], wrist = act && act.type === 'wrist' && act.hand === side;
          let moving = false;
          const want = (-grip[side] * Math.PI) / 2 + (wrist ? total : 0);
          if (Math.abs(want - h.rot) > 0.004) { h.rot += (want - h.rot) * (wrist && turning ? 0.85 : 0.28); moving = true; } else h.rot = want;
          for (const [name, c] of Object.entries(chains)) {
            target.copy(c.home);
            const order = act && act.type === 'finger' && act.hand === side ? act.fingers.indexOf(name) : -1;
            if (order >= 0) {
              const amount = Math.abs(total), turnNo = Math.min(act.fingers.length - 1, Math.floor(amount / quarter + 1e-3)), local = amount - turnNo * quarter;
              const reach = order > turnNo ? 0 : order === turnNo ? local : quarter;
              touch.set(...act.at).applyAxisAngle(AX[axis], Math.sign(total) * Math.min(reach, 1.05)); touch.x *= h.s;
              // Ngón thứ hai chờ ngay cạnh, búng xong thì về chỗ cũ.
              if (order > turnNo) touch.lerp(c.home, 0.35);
              target.lerpVectors(touch, c.home, Math.max(0, (reach - 1.05) / (quarter - 1.05)));
            }
            const tip = h.tips[name];
            if (tip.distanceTo(target) > 0.01) { tip.lerp(target, ease); moving = true; } else tip.copy(target);
          }
          if (moving || stale) skin(h);
          any = any || moving;
        }
        stale = false;
        return any;
      },
    };
  }
  Object.assign(R, { fingerPlan, fingerText, createHands, HOME_GRIP: { R: 0, L: 0 } });
})((globalThis.Rubik = globalThis.Rubik || {}));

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
  const T = 1.74;
  // [tay, các ngón (ngón thứ hai dùng cho nửa sau của nước 180°), điểm chạm, giá]. Khoá: chữ + chiều.
  const pullTop = (z) => (s) => [0.15 * s, T, z], pullBack = (y) => (s) => [0.15 * s, y, -T];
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
  // Toạ độ tay phải ở thế 0; tay trái lật dấu x.
  const FINGERS = {
    index: { knuckle: [2.45, 0.95, -0.55], tip: [1.12, 1.02, -T], r: 0.2, pole: [0.5, 0.35, -1] },
    middle: { knuckle: [2.55, 0.35, -0.72], tip: [0.92, 0.1, -T], r: 0.21, pole: [0.5, 0, -1] },
    ring: { knuckle: [2.5, -0.25, -0.68], tip: [1.02, -0.85, -T], r: 0.2, pole: [0.5, -0.1, -1] },
    pinky: { knuckle: [2.38, -0.8, -0.5], tip: [1.4, -1.4, -T + 0.12], r: 0.17, pole: [0.5, -0.4, -1] },
    thumb: { knuckle: [2.4, -0.55, 1.15], tip: [1.0, -0.05, T], r: 0.24, pole: [0.6, -0.2, 1] },
  };
  const WRIST = [2.95, -0.95, 0.95], ELBOW = [4.1, -3.1, 3.3];
  function createHands(T3, parent) {
    const V = (a) => new T3.Vector3(...a), root = new T3.Group();
    root.visible = false; parent.add(root);
    const ball = new T3.SphereGeometry(1, 18, 12), tube = new T3.CylinderGeometry(1, 1, 1, 18, 1, true);
    // Ba lượt vẽ: phần khuất sau khối (mờ), lượt chỉ ghi chiều sâu, rồi phần nhìn thấy.
    const makeSet = (color, hidden, seen, first) => {
      const c = new T3.Color(color).convertSRGBToLinear(), base = { color: c, transparent: true, roughness: 0.6 };
      return [
        [new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: hidden, depthWrite: false, depthFunc: T3.GreaterDepth, stencilWrite: true, stencilRef: 1, stencilFunc: T3.NotEqualStencilFunc, stencilZPass: T3.ReplaceStencilOp }), first ? 1 : 2],
        [new T3.MeshBasicMaterial({ colorWrite: false, transparent: true }), 3],
        [new T3.MeshStandardMaterial({ ...base, opacity: seen, depthWrite: false }), 4],
      ];
    };
    const glove = makeSet('#f3e3d6', 0.2, 0.5), hot = makeSet('#ff2f92', 0.75, 0.95, true);
    const part = (geo) => { const o = new T3.Group(); for (let i = 0; i < 3; i++) o.add(new T3.Mesh(geo, glove[i][0])); root.add(o); return o; };
    const dye = (o, set) => o.children.forEach((m, i) => { m.material = set[i][0]; m.renderOrder = set[i][1]; });
    const bone = (r) => { const o = { r, tube: part(tube), a: part(ball), b: part(ball) }; dyeBone(o, glove); return o; };
    const dyeBone = (b, set) => [b.tube, b.a, b.b].forEach((o) => dye(o, set));
    const UP = new T3.Vector3(0, 1, 0), dir = new T3.Vector3();
    const lay = (b, p, q) => {
      dir.subVectors(q, p); const len = dir.length() || 1e-4;
      b.tube.position.addVectors(p, q).multiplyScalar(0.5); b.tube.scale.set(b.r, len, b.r); b.tube.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
      b.a.position.copy(p); b.b.position.copy(q); b.a.scale.setScalar(b.r); b.b.scale.setScalar(b.r);
    };
    const hands = {};
    for (const side of ['R', 'L']) {
      const s = side === 'R' ? 1 : -1, flip = (a) => V([a[0] * s, a[1], a[2]]), h = (hands[side] = { rot: 0, wrist: flip(WRIST), elbow: flip(ELBOW), arm: bone(0.42), f: {} });
      for (const [name, d] of Object.entries(FINGERS)) h.f[name] = { knuckle: flip(d.knuckle), home: flip(d.tip), tip: flip(d.tip), pole: flip(d.pole).normalize(), palm: bone(d.r + 0.13), b1: bone(d.r + 0.02), b2: bone(d.r), hot: false };
    }
    const X = new T3.Vector3(1, 0, 0), AX = [X, UP, new T3.Vector3(0, 0, 1)];
    let grip = { R: 0, L: 0 }, act = null, axis = -1, layers = null, done = 0, turning = null;
    const target = new T3.Vector3(), k = new T3.Vector3(), t = new T3.Vector3(), mid = new T3.Vector3(), pole = new T3.Vector3(), w = new T3.Vector3();
    return {
      root,
      /** step: một phần tử của fingerPlan (hoặc null); doneTurns: phần đã xoay của nước 180°. */
      set(g, step, doneTurns = 0) {
        grip = g; act = step && step.act; done = (-doneTurns * Math.PI) / 2;
        if (step) { const m = R.move(step.token); axis = m.axis; layers = m.layers.join(); }
        for (const side of ['R', 'L']) for (const [name, f] of Object.entries(hands[side].f)) {
          const on = !!act && (act.type === 'finger' ? act.hand === side && act.fingers.includes(name) : act.type === 'wrist' && act.hand === side && name === 'thumb');
          if (on !== f.hot) { f.hot = on; [f.b1, f.b2].forEach((b) => dyeBone(b, on ? hot : glove)); }
        }
      },
      turn(a, l, angle) { turning = act && l && a === axis && [...l].sort((x, y) => x - y).join() === layers ? angle : null; },
      /** Cập nhật một khung hình; trả về true nếu tay còn đang di chuyển. */
      update() {
        if (!root.visible) return false;
        let moving = false;
        const total = done + (turning || 0), ease = turning === null || !turning ? 0.28 : 0.6;
        for (const side of ['R', 'L']) {
          const h = hands[side], wrist = act && act.type === 'wrist' && act.hand === side;
          const want = (-grip[side] * Math.PI) / 2 + (wrist ? total : 0);
          if (wrist && turning) h.rot += (want - h.rot) * 0.85; else h.rot += (want - h.rot) * 0.28;
          if (Math.abs(want - h.rot) > 0.004) moving = true; else h.rot = want;
          const arm = w.copy(h.wrist).applyAxisAngle(X, h.rot).clone();
          lay(h.arm, h.elbow, arm);
          for (const [name, f] of Object.entries(h.f)) {
            target.copy(f.home);
            const order = act && act.type === 'finger' && act.hand === side ? act.fingers.indexOf(name) : -1;
            if (order >= 0) {
              const q = Math.PI / 2, amount = Math.abs(total), turnNo = Math.min(act.fingers.length - 1, Math.floor(amount / q + 1e-3)), local = amount - turnNo * q;
              const reach = order > turnNo ? 0 : order === turnNo ? local : q;
              const touch = w.set(...act.at).applyAxisAngle(AX[axis], Math.sign(total) * Math.min(reach, 1.05));
              // Ngón thứ hai chờ ngay cạnh, búng xong thì về chỗ cũ.
              if (order > turnNo) touch.lerp(f.home, 0.35);
              target.lerpVectors(touch, f.home, Math.max(0, (reach - 1.05) / (q - 1.05)));
            }
            if (f.tip.distanceTo(target) > 0.01) { f.tip.lerp(target, ease); moving = true; } else f.tip.copy(target);
            k.copy(f.knuckle).applyAxisAngle(X, h.rot); t.copy(f.tip).applyAxisAngle(X, h.rot); pole.copy(f.pole).applyAxisAngle(X, h.rot);
            const d = k.distanceTo(t), bend = Math.sqrt(Math.max(0.09, 1.12 ** 2 - (d / 2) ** 2));
            dir.subVectors(t, k).normalize(); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
            mid.addVectors(k, t).multiplyScalar(0.5).addScaledVector(pole, bend);
            lay(f.palm, arm, k); lay(f.b1, k, mid); lay(f.b2, mid, t);
          }
        }
        return moving;
      },
    };
  }
  Object.assign(R, { fingerPlan, fingerText, createHands, HOME_GRIP: { R: 0, L: 0 } });
})((globalThis.Rubik = globalThis.Rubik || {}));

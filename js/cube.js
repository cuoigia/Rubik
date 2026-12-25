/* Mô hình khối 3x3: 54 ô dán, mọi nước xoay là một hoán vị.
   state[pos] = id của ô dán đang nằm ở vị trí pos. id cũng chính là vị trí "nhà"
   của nó khi khối đã giải (vàng ở trên, xanh lá ở trước). */
(function (R) {
  'use strict';
  const FACES = 'URFDLB';
  const NORMAL = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  const at = {
    U: (r, c) => [c, 1, r], F: (r, c) => [c, -r, 1], R: (r, c) => [1, -r, -c],
    B: (r, c) => [-c, -r, -1], L: (r, c) => [-1, -r, c], D: (r, c) => [c, -1, -r],
  };
  const facelets = [];
  const lookup = {};
  for (const f of FACES) for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) {
    const p = at[f](r, c), n = NORMAL[f];
    lookup[p + '|' + n] = facelets.length;
    facelets.push({ pos: p, normal: n, face: f });
  }
  // Quay một phần tư theo chiều kim đồng hồ khi nhìn từ đầu dương của trục.
  const quarter = [
    ([x, y, z]) => [x, z, -y],
    ([x, y, z]) => [-z, y, x],
    ([x, y, z]) => [y, -x, z],
  ];
  const BASE = {
    R: [0, [1], 1], L: [0, [-1], -1], U: [1, [1], 1], D: [1, [-1], -1], F: [2, [1], 1], B: [2, [-1], -1],
    M: [0, [0], -1], E: [1, [0], -1], S: [2, [0], 1],
    r: [0, [0, 1], 1], l: [0, [-1, 0], -1], u: [1, [0, 1], 1], d: [1, [-1, 0], -1], f: [2, [0, 1], 1], b: [2, [-1, 0], -1],
    x: [0, [-1, 0, 1], 1], y: [1, [-1, 0, 1], 1], z: [2, [-1, 0, 1], 1],
  };
  const cache = {};
  function move(token) {
    if (cache[token]) return cache[token];
    const m = /^([URFDLBMESurfdlbxyz])(2'?|')?$/.exec(token);
    if (!m) throw new Error('Nước xoay không hợp lệ: ' + token);
    const [axis, layers, dir] = BASE[m[1]];
    const amount = !m[2] ? 1 : m[2][0] === '2' ? 2 : -1;
    const turns = amount === 2 ? 2 * dir : amount * dir;
    const to = new Uint8Array(54);
    facelets.forEach((f, i) => {
      let p = f.pos, n = f.normal;
      if (layers.includes(p[axis])) for (let k = 0; k < ((turns % 4) + 4) % 4; k++) { p = quarter[axis](p); n = quarter[axis](n); }
      to[i] = lookup[p + '|' + n];
    });
    return (cache[token] = { token, axis, layers, turns, to });
  }
  /** Tên của nước xoay từ trục + lớp + số phần tư. */
  function tokenOf(axis, layers, turns) {
    const t = ((turns % 4) + 4) % 4;
    if (!t) return null;
    const key = [...layers].sort((a, b) => a - b).join();
    for (const k in BASE) {
      const [a, l, d] = BASE[k];
      if (a === axis && l.join() === key) return k + (t === 2 ? '2' : t === (d === 1 ? 1 : 3) ? '' : "'");
    }
    return null;
  }
  const parse = (s) => (Array.isArray(s) ? s : s.replace(/[()]/g, ' ').replace(/’/g, "'").trim().split(/\s+/).filter(Boolean));
  const invertToken = (t) => (t.includes('2') ? t[0] + '2' : t.endsWith("'") ? t[0] : t + "'");
  const invert = (alg) => parse(alg).map(invertToken).reverse();
  const solved = () => Array.from({ length: 54 }, (_, i) => i);
  function apply(state, alg) {
    for (const t of parse(alg)) {
      const to = move(t).to, next = new Array(54);
      for (let i = 0; i < 54; i++) next[to[i]] = state[i];
      state = next;
    }
    return state;
  }
  // 24 tư thế cầm khối, tra theo tâm mặt U và F.
  const refs = {};
  const refKey = (s) => s[4] * 100 + s[22];
  (function () {
    const queue = [solved()];
    while (queue.length) {
      const id = queue.pop(), k = refKey(id);
      if (refs[k]) continue;
      const pos = new Array(54);
      id.forEach((v, p) => (pos[v] = p));
      refs[k] = { id, pos };
      queue.push(apply(id, 'x'), apply(id, 'y'));
    }
  })();
  /** Trạng thái đã giải ứng với cách cầm hiện tại: {id: pos→id, pos: id→pos}. */
  const ref = (s) => refs[refKey(s)];
  const isSolved = (s) => { const r = ref(s); return s.every((v, i) => v === r.id[i]); };
  /** Những ô dán (theo id) có đang ở đúng nhà không. */
  const placed = (s, ids) => { const r = ref(s); return ids.every((i) => s[r.pos[i]] === i); };
  /** at('DFR') → vị trí 3 ô dán của góc đó, theo thứ tự chữ cái. */
  const spotCache = {};
  function spot(name) {
    if (spotCache[name]) return spotCache[name];
    const p = [0, 0, 0];
    for (const c of name) NORMAL[c].forEach((v, i) => (p[i] += v));
    return (spotCache[name] = [...name].map((c) => lookup[p + '|' + NORMAL[c]]));
  }
  const colorOf = (id) => FACES[(id / 9) | 0];
  /** Gộp các nước liên tiếp trên cùng lớp: R R → R2, U U' → (bỏ).
      only: chỉ gộp những chữ cái này, để công thức trong bài cơ bản còn nguyên vẹn. */
  function simplify(alg, only) {
    const out = [];
    for (const t of parse(alg)) {
      const m = move(t), last = out.length && move(out[out.length - 1]);
      if (last && (!only || only.includes(t[0])) && last.axis === m.axis && last.layers.join() === m.layers.join()) {
        out.pop();
        const merged = tokenOf(m.axis, m.layers, m.turns + last.turns);
        if (merged) out.push(merged);
      } else out.push(t);
    }
    return out;
  }
  const isRotation = (t) => 'xyz'.includes(t[0]);
  const countMoves = (alg) => parse(alg).filter((t) => !isRotation(t)).length;
  function scramble(n = 22, rnd = Math.random) {
    const out = [];
    let a = '', b = '';
    const opp = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
    while (out.length < n) {
      const f = FACES[(rnd() * 6) | 0];
      if (f === a || (f === b && opp[f] === a)) continue;
      out.push(f + ['', "'", '2'][(rnd() * 3) | 0]);
      b = a; a = f;
    }
    return out;
  }
  Object.assign(R, { FACES, NORMAL, facelets, move, tokenOf, parse, invert, invertToken, solved, apply, ref, isSolved, placed, spot, colorOf, simplify, isRotation, countMoves, scramble });
})((globalThis.Rubik = globalThis.Rubik || {}));

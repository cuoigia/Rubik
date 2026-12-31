/* Bộ giải "kiểu người": mỗi flow giải đúng theo các bước mà bài học dạy,
   trả về [{key, title, why, moves}] để dẫn người học đi từng chặng. */
(function (R) {
  'use strict';
  const { apply, spot, ref, placed, colorOf, move, parse, simplify } = R;
  const AUF = [[], ['U'], ['U2'], ["U'"]];
  const ROT = [[], ['y'], ['y2'], ["y'"]];
  const SIDES = ['F', 'R', 'B', 'L'];
  const SLOTS = ['FR', 'FL', 'BL', 'BR'];
  const where = (s, id) => s.indexOf(id);
  const letter = (pos) => R.facelets[pos].face;
  /** Màu tâm của mặt chữ cái f theo cách cầm hiện tại. */
  const centre = (s, f) => colorOf(s[R.FACES.indexOf(f) * 9 + 4]);

  const ids = {
    cross: ['DF', 'DR', 'DB', 'DL'].flatMap(spot),
    corners1: ['DFR', 'DFL', 'DBL', 'DBR'].flatMap(spot),
    middle: SLOTS.flatMap(spot),
    topEdges: ['UF', 'UR', 'UB', 'UL'].flatMap(spot),
    topCorners: ['UFR', 'UFL', 'UBL', 'UBR'].flatMap(spot),
    topFace: [0, 1, 2, 3, 5, 6, 7, 8],
  };
  ids.f2l = [...ids.cross, ...ids.corners1, ...ids.middle];
  const crossDone = (s) => placed(s, ids.cross);
  const layer1Done = (s) => crossDone(s) && placed(s, ids.corners1);
  const f2lDone = (s) => placed(s, ids.f2l);
  const yellowUp = (s, spots) => spots.every((p) => colorOf(s[p]) === 'U');
  const edgeSpots = [1, 3, 5, 7];
  const ollDone = (s) => f2lDone(s) && yellowUp(s, ids.topFace);
  const upToAuf = (s, test) => AUF.find((u) => test(apply(s, u)));

  // Duyệt theo số lần dùng công thức: (chuẩn bị + công thức) lặp lại đến khi đạt goal.
  function macro(s, preps, algs, goal, depth = 3) {
    let level = [{ s, m: [] }];
    for (let d = 0; d <= depth; d++) {
      let best = null;
      for (const n of level) { const g = goal(n.s); if (g && (!best || n.m.length + g.length < best.length)) best = [...n.m, ...g]; }
      if (best) return best;
      const next = [];
      for (const n of level) for (const p of preps) for (const a of algs) { const m = [...p, ...parse(a)]; next.push({ s: apply(n.s, m), m: [...n.m, ...m] }); }
      level = next;
    }
    throw new Error('Không tìm được lời giải cho bước này');
  }

  // ---- Đưa mặt vàng lên trên ----
  function orient(s) {
    for (const m of [[], ['x'], ['x2'], ["x'"], ['z'], ["z'"]]) if (centre(apply(s, m), 'U') === 'U') return m;
  }

  const FACE_MOVES = [...'URFDLB'].flatMap((f) => [f, f + "'", f + '2']);
  // ---- Chữ thập trắng tối ưu: BFS trên vị trí 4 ô trắng của cạnh ----
  const EDGE_POS = R.facelets.map((_, i) => i).filter((i) => R.facelets[i].pos.filter((v) => v).length === 2);
  const EDGE_IDX = {}; EDGE_POS.forEach((p, i) => (EDGE_IDX[p] = i));
  let edgeTable;
  function crossOptimal(s) {
    edgeTable = edgeTable || FACE_MOVES.map((m) => EDGE_POS.map((p) => EDGE_IDX[move(m).to[p]]));
    const r = ref(s), target = SIDES.map((f) => spot('D' + f)[0]);
    const enc = (a) => ((a[0] * 24 + a[1]) * 24 + a[2]) * 24 + a[3];
    const start = enc(target.map((p) => EDGE_IDX[where(s, r.id[p])])), goal = enc(target.map((p) => EDGE_IDX[p]));
    const from = new Int32Array(331776).fill(-1), via = new Uint8Array(331776), queue = [start];
    from[start] = start;
    for (let q = 0; q < queue.length && from[goal] < 0; q++) {
      const k = queue[q], a = (k / 13824) | 0, b = ((k / 576) | 0) % 24, c = ((k / 24) | 0) % 24, d = k % 24;
      for (let m = 0; m < 18; m++) {
        const t = edgeTable[m], n = ((t[a] * 24 + t[b]) * 24 + t[c]) * 24 + t[d];
        if (from[n] < 0) { from[n] = k; via[n] = m; queue.push(n); }
      }
    }
    const out = [];
    for (let k = goal; k !== start; k = from[k]) out.unshift(FACE_MOVES[via[k]]);
    return out;
  }

  // ---- Chữ thập trắng từng cạnh (cơ bản): đưa thẳng xuống đáy, giữ nguyên các cạnh đã xong, không xoay D ----
  function crossByEdge(s) {
    const out = [], moves = FACE_MOVES.filter((m) => m[0] !== 'D'), whites = SIDES.map((f) => spot('D' + f)[0]), done = (t, p) => t[p] === ref(t).id[p] && t[spotOther(p)] === ref(t).id[spotOther(p)];
    const spotOther = (p) => spot('D' + SIDES[whites.indexOf(p)])[1];
    while (!crossDone(s)) {
      const r = ref(s), kept = whites.filter((p) => done(s, p));
      let best = null;
      for (const w of whites.filter((p) => !kept.includes(p))) {
        // Chỉ cần theo dõi ô trắng của cạnh đang đưa và của các cạnh đã xong
        const goal = [w, ...kept].join(), queue = [{ at: [where(s, r.id[w]), ...kept], m: [] }], seen = new Set([queue[0].at.join()]);
        let found = null;
        for (let q = 0; q < queue.length && !found; q++) {
          const n = queue[q];
          if (best && n.m.length >= best.length) break;
          for (const m of moves) {
            if (n.m.length && n.m[n.m.length - 1][0] === m[0]) continue;
            const to = move(m).to, at = n.at.map((p) => to[p]), k = at.join();
            if (k === goal) { found = [...n.m, m]; break; }
            if (!seen.has(k)) { seen.add(k); queue.push({ at, m: [...n.m, m] }); }
          }
        }
        if (found && (!best || found.length < best.length)) best = found;
      }
      out.push(...best); s = apply(s, best);
    }
    return out;
  }

  // ---- Góc trắng và cạnh giữa (cơ bản) ----
  const bestOf = (list) => list.reduce((a, b) => (!a || R.countMoves(b) < R.countMoves(a) ? b : a), null);
  function firstCorners(s) {
    const out = [], sexy = parse("R U R' U'");
    while (!layer1Done(s)) {
      const options = [];
      for (const y of ROT) {
        const t = apply(s, y), r = ref(t), slot = spot('DFR');
        if (slot.every((p) => t[p] === r.id[p])) continue;
        const pos = where(t, r.id[slot[0]]);
        for (const u of AUF) {
          let v = apply(t, u);
          if (!spot('UFR').includes(where(v, r.id[slot[0]]))) continue;
          const m = [...y, ...u];
          for (let k = 0; k < 6 && !slot.every((p) => v[p] === r.id[p]); k++) { v = apply(v, sexy); m.push(...sexy); }
          options.push(m);
        }
        // Đúng chỗ nhưng xoay sai: làm tay phải ngay tại chỗ.
        if (slot.includes(pos)) {
          let v = t; const m = [...y];
          while (!slot.every((p) => v[p] === r.id[p])) { v = apply(v, sexy); m.push(...sexy); }
          options.push(m);
        }
      }
      let m = bestOf(options);
      if (!m) {
        // Mọi góc còn lại đều kẹt ở tầng dưới, sai ô: lấy một góc ra.
        const y = ROT.find((k) => { const t = apply(s, k), r = ref(t); return !spot('DFR').every((p) => t[p] === r.id[p]); });
        m = [...y, ...sexy];
      }
      out.push(...m); s = apply(s, m);
    }
    return out;
  }
  const EDGE_RIGHT = "U R U' R' U' F' U F", EDGE_LEFT = "U' L' U L U F U' F'";
  function middleEdges(s) {
    const out = [];
    while (!f2lDone(s)) {
      const options = [];
      for (const y of ROT) for (const u of AUF) for (const a of [EDGE_RIGHT, EDGE_LEFT]) {
        const t = apply(s, [...y, ...u]), [up, side] = spot('UF');
        if (colorOf(t[side]) !== centre(t, 'F') || colorOf(t[up]) !== centre(t, a === EDGE_RIGHT ? 'R' : 'L')) continue;
        options.push([...y, ...u, ...parse(a)]);
      }
      let m = bestOf(options);
      if (!m) {
        const y = ROT.find((k) => { const t = apply(s, k), r = ref(t); return !spot('FR').every((p) => t[p] === r.id[p]); });
        m = [...y, ...parse(EDGE_RIGHT)];
      }
      out.push(...m); s = apply(s, m);
    }
    return out;
  }

  // ---- F2L theo cặp: Dijkstra trên (ô trắng của góc, một ô của cạnh) ----
  const TRIG = { FR: [['R', "R'"], ["F'", 'F']], FL: [["L'", 'L'], ['F', "F'"]], BL: [['L', "L'"], ["B'", 'B']], BR: [["R'", 'R'], ['B', "B'"]] };
  const pathCache = {};
  function pairMacros(open) {
    const key = open.join();
    if (pathCache[key]) return pathCache[key];
    const list = [["U", 1], ["U'", 1], ['U2', 1.2]];
    for (const o of open) for (const [a, b] of TRIG[o]) for (const u of ['U', "U'", 'U2']) list.push([`${a} ${u} ${b}`, /[FB]/.test(a) ? 3.6 : 3]);
    if (open.includes('FR')) list.push(["R' F R F'", 4], ["F R' F' R", 4]);
    if (open.includes('FL')) list.push(["L F' L' F", 4], ["F' L F L'", 4]);
    return (pathCache[key] = list.map(([alg, cost]) => {
      const p = parse(alg), id = apply(R.solved(), p), to = new Uint8Array(54);
      id.forEach((v, i) => (to[v] = i));
      return { p, cost, to };
    }));
  }
  function solvePair(s, slot, open) {
    const r = ref(s), ct = spot('D' + slot)[0], et = spot(slot)[0];
    const start = where(s, r.id[ct]) * 54 + where(s, r.id[et]), goal = ct * 54 + et;
    const macros = pairMacros(open), dist = new Map([[start, 0]]), prev = new Map(), todo = new Set([start]);
    while (todo.size) {
      let k = -1, dk = Infinity;
      for (const c of todo) if (dist.get(c) < dk) { k = c; dk = dist.get(c); }
      if (k === goal) break;
      todo.delete(k);
      for (const m of macros) {
        const n = m.to[(k / 54) | 0] * 54 + m.to[k % 54], d = dk + m.cost;
        if (d < (dist.get(n) ?? Infinity)) { dist.set(n, d); prev.set(n, [k, m.p]); todo.add(n); }
      }
    }
    if (!dist.has(goal)) return null;
    const out = [];
    for (let k = goal; k !== start; k = prev.get(k)[0]) out.unshift(...prev.get(k)[1]);
    return simplify(out);
  }
  const slotDone = (s, slot) => { const r = ref(s); return [...spot('D' + slot), ...spot(slot)].every((p) => s[p] === r.id[p]); };
  /** Một cặp F2L kế tiếp. simple: xoay khối đưa ô về trước-phải, chỉ dùng R/F. */
  function nextPair(s, simple) {
    const options = [];
    for (const y of simple ? ROT : [[]]) {
      const t = apply(s, y), open = SLOTS.filter((k) => !slotDone(t, k));
      for (const slot of simple ? ['FR'] : open) {
        if (!open.includes(slot)) continue;
        let m = solvePair(t, slot, simple ? ['FR'] : open);
        if (!m) m = solvePair(t, slot, open);
        if (m) options.push([...y, ...m]);
      }
    }
    return bestOf(options);
  }

  // ---- Tầng trên ----
  const A = {
    line: "F R U R' U' F'", hook: "f R U R' U' f'", sune: "R U R' U R U2 R'", antisune: "R U2 R' U' R U' R'",
    corners: "U R U' L' U R' U' L", twist: "R' D' R D",
  };
  const EDGE_OLL = [A.line, A.hook, A.line + ' ' + A.hook];
  const CORNER_OLL = [21, 22, 23, 24, 25, 26, 27].map((n) => R.OLL[n - 1].alg);
  const pll = Object.fromEntries(R.PLL.map((p) => [p.name.split(' ')[0], p.alg]));
  const topCross = (s) => (f2lDone(s) && yellowUp(s, edgeSpots) ? [] : null);
  const edgesMatch = (s) => upToAuf(s, (t) => placed(t, [...ids.f2l, ...ids.topEdges]));
  const cornersHome = (s) => {
    const r = ref(s);
    return f2lDone(s) && placed(s, ids.topEdges) && ['UFR', 'UFL', 'UBL', 'UBR'].every((c) => {
      const sp = spot(c), home = sp.map((p) => r.id[p]);
      return sp.every((p) => home.includes(s[p]));
    }) ? [] : null;
  };
  function twistCorners(s) {
    const out = [], [up] = spot('UFR'), alg = parse(A.twist);
    for (let i = 0; i < 4; i++) {
      while (colorOf(s[up]) !== 'U') { s = apply(s, [...alg, ...alg]); out.push(...alg, ...alg); }
      const rest = upToAuf(s, R.isSolved);
      if (rest) return [...out, ...rest];
      s = apply(s, 'U'); out.push('U');
    }
    return out;
  }
  const solvedAuf = (s) => upToAuf(s, R.isSolved);
  const cornersPermuted = (s) => upToAuf(s, (t) => ollDone(t) && placed(t, ids.topCorners));
  function lookup(s, table, goal) {
    for (const u of AUF) for (const c of table) {
      const m = [...u, ...parse(c.alg)], g = goal(apply(s, m));
      if (g) return { name: c.name, moves: simplify([...m, ...g]) };
    }
    return null;
  }

  function solve(state, flow) {
    const stages = [];
    let s = state;
    const step = (key, title, why, moves, n) => {
      moves = simplify(moves, flow === 'lbl' ? 'Uxyz' : undefined);
      if (!moves.length) return;
      s = apply(s, moves);
      stages.push({ key, title, why, moves, n });
    };
    if (R.isSolved(s)) return stages;
    step('orient', 'Cầm khối', 'Đưa tâm vàng lên trên, tâm trắng xuống dưới.', orient(s));
    if (flow === 'lbl') {
      step('cross', 'Chữ thập trắng', 'Đưa từng cạnh trắng xuống đáy, mặt bên khớp với tâm. Xong cạnh nào giữ nguyên cạnh đó.', crossByEdge(s));
      step('corners', '4 góc trắng', "Đưa góc lên ngay trên ô của nó rồi lặp R U R' U' đến khi vào đúng.", firstCorners(s));
      step('middle', 'Tầng giữa', 'Tìm cạnh không có màu vàng ở tầng trên, khớp với tâm rồi đẩy sang phải hoặc trái.', middleEdges(s));
      step('ycross', 'Chữ thập vàng', "Lặp F R U R' U' F' cho tới khi thành chữ thập.", macro(s, AUF, [A.line], topCross));
      step('yedges', 'Khớp cạnh vàng', "Dùng R U R' U R U2 R' để đổi chỗ các cạnh tới khi khớp hết tâm.", macro(s, ROT, [A.sune], edgesMatch));
      step('ycorners', 'Đặt góc vàng', "Dùng U R U' L' U R' U' L để đưa 4 góc về đúng chỗ, chưa cần đúng chiều.", macro(s, ROT, [A.corners], cornersHome));
      step('twist', 'Xoay góc vàng', "Lặp R' D' R D cho từng góc, chỉ xoay U để đổi góc. Đừng xoay cả khối.", twistCorners(s));
      return stages;
    }
    const full = flow === 'cfop';
    step('cross', 'Chữ thập trắng', 'Giải thẳng ở đáy trong ít nước nhất. Khi ngắm trước hãy cố nhìn hết chuỗi này.', crossOptimal(s));
    for (let n = 1; !f2lDone(s); n++) {
      const m = nextPair(s, !full);
      step('f2l', 'F2L cặp {n}', full ? 'Chọn cặp nào ngắn nhất, chèn thẳng vào ô không cần xoay khối.' : 'Xoay khối để ô cần giải nằm ở trước bên phải, ghép góc với cạnh rồi chèn vào.', m, n);
    }
    if (full) {
      if (!ollDone(s)) { const c = lookup(s, R.OLL, (t) => (ollDone(t) ? [] : null)); step('oll', c.name, 'Nhìn hình màu vàng, làm một công thức là vàng hết mặt trên.', c.moves); }
      if (!solvedAuf(s)) { const c = lookup(s, R.PLL, solvedAuf); step('pll', c.name, 'Nhìn màu ở các mặt bên để nhận ra trường hợp, xong là khối được giải.', c.moves); }
    } else {
      step('eoll', 'OLL cạnh', 'Tạo chữ thập vàng bằng một công thức.', macro(s, AUF, EDGE_OLL, topCross, 1));
      step('coll', 'OLL góc', 'Vàng hết mặt trên, 7 trường hợp.', macro(s, AUF, CORNER_OLL, (t) => (ollDone(t) ? [] : null), 1));
      step('cpll', 'PLL góc', 'Có cặp góc cùng màu thì dùng T perm, không có thì dùng Y perm.', macro(s, AUF, [pll.T, pll.Y], cornersPermuted, 1));
      step('epll', 'PLL cạnh', 'Hoán vị các cạnh còn lại bằng Ua, Ub, H hoặc Z.', macro(s, AUF, [pll.Ua, pll.Ub, pll.H, pll.Z], solvedAuf, 1));
    }
    step('auf', 'Căn tầng trên', 'Xoay tầng trên cho khớp với tâm.', solvedAuf(s) || []);
    return stages;
  }

  /** 41 trường hợp F2L ở ô trước-phải, tự sinh từ bộ giải cặp. */
  function buildF2L() {
    const [c0] = spot('DFR'), [e0] = spot('FR');
    const macros = pairMacros(['FR']), start = { s: R.solved() }, seen = new Map([[c0 * 54 + e0, start.s]]), queue = [start.s];
    while (queue.length) {
      const s = queue.shift();
      for (const m of macros) { const n = apply(s, m.p), k = where(n, c0) * 54 + where(n, e0); if (!seen.has(k)) { seen.set(k, n); queue.push(n); } }
    }
    const used = new Set([c0 * 54 + e0]), out = [];
    for (const [k, s] of seen) {
      if (used.has(k)) continue;
      const orbit = AUF.map((u) => apply(s, u));
      orbit.forEach((t) => used.add(where(t, c0) * 54 + where(t, e0)));
      const alg = bestOf(orbit.map((t) => solvePair(t, 'FR', ['FR'])));
      const v = apply(R.solved(), R.invert(alg)), cUp = R.facelets[where(v, c0)].pos[1] === 1, eUp = R.facelets[where(v, e0)].pos[1] === 1;
      const white = letter(where(v, c0));
      const group = cUp && eUp ? (white === 'U' ? 'Góc trên, trắng ngửa lên' : 'Góc trên, trắng quay ngang') : cUp ? 'Cạnh đã nằm trong ô' : eUp ? 'Góc đã nằm trong ô' : 'Cả hai kẹt trong ô';
      out.push({ alg: alg.join(' '), group });
    }
    const order = ['Góc trên, trắng quay ngang', 'Góc trên, trắng ngửa lên', 'Góc đã nằm trong ô', 'Cạnh đã nằm trong ô', 'Cả hai kẹt trong ô'];
    out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.alg.split(' ').length - b.alg.split(' ').length);
    return out.map((c, i) => ({ id: 'f2l' + (i + 1), name: 'F2L ' + (i + 1), ...c }));
  }
  Object.assign(R, { solve, F2L: buildF2L(), ids, topAlgs: A, EDGE_RIGHT, EDGE_LEFT, crossOptimal });
})((globalThis.Rubik = globalThis.Rubik || {}));
